import { KAMIENIE_KREATORA, ZAWIESZKI } from "@/config/kreator-kamienie";
import type { Koralik } from "@/lib/kreator";
import { kamyczek } from "./kamyczki";

/** Obrazki koralików i zawieszek oraz ich rysowanie - wspólne dla podglądu na manekinie i na kartce. */

const KAMIEN = Object.fromEntries(KAMIENIE_KREATORA.map((k) => [k.slug, k]));
export const ZAWIESZKA = Object.fromEntries(ZAWIESZKI.map((z) => [z.slug, z]));
/** Zawieszka wisi na kółku łącznikowym między koralikami: tyle mm jest od nici do jej własnego uszka. */
export const ZWIS_MM = 4.1;

/** Koralik wypełnia 96% kwadratu zdjęcia (scripts/przygotuj-kamienie.mjs). */
const WYPELNIENIE = 0.96;

export const ogranicz = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
export const gladko = (a: number, b: number, v: number) => {
  const t = ogranicz((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

export function plotno(w: number, h = w) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/** Zdjęcie w kilku rozmiarach: pomniejszane po połowie, więc małe koraliki są gładkie w każdej przeglądarce. */
function pomniejszenia(img: HTMLImageElement | HTMLCanvasElement): HTMLCanvasElement[] {
  const wynik: HTMLCanvasElement[] = [];
  const [w0, h0] = img instanceof HTMLImageElement ? [img.naturalWidth, img.naturalHeight] : [img.width, img.height];
  let zrodlo: CanvasImageSource = img;
  for (let d = 1; Math.min(w0, h0) / d >= 20; d *= 2) {
    const c = plotno(Math.round(w0 / d), Math.round(h0 / d));
    c.getContext("2d")?.drawImage(zrodlo, 0, 0, c.width, c.height);
    wynik.push(c);
    zrodlo = c;
  }
  return wynik;
}

/** Najmniejsza wersja, która wystarcza na tyle pikseli ekranu. */
const dobierz = (wersje: HTMLCanvasElement[], szerokosc: number) =>
  [...wersje].reverse().find((c) => c.width >= szerokosc * 0.9) ?? wersje[0];

/**
 * Zdjęcia zawieszek są z reklamowego, bardzo kontrastowego światła. Tu dostają to samo co reszta sceny:
 * spokojniejsze kolory, połysk bez przepaleń, światło z lewej góry i ciepły odblask skóry od dołu.
 */
function wSwietleSceny(img: HTMLImageElement, zlota: boolean): HTMLCanvasElement {
  const c = plotno(img.naturalWidth, img.naturalHeight);
  const g = c.getContext("2d");
  if (!g) return c;
  g.drawImage(img, 0, 0);
  const obraz = g.getImageData(0, 0, c.width, c.height);
  const d = obraz.data;
  for (let i = 0; i < d.length; i += 4) {
    if (!d[i + 3]) continue;
    const [x, y] = [((i / 4) % c.width) / c.width, Math.floor(i / 4 / c.width) / c.height];
    const jasnosc = (0.3 * d[i] + 0.59 * d[i + 1] + 0.11 * d[i + 2]) / 255;
    const swiatlo = 1.04 - 0.2 * gladko(0.35, 1.5, x * 0.7 + y);
    const odblask = 10 * gladko(0.55, 1, y);
    for (let k = 0; k < 3; k++) {
      let v = jasnosc * 255 + (d[i + k] - jasnosc * 255) * (zlota ? 1 : 0.86);
      // całe złote są na zdjęciu prawie białe i znikałyby na jasnej skórze, więc dostają głębszy kolor
      if (zlota) v = 255 * (v / 255) ** [1.5, 1.62, 1.28][k];
      else if (v > 205) v = 205 + (v - 205) * 0.62;
      d[i + k] = v * swiatlo * [1, 0.975, 0.94][k] + odblask * [1, 0.8, 0.62][k];
    }
  }
  g.putImageData(obraz, 0, 0);
  return c;
}

/** Rozmyta sylwetka zawieszki - jej cień. Rozmycie przez pomniejszenie, bo działa w każdej przeglądarce. */
function sylwetka(img: HTMLCanvasElement, h: number): HTMLCanvasElement {
  const w = Math.round((h * img.width) / img.height);
  const c = plotno(w + 8, h + 8);
  const g = c.getContext("2d");
  if (!g) return c;
  g.imageSmoothingQuality = "high";
  g.drawImage(img, 4, 4, w, h);
  g.globalCompositeOperation = "source-in";
  g.fillStyle = "rgb(50,26,12)";
  g.fillRect(0, 0, c.width, c.height);
  return c;
}

function gradient(kroki: [number, string][], cx = 0.5, cy = 0.5, r = 0.5) {
  const c = plotno(128);
  const g = c.getContext("2d");
  if (g) {
    const f = g.createRadialGradient(cx * 128, cy * 128, 0, cx * 128, cy * 128, r * 128);
    kroki.forEach(([gdzie, kolor]) => f.addColorStop(gdzie, kolor));
    g.fillStyle = f;
    g.beginPath();
    g.arc(64, 64, 64, 0, 2 * Math.PI);
    g.fill();
  }
  return c;
}

type Obrazki = {
  zdjecia: Map<string, HTMLCanvasElement[]>;
  /** ostry przy styku ze skórą i szeroki, rozmyty */
  cienieZawieszek: Map<string, HTMLCanvasElement[]>;
  /** miękki cień pod koralikiem */
  cien: HTMLCanvasElement;
  /** światło i cień na kuli */
  bryla: HTMLCanvasElement;
};
/** Wczytane raz i trzymane przy zmianie widoku. */
let OBRAZKI: Obrazki;
const sluchacze = new Set<() => void>();

function wczytaj(klucz: string, adres: string) {
  const img = new Image();
  img.src = adres;
  img
    .decode()
    .then(() => {
      const zawieszka = ZAWIESZKA[klucz];
      const wersje = pomniejszenia(zawieszka ? wSwietleSceny(img, zawieszka.metal === "zloto" && zawieszka.grubosc < 0.3) : img);
      OBRAZKI.zdjecia.set(klucz, wersje);
      if (zawieszka)
        OBRAZKI.cienieZawieszek.set(
          klucz,
          [44, 18].map((h) => sylwetka(wersje[Math.min(h > 20 ? 2 : 3, wersje.length - 1)], h)),
        );
      sluchacze.forEach((f) => f());
    })
    .catch(() => undefined); // bez zdjęcia zostaje kolor kamienia
}

/** Obrazki (pierwsze wywołanie zaczyna wczytywanie) i powiadamianie, gdy dojdzie kolejny. */
export function obrazki(gdyNowy: () => void): { obrazki: Obrazki; odczep: () => void } {
  sluchacze.add(gdyNowy);
  if (!OBRAZKI) {
    OBRAZKI = {
      zdjecia: new Map(),
      cienieZawieszek: new Map(),
      cien: gradient([
        [0.3, "rgba(50,26,12,0.5)"],
        [0.68, "rgba(50,26,12,0.2)"],
        [1, "rgba(50,26,12,0)"],
      ]),
      bryla: gradient(
        [
          [0, "rgba(255,255,255,0.16)"],
          [0.42, "rgba(255,255,255,0)"],
          [0.7, "rgba(28,15,8,0)"],
          [1, "rgba(28,15,8,0.38)"],
        ],
        0.36,
        0.26,
        0.8,
      ),
    };
    for (const { slug, zdjecie } of KAMIENIE_KREATORA) wczytaj(slug, zdjecie);
    for (const { slug, zdjecie } of ZAWIESZKI) wczytaj(slug, zdjecie);
  }
  return { obrazki: OBRAZKI, odczep: () => sluchacze.delete(gdyNowy) };
}

const kamyczkiWersje = new Map<HTMLCanvasElement, HTMLCanvasElement[]>();
function kamyczekWersje(slug: string, osia: number, skrot: number) {
  const c = kamyczek(slug, osia, skrot);
  let wersje = kamyczkiWersje.get(c);
  if (!wersje) kamyczkiWersje.set(c, (wersje = pomniejszenia(c)));
  return wersje;
}

/** Jeden koralik. osia - kierunek nici na ekranie, skrot - jak bardzo nić jest w płaszczyźnie ekranu (0-1). */
export function rysujKoralik(
  ctx: CanvasRenderingContext2D,
  dpr: number,
  { slug, drobny }: Koralik,
  i: number,
  { x, y, pr, osia, skrot, krycie }: { x: number; y: number; pr: number; osia: number; skrot: number; krycie: number },
) {
  const bok = (2 * pr) / WYPELNIENIE;
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = krycie;
  if (drobny) {
    const wersje = kamyczekWersje(slug, osia, skrot);
    ctx.drawImage(dobierz(wersje, bok * dpr), -bok / 2, -bok / 2, bok, bok);
    ctx.restore();
    return;
  }
  const kamien = KAMIEN[slug];
  const wersje = OBRAZKI.zdjecia.get(slug);
  // naturalne kamienie nigdy nie są identyczne: drobne różnice wielkości i ustawienia
  const roznie = (((i * 7919) % 97) / 97 - 0.5) * 2;
  ctx.scale(1 + roznie * 0.035, 1 + roznie * 0.035);
  if (wersje) {
    const obraz = dobierz(wersje, bok * dpr);
    // Zdjęcia mają światło z prawej, więc z dwóch możliwych ułożeń biorę to, w którym pada z góry.
    // Przy obracaniu jedno przechodzi płynnie w drugie. Co drugi-trzeci kamień jest lustrzany,
    // żeby takie same zdjęcia nie wyglądały jak powielone.
    const swiatlo = gladko(-0.22, 0.22, -0.45 * Math.cos(osia) - 0.9 * Math.sin(osia));
    const lustro = (i * 7) % 5 < 2 ? -1 : 1;
    const skalaOsi = kamien.kostka ? Math.max(0.86, skrot) : 1;
    const rysuj = (kat: number, alfa: number) => {
      if (alfa <= 0) return;
      ctx.save();
      ctx.globalAlpha = krycie * alfa;
      ctx.rotate(kat + (kamien.kostka ? 0 : roznie * 0.22));
      ctx.scale(skalaOsi, lustro);
      ctx.drawImage(obraz, -bok / 2, -bok / 2, bok, bok);
      ctx.restore();
    };
    if (swiatlo < 1) rysuj(osia + Math.PI, 1);
    rysuj(osia, swiatlo);
  } else {
    ctx.fillStyle = kamien.kolor;
    ctx.beginPath();
    ctx.arc(0, 0, pr, 0, 2 * Math.PI);
    ctx.fill();
  }
  if (!kamien.kostka) ctx.drawImage(OBRAZKI.bryla, -pr, -pr, 2 * pr, 2 * pr);
  ctx.restore();
}

/**
 * Zawieszka w układzie, w którym nić jest w (0,0), a oś y to kierunek zwisania w mm. pxNaMm - do wyboru ostrości,
 * szerokosc - ile z jej szerokości widać po obróceniu.
 */
export function rysujZawieszke(
  ctx: CanvasRenderingContext2D,
  slug: string,
  pxNaMm: number,
  krycie: number,
  cien: boolean,
  szerokosc = 1,
) {
  const { mm, proporcje, kolko } = ZAWIESZKA[slug];
  const wersje = OBRAZKI.zdjecia.get(slug);
  const cienie = OBRAZKI.cienieZawieszek.get(slug);
  if (!wersje || !cienie) return;
  const [w, h] = [mm * proporcje, mm];
  ctx.save();
  ctx.translate(0, ZWIS_MM);
  ctx.scale(szerokosc, 1);
  if (cien) {
    cienie.forEach((sylw, i) => {
      ctx.globalAlpha = (i ? 0.3 : 0.26) * krycie;
      const odsun = i ? 1.5 : 0;
      // sylwetka ma margines 4 px na rozmycie
      const px = h / (sylw.height - 8);
      ctx.drawImage(
        sylw,
        odsun * 0.6 - kolko[0] * w - 4 * px,
        odsun - kolko[1] * h - 4 * px,
        sylw.width * px,
        sylw.height * px,
      );
    });
  } else {
    ctx.globalAlpha = krycie;
    ctx.drawImage(dobierz(wersje, w * pxNaMm), -kolko[0] * w, -kolko[1] * h, w, h);
  }
  ctx.restore();
}

/** Cień, kolor i połysk drutu kółka. */
const DRUT = {
  zloto: ["#7d5219", "#cf9f4d", "#fdeec8"],
  czern: ["#17171a", "#4a4b50", "#d5d7dc"],
} as const;

/**
 * Kółko łącznikowe: obejmuje nić i uszko zawieszki. Jest prostopadłe do zawieszki, więc na wprost widać je z kantu,
 * a z boku otwiera się w owal. Tylna połowa idzie pod zawieszkę, przednia na wierzch.
 */
export function rysujKolko(ctx: CanvasRenderingContext2D, slug: string, otwarcie: number, krycie: number, przod: boolean) {
  const [ciemny, sredni, jasny] = DRUT[ZAWIESZKA[slug].metal];
  const [gora, dol] = [-1.1, ZWIS_MM + 0.55];
  const ry = (dol - gora) / 2;
  const rx = Math.max(0.42, ry * otwarcie);
  const drut = 0.72;
  ctx.save();
  ctx.globalAlpha = krycie;
  ctx.lineCap = "round";
  for (const [kolor, mm, dx] of [
    [ciemny, drut, 0],
    [sredni, drut * 0.68, -0.05],
    [jasny, drut * 0.22, -0.13],
  ] as const) {
    ctx.beginPath();
    const [od, do_] = przod ? [-Math.PI / 2, Math.PI / 2] : [Math.PI / 2, (3 * Math.PI) / 2];
    ctx.ellipse(dx, gora + ry, rx, ry, 0, od, do_);
    ctx.lineWidth = mm;
    ctx.strokeStyle = kolor;
    ctx.stroke();
  }
  ctx.restore();
}
