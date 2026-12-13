import { KAMIENIE_KREATORA, KAMIEN_MM, KAMYCZEK_MM, KAMYCZKI, ZAWIESZKI } from "@/config/kreator-kamienie";
import { ksztalt, type Koralik, type Ksztalt, type Metal, type MiejsceZawieszki, type Projekt, type Typ } from "@/lib/kreator";

/**
 * Scena 3D podglądu: kartka papieru, a na niej biżuteria w prawdziwej skali (świat w milimetrach).
 *
 * Kartka jest zwykłym elementem z przekształceniem CSS 3D, a koraliki rysuję na <canvas> tą samą kamerą.
 * Koralik to kula, więc z każdej strony jest kołem - zdjęcie ustawiam przodem do widza, a głębię dają
 * perspektywa, kolejność rysowania, cień na kartce i cieniowanie bryły.
 */

const KAMIEN = Object.fromEntries(KAMIENIE_KREATORA.map((k) => [k.slug, k]));
const ZAWIESZKA = Object.fromEntries(ZAWIESZKI.map((z) => [z.slug, z]));
/** Zdjęcia kamieni i kamyczków są w jednej mapie, więc kamyczki mają przedrostek. */
const DROBNY = "drobny-";

/** Koralik wypełnia 96% kwadratu zdjęcia (scripts/przygotuj-kamienie.mjs). */
const WYPELNIENIE = 0.96;

/** Kartka w mm; dol - o ile jest przesunięta w dół, żeby zmieściły się na niej zawieszki. */
const KARTKA: Record<Typ, { w: number; h: number; obrot: number; dol: number }> = {
  naszyjnik: { w: 184, h: 226, obrot: -1.8, dol: 12 },
  bransoletka: { w: 98, h: 112, obrot: 2.2, dol: 6 },
};

/** Ile milimetrów szerokości widać w zbliżeniu. */
const ZBLIZENIE_MM: Record<Typ, number> = { naszyjnik: 54, bransoletka: 46 };

/** Cień, kolor i połysk „rurki” metalu. */
const METAL: Record<Metal, [string, string, string]> = {
  zloto: ["#86591f", "#d2a456", "#fdeec6"],
  srebro: ["#666d75", "#bfc5cb", "#ffffff"],
};

const STOPIEN = Math.PI / 180;

export type Widok = "skos" | "gora" | "zblizenie";
export const WIDOKI: Record<Widok, string> = { skos: "3/4", gora: "Z góry", zblizenie: "Zbliżenie" };

const USTAWIENIE: Record<Widok, { obrot: number; pochylenie: number }> = {
  skos: { obrot: -24 * STOPIEN, pochylenie: 50 * STOPIEN },
  gora: { obrot: 0, pochylenie: 0 },
  zblizenie: { obrot: -14 * STOPIEN, pochylenie: 71 * STOPIEN },
};
const MAX_POCHYLENIE = 74 * STOPIEN;

/** promien i srodek: koło w świecie (mm), które ma się zmieścić w kadrze; wokół jego środka obraca się kamera */
type Kamera = { obrot: number; pochylenie: number; zoom: number; promien: number; srodek: number };
type Dane = { projekt: Projekt; koraliki: Koralik[] };
type Punkt = { x: number; y: number; k: number; z: number };

