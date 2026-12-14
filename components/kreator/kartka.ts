import { KAMIEN_MM } from "@/config/kreator-kamienie";
import { ksztalt, type Ksztalt, type Metal, type MiejsceZawieszki, type Projekt } from "@/lib/kreator";
import { cienKoralika, gladko, ogranicz, plotno, rysujKolko, rysujKoralik, rysujZawieszke, wymiary, ZAWIESZKA, ZWIS_MM } from "./koraliki";
import { Scena, STOPIEN, type Dane } from "./scena";
import { drutyToggla, METAL } from "./toggle";

/**
 * Widok „Na kartce”: scena 3D w prawdziwej skali (świat w milimetrach), w której widać całą biżuterię razem z zapięciem.
 *
 * Kartka jest zwykłym elementem z przekształceniem CSS 3D, a koraliki rysuję na <canvas> tą samą kamerą.
 * Koralik to kula, więc z każdej strony jest kołem - zdjęcie ustawiam przodem do widza, a głębię dają
 * perspektywa, kolejność rysowania, cień na kartce i cieniowanie bryły.
 */

/** Wymiary kartki w mm rosną z długością; dol - o ile jest przesunięta w dół, żeby zmieściły się na niej zawieszki. */
function rozmiarKartki({ typ, dlugosc }: Projekt) {
  const mm = dlugosc * 10;
  return typ === "naszyjnik"
    ? { w: Math.round(mm * 0.36 + 22), h: Math.round(mm * 0.42 + 37), obrot: -1.8, dol: 12 }
    : { w: Math.round(mm * 0.42 + 27), h: Math.round(mm * 0.44 + 37), obrot: 2.2, dol: 6 };
}

const SKOS = { obrot: -24 * STOPIEN, pochylenie: 50 * STOPIEN };
const MAX_POCHYLENIE = 74 * STOPIEN;
const MAX_ZOOM = 6;

/** promien i srodek: koło w świecie (mm), które ma się zmieścić w kadrze; wokół jego środka obraca się kamera */
type Kamera = { obrot: number; pochylenie: number; zoom: number; promien: number; srodek: number };
type Punkt = { x: number; y: number; k: number; z: number };
/** kawałek drutu: punkty na kartce i grubość (mm) */
type Czesc = [ReadonlyArray<readonly [number, number]>, number];