const ogranicz = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));
const gladko = (a: number, b: number, v: number) => {
  const t = ogranicz((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** Najmniejsze koło na osi naszyjnika, w którym mieszczą się koraliki i zawieszki. */
function kadr({ miejsca, zawieszki }: Ksztalt) {
  const punkty = [
    ...miejsca.map(({ x, y }) => [x, y]),
    ...zawieszki.map(({ slug, x, y, dx, dy }) => [x + dx * ZAWIESZKA[slug].mm, y + dy * ZAWIESZKA[slug].mm]),
  ];
  const ys = punkty.map(([, y]) => y);
  const srodek = (Math.min(...ys) + Math.max(...ys)) / 2;
  return { srodek, promien: Math.max(...punkty.map(([x, y]) => Math.hypot(x, y - srodek))) + KAMIEN_MM / 2 };
}

function plotno(w: number, h = w) {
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

/** Drobny szklany albo metalowy kamyczek, narysowany z samego koloru. Światło z lewej góry. */
function kamyczek(kolor: string, metal = false): HTMLCanvasElement {
  const N = 96;
  const c = plotno(N);
  const g = c.getContext("2d");
  if (!g) return c;
  const R = (N / 2) * WYPELNIENIE;
  g.translate(N / 2, N / 2);
  g.beginPath();
  g.arc(0, 0, R, 0, 2 * Math.PI);
  g.clip();
  g.fillStyle = kolor;
  g.fillRect(-N, -N, 2 * N, 2 * N);
  const plama = (x: number, y: number, r: number, kroki: [number, string][]) => {
    const f = g.createRadialGradient(x * R, y * R, 0, x * R, y * R, r * R);
    kroki.forEach(([gdzie, barwa]) => f.addColorStop(gdzie, barwa));
    g.fillStyle = f;
    g.fillRect(-N, -N, 2 * N, 2 * N);
  };
  const cien = metal ? 0.62 : 0.5;
  plama(-0.28, -0.34, 1.5, [
    [0, "rgba(255,255,255,0.3)"],
    [0.4, "rgba(255,255,255,0)"],
    [0.62, "rgba(20,10,4,0.08)"],
    [1, `rgba(20,10,4,${cien})`],
  ]);
  if (metal)
    plama(0.12, 0.2, 0.8, [
      [0, "rgba(40,20,4,0.38)"],
      [0.5, "rgba(40,20,4,0.2)"],
      [1, "rgba(40,20,4,0)"],
    ]);
  // światło odbite od kartki i połysk
  plama(0.3, 0.72, 0.6, [
    [0, `rgba(255,240,215,${metal ? 0.75 : 0.28})`],
    [1, "rgba(255,240,215,0)"],
  ]);
  plama(-0.34, -0.42, metal ? 0.42 : 0.34, [
    [0, "rgba(255,255,255,0.95)"],
    [0.35, "rgba(255,255,255,0.7)"],
    [1, "rgba(255,255,255,0)"],
  ]);
  return c;
}

/** Rozmyta sylwetka zawieszki - jej cień na kartce. Rozmycie przez pomniejszenie, bo działa w każdej przeglądarce. */
function sylwetka(img: HTMLCanvasElement): HTMLCanvasElement {
  const h = 40;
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

/** Faktura kartki: bezszwowy kafelek ziarna oświetlonego z lewej góry. */
function fakturaPapieru(): HTMLCanvasElement {
  const N = 384;
  let a = 7;
  const los = () => ((a = Math.imul(a ^ (a >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0) / 4294967296;
  const wys = new Float32Array(N * N);
  for (const [oczek, sila] of [
    [48, 0.5],
    [96, 0.34],
    [192, 0.16],
  ]) {
    const siatka = Float32Array.from({ length: oczek * oczek }, los);
    const krok = oczek / N;
    for (let y = 0; y < N; y++) {
      const v = y * krok;
      const y0 = Math.floor(v);
      const fy = gladko(0, 1, v - y0);
      for (let x = 0; x < N; x++) {
        const u = x * krok;
        const x0 = Math.floor(u);
        const fx = gladko(0, 1, u - x0);
        const g = (i: number, j: number) => siatka[(j % oczek) * oczek + (i % oczek)];
        const gora = g(x0, y0) * (1 - fx) + g(x0 + 1, y0) * fx;
        const dol = g(x0, y0 + 1) * (1 - fx) + g(x0 + 1, y0 + 1) * fx;
        wys[y * N + x] += sila * (gora * (1 - fy) + dol * fy);
      }
    }
  }
  const c = plotno(N);
  const ctx = c.getContext("2d");
  if (!ctx) return c;
  const obraz = ctx.createImageData(N, N);
  for (let y = 0; y < N; y++)
    for (let x = 0; x < N; x++) {
      const i = y * N + x;
      const spadek = wys[i] - wys[((y + 2) % N) * N + ((x + 2) % N)];
      const s = 0.965 + ogranicz(spadek * 0.13, -0.05, 0.03);
      obraz.data.set([253 * s, 247 * s, 236 * s, 255], i * 4);
    }
  ctx.putImageData(obraz, 0, 0);
  return c;
}

export class Scena {
  private ctx: CanvasRenderingContext2D;
  private w = 0;
  private h = 0;
  private dpr = 1;
  /** miejsce u dołu zajęte przez przyciski (px) */
  private dol = 0;
  private dane: Dane | null = null;
  private ksztalt: Ksztalt | null = null;
  /** koraliki i zawieszki, które właśnie się pojawiły (klucz → kiedy) */
  private nowe = new Map<string, number>();
  private zdjecia = new Map<string, HTMLCanvasElement[]>();
  private cienieZawieszek = new Map<string, HTMLCanvasElement>();
  private cien = gradient([
    [0.3, "rgba(50,26,12,0.5)"],
    [0.68, "rgba(50,26,12,0.2)"],
    [1, "rgba(50,26,12,0)"],
  ]);
  private bryla = gradient(
    [
      [0, "rgba(255,255,255,0.16)"],
      [0.42, "rgba(255,255,255,0)"],
      [0.7, "rgba(28,15,8,0)"],
      [1, "rgba(28,15,8,0.38)"],
    ],
    0.36,
    0.26,
    0.8,
  );
  private widok: Widok = "skos";
  private mini = false;
  /** kamera pochylona myszą - zmiana okna ma tego nie cofać */
  private recznie = false;
  private teraz: Kamera = { obrot: -80 * STOPIEN, pochylenie: 12 * STOPIEN, zoom: 0.8, promien: 88, srodek: 0 };
  private cel: Kamera = { ...USTAWIENIE.skos, zoom: 1, promien: 88, srodek: 0 };
  private ped = 0;
  private klatka = 0;
  private poprzednio = 0;
  private bezRuchu = window.matchMedia("(prefers-reduced-motion: reduce)");
  private papier: { url: string; ppm: number } | null = null;
  private zyje = true;

  constructor(
    private canvas: HTMLCanvasElement,
    private kartka: HTMLElement,
  ) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("brak canvas 2d");
    this.ctx = ctx;
    for (const { slug, zdjecie } of KAMIENIE_KREATORA) this.wczytaj(slug, zdjecie);
    for (const { slug, kolor, metal, zdjecie } of KAMYCZKI) {
      this.zdjecia.set(DROBNY + slug, pomniejszenia(kamyczek(kolor, metal)));
      if (zdjecie) this.wczytaj(DROBNY + slug, zdjecie);
    }
    for (const { slug, zdjecie } of ZAWIESZKI) this.wczytaj(slug, zdjecie);
    fakturaPapieru().toBlob((blob) => {
      if (!blob || !this.zyje) return;
      this.papier = { url: URL.createObjectURL(blob), ppm: 0 };
      kartka.style.backgroundImage = `linear-gradient(135deg, rgba(255,255,255,0.35), rgba(226,200,166,0.22)), url(${this.papier.url})`;
    });
  }

  private wczytaj(klucz: string, adres: string) {
    const img = new Image();
    img.src = adres;
    img
      .decode()
      .then(() => {
        if (!this.zyje) return;
        const wersje = pomniejszenia(img);
        this.zdjecia.set(klucz, wersje);
        if (ZAWIESZKA[klucz]) this.cienieZawieszek.set(klucz, sylwetka(wersje[Math.min(2, wersje.length - 1)]));
        this.odswiez();
      })
      .catch(() => undefined); // bez zdjęcia zostaje kolor kamienia
  }

  zniszcz() {
    this.zyje = false;
    cancelAnimationFrame(this.klatka);
    if (this.papier) URL.revokeObjectURL(this.papier.url);
  }

  ustawRozmiar(w: number, h: number, dol: number) {
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    this.dol = dol;
    if (w !== this.w || h !== this.h || dpr !== this.dpr) {
      Object.assign(this, { w, h, dpr });
      this.canvas.width = Math.round(w * dpr);
      this.canvas.height = Math.round(h * dpr);
      if (this.widok === "zblizenie") this.cel.zoom = this.zoomZblizenia();
      if (!this.recznie && !this.mini) this.cel.pochylenie = this.pochylenie(this.widok);
    }
    // od razu, w tej samej klatce - inaczej przy zmianie wysokości płótno mignie
    this.rysuj(performance.now());
    this.odswiez();
  }

  ustawDane(dane: Dane) {
    const stare = this.dane && this.ksztalt ? { dane: this.dane, ksztalt: this.ksztalt } : null;
    const nowy = ksztalt(dane.projekt, dane.koraliki);
    const t = performance.now();
    const { typ, dlugosc } = dane.projekt;
    this.nowe.clear();
    if (stare && stare.dane.projekt.typ === typ && stare.dane.projekt.dlugosc === dlugosc) {
      // zostaje bez animacji to, co ma w pobliżu taki sam koralik jak poprzednio
      const bylo = stare.dane.koraliki.map((k, i) => ({ ...k, ...stare.ksztalt.miejsca[i] }));
      dane.koraliki.forEach((k, i) => {
        const { x, y } = nowy.miejsca[i];
        const blisko = k.drobny ? 3.2 : 1.6;
        if (!bylo.some((b) => b.drobny === k.drobny && b.slug === k.slug && Math.hypot(b.x - x, b.y - y) < blisko))
          this.nowe.set(`k${i}`, t);
      });
      nowy.zawieszki.forEach((z, i) => {
        if (!stare.ksztalt.zawieszki.some((b) => b.slug === z.slug && Math.hypot(b.x - z.x, b.y - z.y) < 3)) this.nowe.set(`z${i}`, t);
      });
    }
    this.dane = dane;
    this.ksztalt = nowy;
    Object.assign(this.cel, kadr(nowy));
    if (stare?.dane.projekt.typ !== typ) {
      Object.assign(this.teraz, { promien: this.cel.promien, srodek: this.cel.srodek });
      if (stare) this.teraz.zoom *= 0.86;
    }
    if (this.widok === "zblizenie") {
      this.cel.zoom = this.zoomZblizenia();
      const wisi = (k?: Ksztalt) => k?.zawieszki.map((z) => `${z.slug}${Math.round(z.kat)}`).join();
      if (wisi(stare?.ksztalt) !== wisi(nowy)) this.cel.obrot = this.najblizszyObrot("zblizenie");
    }
    this.odswiez();
  }

  /** Obrót dla widoku, osiągany najkrótszą drogą. W zbliżeniu na wprost jest zawieszka najbliżej środka. */
  private najblizszyObrot(widok: Widok) {
    let { obrot } = USTAWIENIE[widok];
    const zawieszki = this.ksztalt?.zawieszki ?? [];
    if (widok === "zblizenie" && zawieszki.length)
      obrot = -zawieszki.reduce((a, b) => (Math.abs(b.kat) < Math.abs(a.kat) ? b : a)).kat * STOPIEN;
    return obrot + Math.round((this.teraz.obrot - obrot) / (2 * Math.PI)) * 2 * Math.PI;
  }

  ustawWidok(widok: Widok) {
    this.widok = widok;
    this.recznie = false;
    this.ped = 0;
    Object.assign(this.cel, { obrot: this.najblizszyObrot(widok), pochylenie: this.pochylenie(widok), zoom: widok === "zblizenie" ? this.zoomZblizenia() : 1 });
    this.odswiez();
  }

  /** W niskim i szerokim oknie (telefon) kamera schodzi niżej - biżuteria lepiej wypełnia kadr. */
  private pochylenie(widok: Widok) {
    const nizej = widok === "skos" && this.w ? gladko(1.1, 2, this.w / (this.h - this.dol)) * 11 * STOPIEN : 0;
    return USTAWIENIE[widok].pochylenie + nizej;
  }

  /** Zwinięty podgląd: mała miniatura bez zbliżenia. */
  ustawMini(mini: boolean) {
    if (mini === this.mini) return;
    this.mini = mini;
    this.ped = 0;
    this.odswiez();
  }

  /** Przeciąganie: przód biżuterii idzie za palcem. */
  przeciagnij(dx: number, dy: number) {
    const { s } = this.uklad(this.teraz);
    const o = -dx / Math.max(60, this.teraz.promien * s);
    this.teraz.obrot += o;
    this.cel.obrot = this.teraz.obrot;
    this.cel.pochylenie = ogranicz(this.cel.pochylenie - dy * 0.006, 0, MAX_POCHYLENIE);
    if (dy) this.recznie = true;
    this.ped = 0;
    this.odswiez();
  }

  /** Po puszczeniu jeszcze chwilę się kręci (prędkość w px na ms). */
  pusc(predkosc: number) {
    if (this.bezRuchu.matches) return;
    const { s } = this.uklad(this.teraz);
    this.ped = ogranicz((-predkosc * 1000) / Math.max(60, this.teraz.promien * s), -5, 5);
    this.odswiez();
  }

  obroc(stopnie: number) {
    this.ped = 0;
    this.cel.obrot += stopnie * STOPIEN;
    this.odswiez();
  }

  przybliz(razy: number) {
    this.cel.zoom = ogranicz(this.cel.zoom * razy, 1, this.zoomZblizenia() * 1.7);
    this.odswiez();
  }

  // ---------- kamera ----------

  private zoomZblizenia() {
    if (!this.dane || !this.w) return 2.4;
    const { s } = this.uklad({ ...this.cel, ...USTAWIENIE.zblizenie, zoom: 1 });
    // najdłuższa zawieszka ma się zmieścić między nicią a przyciskami
    const najdluzsza = Math.max(0, ...(this.ksztalt?.zawieszki ?? []).map((z) => ZAWIESZKA[z.slug].mm));
    const naZawieszke = najdluzsza ? ((this.h - this.dol) * 0.56) / (najdluzsza * 0.9) : Infinity;
    return Math.max(1.5, Math.min(this.w / ZBLIZENIE_MM[this.dane.projekt.typ], naZawieszke) / s);
  }

  /** Skala (px/mm), punkt na ekranie odpowiadający środkowi kartki i rzut punktu ze świata na ekran. */
  private uklad(kam: Kamera) {
    const D = kam.promien * 5;
    const [ca, sa, ct, st] = [Math.cos(kam.obrot), Math.sin(kam.obrot), Math.cos(kam.pochylenie), Math.sin(kam.pochylenie)];
    const surowy = (x: number, y0: number, z: number): Punkt => {
      const y = y0 - kam.srodek;
      const x1 = x * ca - y * sa;
      const y1 = x * sa + y * ca;
      const gl = y1 * st + z * ct;
      const k = D / (D - gl);
      return { x: x1 * k, y: (y1 * ct - z * st) * k, k, z: gl };
    };
    // kadr liczę z koła, więc obracanie nie zmienia wielkości
    const R = kam.promien + 1;
    const tyl = (-R * ct) / (1 + (R * st) / D);
    const przod = (R * ct) / (1 - (R * st) / D);
    const margines = this.mini ? 5 : Math.min(26, this.h * 0.06);
    const [wys, szer] = [this.h - this.dol - 2 * margines, this.w - 2 * margines];
    const zapas = 5 * st;
    const s0 = Math.min(szer / (2 * R * 1.02), wys / (przod - tyl + zapas));
    const s = s0 * kam.zoom;

    let [ox, oy] = [this.w / 2, margines + wys / 2 - ((przod + tyl - zapas) / 2) * s0];
    // w zbliżeniu kamera patrzy na koraliki z przodu, a obracanie przesuwa kolejne pod obiektyw
    const f = gladko(1, 1.7, kam.zoom);
    if (f > 0 && this.ksztalt) {
      const r = KAMIEN_MM / 2;
      const rzuty = this.ksztalt.miejsca.map((m) => surowy(m.x, m.y, r));
      const najblizej = Math.max(...rzuty.map((p) => p.z));
      let [waga, x, y] = [0, 0, 0];
      for (const p of rzuty) {
        const g = Math.exp((p.z - najblizej) / (r * 0.8));
        waga += g;
        x += p.x * g;
        y += p.y * g;
      }
      // bransoletka niżej, bo w kadrze mieści się też jej tył; z zawieszkami wyżej, żeby były widoczne w całości
      const naDole = this.ksztalt.zawieszki.length ? -0.12 : this.dane?.projekt.typ === "bransoletka" ? 0.28 : 0.1;
      const naWysokosci = margines + wys * (0.5 + naDole * Math.sin(kam.pochylenie));
      ox += (this.w / 2 - (x / waga) * s - ox) * f;
      oy += (naWysokosci - (y / waga) * s - oy) * f;
    }
    const rzut = (x: number, y: number, z: number): Punkt => {
      const p = surowy(x, y, z);
      return { x: ox + p.x * s, y: oy + p.y * s, k: p.k * s, z: p.z };
    };
    return { s, ox, oy, D, rzut, ca, sa, ct, srodek: kam.srodek };
  }

  // ---------- rysowanie ----------

  private odswiez() {
    if (this.klatka || !this.zyje) return;
    this.poprzednio = performance.now();
    this.klatka = requestAnimationFrame((t) => this.krok(t));
  }

  private krok(t: number) {
    this.klatka = 0;
    const dt = ogranicz((t - this.poprzednio) / 1000, 0, 0.05);
    const { teraz } = this;
    const cel: Kamera = this.mini ? { ...this.cel, pochylenie: 42 * STOPIEN, zoom: 1 } : this.cel;
    if (this.ped) {
      this.cel.obrot += this.ped * dt;
      teraz.obrot += this.ped * dt;
      this.ped *= Math.exp(-dt * 3.2);
      if (Math.abs(this.ped) < 0.03) this.ped = 0;
    }
    const ile = this.bezRuchu.matches ? 1 : 1 - Math.exp(-dt * 6);
    let ruch = this.ped !== 0;
    for (const klucz of ["obrot", "pochylenie", "zoom", "promien", "srodek"] as const) {
      const roznica = cel[klucz] - teraz[klucz];
      if (Math.abs(roznica) < (klucz === "promien" || klucz === "srodek" ? 0.02 : 0.0006)) teraz[klucz] = cel[klucz];
      else {
        teraz[klucz] += roznica * ile;
        ruch = true;
      }
    }
    const podmiany = this.rysuj(t);
    if (ruch || podmiany) {
      this.poprzednio = t;
      this.klatka = requestAnimationFrame((n) => this.krok(n));
    }
  }

  /** Jedna klatka. Zwraca true, gdy coś jest jeszcze w trakcie pojawiania się. */
  private rysuj(t: number): boolean {
    const { ctx, dane, ksztalt: kszt, w, h } = this;
    if (!dane || !kszt || !w) return false;
    const { metal, typ } = dane.projekt;
    const u = this.uklad(this.teraz);

    this.ustawKartke(u, typ);
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.imageSmoothingQuality = "high";
    ctx.lineJoin = ctx.lineCap = "round";

    const widac = (p: Punkt, zapas: number) => p.x > -zapas && p.x < w + zapas && p.y > -zapas && p.y < h + zapas;
    // nić leży na wysokości środka kamienia, więc drobne kamyczki wiszą na niej między kamieniami
    const osNici = KAMIEN_MM * 0.42;

    // cienie leżą na kartce, zawsze lekko w prawo i w stronę widza
    const cienWPrawo = (x: number, y: number, dx: number, dy: number) =>
      u.rzut(x + dx * u.ca + dy * u.sa, y - dx * u.sa + dy * u.ca, 0);
    const splaszcz = 0.12 + 0.88 * u.ct;
    kszt.miejsca.forEach((m, i) => {
      const { drobny, slug } = dane.koraliki[i];
      const r = (drobny ? KAMYCZEK_MM.srednica : KAMIEN_MM) / 2;
      const p = cienWPrawo(m.x, m.y, r * 0.24 + (drobny ? 0.5 : 0), r * 0.42 + (drobny ? 0.7 : 0));
      const pr = r * 1.3 * p.k;
      if (!widac(p, pr)) return;
      ctx.globalAlpha = drobny && slug === "przezroczyste" ? 0.45 : drobny ? 0.8 : 1;
      ctx.drawImage(this.cien, p.x - pr, p.y - pr * splaszcz, 2 * pr, 2 * pr * splaszcz);
    });
    for (const z of kszt.zawieszki) this.zawieszka(z, u, 1, true);
    ctx.globalAlpha = 1;

    this.linia(kszt.nic.map((m) => u.rzut(m.x, m.y, osNici)), 0.5, "#a88a68");

    let trwa = false;
    /** 0-1: jak daleko jest pojawianie się (1 = już stoi) */
    const postep = (klucz: string) => {
      const od = this.nowe.get(klucz);
      if (od === undefined || this.bezRuchu.matches) return 1;
      const e = ogranicz((t - od) / 340, 0, 1);
      if (e < 1) trwa = true;
      else this.nowe.delete(klucz);
      return 1 - (1 - e) ** 3;
    };

    // od najdalszego; zapięcie i zawieszki wchodzą w kolejkę jak koraliki
    const kolejka: { z: number; rysuj: () => void }[] = kszt.miejsca.map((m, i) => {
      const koralik = dane.koraliki[i];
      const p = u.rzut(m.x, m.y, osNici);
      return {
        z: p.z,
        rysuj: () => {
          const pr = ((koralik.drobny ? KAMYCZEK_MM.srednica : KAMIEN_MM) / 2) * p.k;
          const e = postep(`k${i}`);
          if (!widac(p, pr)) return;
          // oś otworu (nić) po obrocie kamery
          const kat = m.kat * STOPIEN + this.teraz.obrot;
          const [tx, ty] = [Math.cos(kat), Math.sin(kat) * u.ct];
          this.koralik(koralik, i, p, pr * (0.7 + 0.3 * e), Math.atan2(ty, tx), Math.hypot(tx, ty), e);
        },
      };
    });
    const { lewy, prawy } = kszt.zapiecie;
    const yz = (lewy.y + prawy.y) / 2;
    kolejka.push({ z: u.rzut(0, yz, osNici).z, rysuj: () => this.zapiecie(u.rzut, lewy.x, prawy.x, yz, KAMIEN_MM / 2, metal) });
    kszt.zawieszki.forEach((z, i) => {
      const { mm } = ZAWIESZKA[z.slug];
      const p = u.rzut(z.x + z.dx * mm * 0.3, z.y + z.dy * mm * 0.3, osNici);
      kolejka.push({ z: p.z, rysuj: () => this.zawieszka(z, u, postep(`z${i}`), false) });
    });
    kolejka.sort((a, b) => a.z - b.z);
    for (const { rysuj } of kolejka) rysuj();
    return trwa;
  }

  /**
   * Zawieszka leży na kartce, ale jest wypukła, więc na skos spłaszczam ją tylko częściowo -
   * inaczej owoce wyglądałyby jak naklejki. Jej cień leży już zupełnie płasko.
   */
  private zawieszka(m: MiejsceZawieszki, u: ReturnType<Scena["uklad"]>, postep: number, cien: boolean) {
    const { ctx } = this;
    const { mm, proporcje, kolko } = ZAWIESZKA[m.slug];
    const wersje = this.zdjecia.get(m.slug);
    const sylwetka = this.cienieZawieszek.get(m.slug);
    if (!wersje || !sylwetka) return;
    const punkt = cien ? u.rzut(m.x + 1.1 * u.ca + 1.6 * u.sa, m.y - 1.1 * u.sa + 1.6 * u.ca, 0) : u.rzut(m.x, m.y, KAMIEN_MM * 0.42);
    const { k } = u.rzut(m.x + m.dx * mm * 0.5, m.y + m.dy * mm * 0.5, 0);
    const splaszcz = cien ? u.ct : Math.cos(this.teraz.pochylenie * 0.5);
    // kierunek zwisania i prostopadły do niego, po obrocie kamery
    const [vx, vy] = [m.dx * u.ca - m.dy * u.sa, m.dx * u.sa + m.dy * u.ca];
    const [w, h] = [mm * proporcje, mm];
    ctx.save();
    ctx.transform(vy * k, -vx * splaszcz * k, vx * k, vy * splaszcz * k, punkt.x, punkt.y);
    const skala = 0.75 + 0.25 * postep;
    ctx.scale(skala, skala);
    if (cien) {
      ctx.globalAlpha = 0.34;
      // sylwetka ma margines 4 px na rozmycie
      const px = h / (sylwetka.height - 8);
      ctx.drawImage(sylwetka, -kolko[0] * w - 4 * px, -kolko[1] * h - 4 * px, sylwetka.width * px, sylwetka.height * px);
    } else {
      ctx.globalAlpha = postep;
      ctx.drawImage(dobierz(wersje, w * k * this.dpr), -kolko[0] * w, -kolko[1] * h, w, h);
    }
    ctx.restore();
  }

  private ustawKartke(u: ReturnType<Scena["uklad"]>, typ: Typ) {
    const { w, h, obrot, dol } = KARTKA[typ];
    // gęstość kartki w px na mm: ostra w zbliżeniu, a nie za duża dla pamięci telefonu
    const ppm = (typ === "naszyjnik" ? 1 : 2) * (this.dpr >= 2 ? 4.5 : 7);
    const styl = this.kartka.style;
    if (this.papier?.ppm !== ppm || this.kartka.dataset.rozmiar !== typ) {
      this.kartka.dataset.rozmiar = typ;
      if (this.papier) this.papier.ppm = ppm;
      styl.width = `${w * ppm}px`;
      styl.height = `${h * ppm}px`;
      styl.left = `${(-w * ppm) / 2}px`;
      styl.top = `${(-h * ppm) / 2}px`;
      styl.backgroundSize = `100% 100%, ${60 * ppm}px ${60 * ppm}px`;
    }
    const { obrot: a, pochylenie: p } = this.teraz;
    styl.transform =
      `translate(${u.ox}px, ${u.oy}px) perspective(${u.D * u.s}px) ` +
      `rotateX(${p}rad) rotateZ(${a}rad) translateY(${(dol - u.srodek) * u.s}px) rotateZ(${obrot}deg) scale(${u.s / ppm})`;
  }

  private koralik({ slug, drobny }: Koralik, i: number, p: Punkt, pr: number, osia: number, skrot: number, krycie: number) {
    const { ctx } = this;
    const wersje = this.zdjecia.get(drobny ? DROBNY + slug : slug);
    const bok = (2 * pr) / WYPELNIENIE;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.globalAlpha = krycie;
    if (drobny) {
      // spłaszczony wzdłuż nici, jak prawdziwe drobne koraliki; połysk zostaje z lewej góry
      if (wersje) {
        ctx.rotate(osia);
        ctx.scale(1 - 0.14 * skrot, 1);
        if (slug !== "przezroczyste") ctx.rotate(-osia);
        ctx.drawImage(dobierz(wersje, bok * this.dpr), -bok / 2, -bok / 2, bok, bok);
      }
      ctx.restore();
      return;
    }
    const kamien = KAMIEN[slug];
    if (wersje) {
      const obraz = dobierz(wersje, bok * this.dpr);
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
        ctx.rotate(kat);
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
    if (!kamien.kostka) ctx.drawImage(this.bryla, -pr, -pr, 2 * pr, 2 * pr);
    ctx.restore();
  }

  private linia(punkty: Punkt[], mm: number, kolor: string, dx = 0, dy = 0) {
    this.linie([punkty], mm, kolor, dx, dy);
  }

  /** Kilka linii jednym pociągnięciem - półprzezroczyste nie ściemniają się na złączeniach. */
  private linie(ciagi: Punkt[][], mm: number, kolor: string, dx = 0, dy = 0) {
    const { ctx } = this;
    const { k } = ciagi[0][ciagi[0].length >> 1];
    ctx.beginPath();
    for (const punkty of ciagi)
      punkty.forEach((p, i) => (i ? ctx.lineTo(p.x + dx * k, p.y + dy * k) : ctx.moveTo(p.x + dx * k, p.y + dy * k)));
    ctx.lineWidth = Math.max(0.6, mm * k);
    ctx.strokeStyle = kolor;
    ctx.stroke();
  }

  /** Karabińczyk z języczkiem i kółko między końcami nici. */
  private zapiecie(rzut: (x: number, y: number, z: number) => Punkt, x1: number, x2: number, y: number, r: number, metal: Metal) {
    const [ciemny, sredni, jasny] = METAL[metal];
    const owal = (cx: number, rx: number, ry: number, od = 0, do_ = 1) =>
      Array.from({ length: 41 }, (_, i) => {
        const a = (od + ((do_ - od) * i) / 40) * 2 * Math.PI;
        // szerszy z jednej strony, jak prawdziwy karabińczyk
        return [cx + rx * Math.cos(a), ry * Math.sin(a) * (1 - 0.14 * Math.cos(a))] as const;
      });
    const prosta = (a: number, b: number) => [[a, 0] as const, [b, 0] as const];
    const czesci: [ReadonlyArray<readonly [number, number]>, number][] = [
      [prosta(x1 - 0.2, -7.9), 1],
      [prosta(8, x2 + 0.2), 1],
      [owal(5.7, 2.4, 2.4), 0.9],
      [owal(-6.5, 1.5, 1.5), 0.8],
      [owal(-0.6, 4.3, 2.9), 1.45],
      [prosta(x1 - 0.5, x1 + 0.1), 2.3],
      [prosta(x2 - 0.1, x2 + 0.5), 2.3],
    ];
    const z = r * 0.75;
    const cien = czesci.map(([pkt]) => pkt.map(([a, b]) => rzut(a + 0.4, y + b + 0.8, 0)));
    for (const mm of [2.8, 1.9, 1.1]) this.linie(cien, mm, "rgba(50,26,12,0.09)");
    for (const [pkt, mm] of czesci) {
      const p = pkt.map(([a, b]) => rzut(a, y + b, z));
      this.linia(p, mm, ciemny);
      this.linia(p, mm * 0.72, sredni, -0.04 * mm, -0.08 * mm);
      this.linia(p, mm * 0.24, jasny, -0.1 * mm, -0.2 * mm);
    }
  }
}