/** Najmniejsze koło na osi naszyjnika, w którym mieszczą się koraliki i zawieszki. */
function kadr({ miejsca, zawieszki }: Ksztalt) {
  const punkty = [
    ...miejsca.map(({ x, y }) => [x, y]),
    ...zawieszki.map(({ slug, x, y, dx, dy }) => [x + dx * (ZWIS_MM + ZAWIESZKA[slug].mm), y + dy * (ZWIS_MM + ZAWIESZKA[slug].mm)]),
  ];
  const ys = punkty.map(([, y]) => y);
  const srodek = (Math.min(...ys) + Math.max(...ys)) / 2;
  return { srodek, promien: Math.max(...punkty.map(([x, y]) => Math.hypot(x, y - srodek))) + 4 };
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

export class Kartka extends Scena {
  private ksztalt: Ksztalt | null = null;
  /** kamera pochylona myszą - zmiana okna ma tego nie cofać */
  private recznie = false;
  private teraz: Kamera = { obrot: -80 * STOPIEN, pochylenie: 12 * STOPIEN, zoom: 0.8, promien: 88, srodek: 0 };
  private cel: Kamera = { ...SKOS, zoom: 1, promien: 88, srodek: 0 };
  private ped = 0;
  private papier: { url: string; ppm: number } | null = null;

  constructor(
    canvas: HTMLCanvasElement,
    private kartka: HTMLElement,
  ) {
    super(canvas);
    fakturaPapieru().toBlob((blob) => {
      if (!blob || !this.zyje) return;
      this.papier = { url: URL.createObjectURL(blob), ppm: 0 };
      kartka.style.backgroundImage = `linear-gradient(135deg, rgba(255,255,255,0.35), rgba(226,200,166,0.22)), url(${this.papier.url})`;
      this.odswiez();
    });
  }

  zniszcz() {
    super.zniszcz();
    if (this.papier) URL.revokeObjectURL(this.papier.url);
  }

  protected poZmianieRozmiaru() {
    if (!this.recznie) this.cel.pochylenie = this.pochylenie();
  }

  protected noweDane(dane: Dane, stare: Dane | null) {
    const bylo = this.ksztalt;
    this.ksztalt = ksztalt(dane.projekt, dane.koraliki);
    Object.assign(this.cel, kadr(this.ksztalt));
    if (stare?.projekt.typ !== dane.projekt.typ) {
      Object.assign(this.teraz, { promien: this.cel.promien, srodek: this.cel.srodek });
      if (stare) this.teraz.zoom *= 0.86;
    }
    return { bylo, jest: this.ksztalt };
  }

  /** Powrót do ujęcia początkowego, najkrótszą drogą. */
  wyjsciowy() {
    this.recznie = false;
    this.ped = 0;
    const obrot = SKOS.obrot + Math.round((this.teraz.obrot - SKOS.obrot) / (2 * Math.PI)) * 2 * Math.PI;
    Object.assign(this.cel, { obrot, pochylenie: this.pochylenie(), zoom: 1 });
    this.odswiez();
  }

  /** W niskim i szerokim oknie (telefon) kamera schodzi niżej - biżuteria lepiej wypełnia kadr. */
  private pochylenie() {
    return SKOS.pochylenie + (this.w ? gladko(1.1, 2, this.w / (this.h - this.dol)) * 11 * STOPIEN : 0);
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
    this.cel.zoom = ogranicz(this.cel.zoom * razy, 1, MAX_ZOOM);
    this.odswiez();
  }

  // ---------- kamera ----------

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

  protected przesun(dt: number, ile: number): boolean {
    const { teraz } = this;
    const cel: Kamera = this.mini ? { ...this.cel, pochylenie: 42 * STOPIEN, zoom: 1 } : this.cel;
    if (this.ped) {
      this.cel.obrot += this.ped * dt;
      teraz.obrot += this.ped * dt;
      this.ped *= Math.exp(-dt * 3.2);
      if (Math.abs(this.ped) < 0.03) this.ped = 0;
    }
    let ruch = this.ped !== 0;
    for (const klucz of ["obrot", "pochylenie", "zoom", "promien", "srodek"] as const) {
      const roznica = cel[klucz] - teraz[klucz];
      if (Math.abs(roznica) < (klucz === "promien" || klucz === "srodek" ? 0.02 : 0.0006)) teraz[klucz] = cel[klucz];
      else {
        teraz[klucz] += roznica * ile;
        ruch = true;
      }
    }
    return ruch;
  }

  // ---------- rysowanie ----------

  /** Jedna klatka. Zwraca true, gdy coś jest jeszcze w trakcie pojawiania się. */
  protected rysuj(t: number): boolean {
    const { ctx, dane, ksztalt: kszt, w, h } = this;
    if (!dane || !kszt || !w) return false;
    const { metal } = dane.projekt;
    const u = this.uklad(this.teraz);

    this.ustawKartke(u, dane.projekt);
    this.czysc();

    const widac = (p: Punkt, zapas: number) => p.x > -zapas && p.x < w + zapas && p.y > -zapas && p.y < h + zapas;
    // nić leży na wysokości środka kamienia, więc drobne kamyczki wiszą na niej między kamieniami
    const osNici = KAMIEN_MM * 0.42;

    // cienie leżą na kartce, zawsze lekko w prawo i w stronę widza
    const cienWPrawo = (x: number, y: number, dx: number, dy: number) =>
      u.rzut(x + dx * u.ca + dy * u.sa, y - dx * u.sa + dy * u.ca, 0);
    const splaszcz = 0.12 + 0.88 * u.ct;
    kszt.miejsca.forEach((m, i) => {
      const { drobny, slug } = dane.koraliki[i];
      const { r, odsun, sila } = cienKoralika(dane.koraliki[i]);
      const [nx, ny] = [Math.cos(m.kat * STOPIEN), Math.sin(m.kat * STOPIEN)];
      ctx.globalAlpha = (drobny && slug === "przezroczyste" ? 0.45 : drobny ? 0.8 : 1) * sila;
      for (const o of odsun) {
        const p = cienWPrawo(m.x + nx * o, m.y + ny * o, r * 0.24 + (drobny ? 0.5 : 0), r * 0.42 + (drobny ? 0.7 : 0));
        const pr = r * 1.3 * p.k;
        if (widac(p, pr)) ctx.drawImage(this.obrazki.cien, p.x - pr, p.y - pr * splaszcz, 2 * pr, 2 * pr * splaszcz);
      }
    });
    for (const z of kszt.zawieszki) this.zawieszka(z, u, 1, true);
    ctx.globalAlpha = 1;

    this.linia(kszt.nic.map((m) => u.rzut(m.x, m.y, osNici)), 0.5, "#a88a68");

    const postep = this.postepy(t);

    // od najdalszego; zapięcie i zawieszki wchodzą w kolejkę jak koraliki
    const kolejka: { z: number; rysuj: () => void }[] = kszt.miejsca.map((m, i) => {
      const koralik = dane.koraliki[i];
      const p = u.rzut(m.x, m.y, osNici);
      return {
        z: p.z,
        rysuj: () => {
          const e = postep(`k${i}`);
          if (!widac(p, Math.max(...wymiary(koralik)) * p.k)) return;
          // oś otworu (nić) po obrocie kamery
          const kat = m.kat * STOPIEN + this.teraz.obrot;
          const [tx, ty] = [Math.cos(kat), Math.sin(kat) * u.ct];
          rysujKoralik(ctx, this.dpr, koralik, {
            x: p.x,
            y: p.y,
            k: p.k * (0.7 + 0.3 * e),
            osia: Math.atan2(ty, tx),
            skrot: Math.hypot(tx, ty),
            krycie: e,
          });
        },
      };
    });
    const { zPrzodu, lewy, prawy } = kszt.zapiecie;
    const yz = (lewy.y + prawy.y) / 2;
    kolejka.push({
      // kółko z przodu leży trochę niżej niż nić, więc jest bliżej widza albo dalej - zależnie od obrotu
      z: u.rzut(0, yz + (zPrzodu ? 3 : 0), osNici).z,
      rysuj: () => {
        if (zPrzodu) {
          const druty = drutyToggla([lewy.x, lewy.y - yz], [prawy.x, prawy.y - yz]);
          this.metal(u.rzut, druty.map(({ punkty, mm }) => [punkty, mm]), yz, KAMIEN_MM / 2, metal);
        } else this.zapiecie(u.rzut, lewy.x, prawy.x, yz, KAMIEN_MM / 2, metal);
      },
    });
    kszt.zawieszki.forEach((z, i) => {
      const { mm } = ZAWIESZKA[z.slug];
      const p = u.rzut(z.x + z.dx * mm * 0.3, z.y + z.dy * mm * 0.3, osNici);
      kolejka.push({ z: p.z, rysuj: () => this.zawieszka(z, u, postep(`z${i}`), false) });
    });
    kolejka.sort((a, b) => a.z - b.z);
    for (const { rysuj } of kolejka) rysuj();
    return postep.trwa();
  }

  /**
   * Zawieszka leży na kartce, ale jest wypukła, więc na skos spłaszczam ją tylko częściowo -
   * inaczej owoce wyglądałyby jak naklejki. Jej cień leży już zupełnie płasko.
   */
  private zawieszka(m: MiejsceZawieszki, u: ReturnType<Kartka["uklad"]>, postep: number, cien: boolean) {
    const { ctx } = this;
    const { mm } = ZAWIESZKA[m.slug];
    const punkt = cien ? u.rzut(m.x + 1.1 * u.ca + 1.6 * u.sa, m.y - 1.1 * u.sa + 1.6 * u.ca, 0) : u.rzut(m.x, m.y, KAMIEN_MM * 0.42);
    const { k } = u.rzut(m.x + m.dx * mm * 0.5, m.y + m.dy * mm * 0.5, 0);
    const splaszcz = cien ? u.ct : Math.cos(this.teraz.pochylenie * 0.5);
    // kierunek zwisania i prostopadły do niego, po obrocie kamery
    const [vx, vy] = [m.dx * u.ca - m.dy * u.sa, m.dx * u.sa + m.dy * u.ca];
    ctx.save();
    ctx.transform(vy * k, -vx * splaszcz * k, vx * k, vy * splaszcz * k, punkt.x, punkt.y);
    if (!cien) rysujKolko(ctx, m.slug, 0.1, postep, false);
    rysujZawieszke(ctx, m.slug, k * this.dpr, postep, cien);
    if (!cien) rysujKolko(ctx, m.slug, 0.1, postep, true);
    ctx.restore();
  }

  private ustawKartke(u: ReturnType<Kartka["uklad"]>, projekt: Projekt) {
    const { w, h, obrot, dol } = rozmiarKartki(projekt);
    // gęstość kartki w px na mm: ostra w zbliżeniu, a nie za duża dla pamięci telefonu
    const ppm = (this.dpr >= 2 ? 1000 : 1580) / h;
    const rozmiar = `${w}x${h}`;
    const styl = this.kartka.style;
    if (this.papier?.ppm !== ppm || this.kartka.dataset.rozmiar !== rozmiar) {
      this.kartka.dataset.rozmiar = rozmiar;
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
    const owal = (cx: number, rx: number, ry: number, od = 0, do_ = 1) =>
      Array.from({ length: 41 }, (_, i) => {
        const a = (od + ((do_ - od) * i) / 40) * 2 * Math.PI;
        // szerszy z jednej strony, jak prawdziwy karabińczyk
        return [cx + rx * Math.cos(a), ry * Math.sin(a) * (1 - 0.14 * Math.cos(a))] as const;
      });
    const prosta = (a: number, b: number) => [[a, 0] as const, [b, 0] as const];
    const czesci: Czesc[] = [
      [prosta(x1 - 0.2, -7.9), 1],
      [prosta(8, x2 + 0.2), 1],
      [owal(5.7, 2.4, 2.4), 0.9],
      [owal(-6.5, 1.5, 1.5), 0.8],
      [owal(-0.6, 4.3, 2.9), 1.45],
      [prosta(x1 - 0.5, x1 + 0.1), 2.3],
      [prosta(x2 - 0.1, x2 + 0.5), 2.3],
    ];
    this.metal(rzut, czesci, y, r, metal);
  }

  /** Metalowe części zapięcia leżące na kartce i ich cień; y - wysokość, od której liczą się punkty. */
  private metal(rzut: (x: number, y: number, z: number) => Punkt, czesci: Czesc[], y: number, r: number, metal: Metal) {
    const [ciemny, sredni, jasny] = METAL[metal];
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
