import { ZAWIESZKA, gladko, ogranicz } from "./koraliki";
import { Scena, STOPIEN, type Dane } from "./scena";
import { kamera, silnik, zOsi, type Klatka, type Nastroj } from "./studio-gl";
import { jednostka, krzyzowo, plus, uklad3D, type Uklad3D, type V3 } from "./studio-uklad";

/**
 * Widok „Studio 3D”: ta sama biżuteria co na manekinie i na kartce, ale z prawdziwych brył, w świetle z okna.
 * Można ją obejrzeć z każdej strony, unieść w powietrze i przejechać aparatem wzdłuż koralików.
 */

export type { Nastroj } from "./studio-gl";
export const NASTROJE: Record<Nastroj, string> = { dzien: "Dzień", zlota: "Złota godzina", wieczor: "Wieczór" };

export type UjecieStudia = "calosc" | "powietrze" | "makro" | "nisko" | "gory" | "zapiecie";
export const UJECIA_STUDIA: Record<UjecieStudia, string> = {
  calosc: "Całość",
  powietrze: "W powietrzu",
  makro: "Makro",
  nisko: "Tuż nad stołem",
  gory: "Z góry",
  zapiecie: "Zapięcie",
};

/** az - z której strony (radiany, 0 to przód), wys - kąt nad stołem, odl - ile promieni od celu, w - uniesienie 0-1 */
type Kamera = { az: number; wys: number; odl: number; ostrosc: number; w: number; cx: number; cy: number; cz: number };
const KLUCZE = ["az", "wys", "odl", "ostrosc", "w", "cx", "cy", "cz"] as const;

const POLE = 27 * STOPIEN;
const PRZECHYL = 60 * STOPIEN;
const MAX_WYS = 87 * STOPIEN;
const DWA_PI = 2 * Math.PI;
/** Od najładniejszego: jaka część rozdzielczości i czy oszczędzać na próbkach cienia (to mniej widać niż rozdzielczość). */
const POZIOMY = [
  [1, false],
  [1, true],
  [0.82, true],
  [0.66, true],
  [0.5, true],
] as const;
const LOT_S = 19;
const MAX_PIKSELI = 1.1e6;

export type Wskazany = { nazwa: string; x: number; y: number } | null;

export class Studio extends Scena {
  private s: ReturnType<typeof silnik>;
  private uklad: Uklad3D | null = null;
  private ujecie: UjecieStudia;
  private nastroj: Nastroj = "dzien";
  private teraz: Kamera = { az: -1.1, wys: 0.5, odl: 1.5, ostrosc: 0.3, w: 0, cx: 0, cy: 0, cz: 0 };
  /** ręczne poprawki do ujęcia */
  private az = 0;
  private wys = 0;
  private zoom = 1;
  /** miejsce na nici w ujęciu makro (0-1) */
  private naNici = 0.5;
  private ped = 0;
  /** od kiedy trwa lot kamery; 0 - nie leci */
  private lot = 0;
  private poLocie: "calosc" | "powietrze" = "calosc";
  private odpoczynek = 0;
  private kolysanie = 0;
  private zegar0 = performance.now();
  private starty: number[] = [];
  private odKiedy = 0;
  private startyZawieszek: number[] = [];
  private czekaNaWejscie = true;
  private wahania: { kat: number; v: number }[] = [];
  private widoczna = true;
  private poziom = 0;
  /** najładniejszy poziom, przy którym karta graficzna nadąża */
  private najlepszy = 0;
  private pomiarow = 0;
  private czasy: number[] = [];
  private ostatnia = 0;
  /** zdjęcie do zapisania ma stałą, pełną jakość */
  private zdjecie = false;
  /** o ile w prawo przesunięty jest środek kadru - z lewej zostaje wtedy miejsce na tekst */
  private wBok = 0;

  constructor(
    canvas: HTMLCanvasElement,
    private naZmiane: { ujecie?: (u: UjecieStudia) => void; lot?: (leci: boolean) => void; padl?: () => void } = {},
    poczatek: { ujecie?: UjecieStudia; nastroj?: Nastroj } = {},
  ) {
    super(canvas);
    this.ujecie = poczatek.ujecie ?? "calosc";
    this.nastroj = poczatek.nastroj ?? "dzien";
    this.ustawPoczatek();
    this.s = silnik(() => {
      if (this.czekaNaWejscie) this.wejscie();
      this.odswiez();
    });
  }

  /** false, gdy przeglądarka nie ma WebGL2 */
  get dziala() {
    return !!this.s;
  }

  zniszcz() {
    super.zniszcz();
    this.s?.odczep();
  }

  private zegar(t = performance.now()) {
    return (t - this.zegar0) / 1000;
  }

  // ---------- dane ----------

  protected noweDane(dane: Dane, stare: Dane | null) {
    const bylo = this.uklad;
    this.uklad = uklad3D(dane);
    const t = this.zegar();
    const nowyKsztalt = !stare || stare.projekt.typ !== dane.projekt.typ || stare.projekt.dlugosc !== dane.projekt.dlugosc;
    this.wahania = this.uklad.zawieszki.map((_, i) => this.wahania[i] ?? { kat: 0, v: 0 });
    if (!bylo || stare?.projekt.typ !== dane.projekt.typ) {
      this.czekaNaWejscie = true;
      if (this.s?.silnik.gotowy) this.wejscie();
    } else {
      // zostaje to, co ma w pobliżu taki sam koralik; reszta wskakuje na nić od środka na boki
      let nowych = 0;
      const srodek = this.uklad.koraliki.length / 2;
      this.starty = this.uklad.koraliki.map(({ slug, poz }, i) => {
        if (nowyKsztalt && bylo.koraliki.length) return -9;
        if (bylo.koraliki.some((b) => b.slug === slug && Math.hypot(b.poz[0] - poz[0], b.poz[1] - poz[1]) < 3)) return -9;
        nowych++;
        return this.bezRuchu.matches ? -9 : t + Math.abs(i - srodek) * 0.006;
      });
      this.startyZawieszek = this.uklad.zawieszki.map(({ slug }) => (bylo.zawieszki.some((b) => b.slug === slug) ? -9 : t + (nowych ? 0.3 : 0)));
      this.uklad.zawieszki.forEach((_, i) => {
        if (this.startyZawieszek[i] > 0) this.wahania[i] = { kat: 0, v: 5 };
      });
    }
    this.s?.silnik.ustawUklad(this.uklad, this.starty);
    return { bylo: bylo?.ksztalt ?? null, jest: this.uklad.ksztalt };
  }

  /** Koraliki spadają na nić jeden po drugim, od zapięcia do środka. */
  private wejscie() {
    // koraliki spadają na nić dopiero wtedy, gdy ktoś na to patrzy
    if (!this.uklad || !this.s || !this.widoczna) return;
    this.czekaNaWejscie = false;
    const t = this.zegar();
    const n = this.uklad.koraliki.length;
    const krok = 1.5 / Math.max(1, n / 2);
    const bez = this.bezRuchu.matches;
    this.starty = this.uklad.koraliki.map((_, i) => (bez ? -9 : t + 0.15 + (n / 2 - Math.abs(i - n / 2)) * krok));
    this.startyZawieszek = this.uklad.zawieszki.map(() => (bez ? -9 : t + 1.75));
    this.odKiedy = bez ? -9 : t;
    this.s.silnik.ustawUklad(this.uklad, this.starty);
    this.odswiez();
  }

  protected poZmianieRozmiaru() {}

  // ---------- ujęcia ----------

  ustawUjecie(u: UjecieStudia) {
    this.przerwijLot();
    this.ujecie = u;
    this.wyjsciowy();
  }

  ustawNastroj(n: Nastroj) {
    this.nastroj = n;
    this.odswiez();
  }

  wyjsciowy() {
    this.az = 0;
    this.wys = 0;
    this.zoom = 1;
    this.ped = 0;
    this.naNici = 0.5;
    this.odpoczynek = 0;
    if (this.ujecie === "makro") {
      const zawieszka = this.uklad?.zawieszki.length;
      // przy zawieszce na środku zaczynam obok niej, żeby było widać i kamienie, i ją
      this.naNici = zawieszka ? 0.462 : 0.5;
    }
    this.odswiez();
  }

  private ustawPoczatek() {
    const cel = this.cel();
    Object.assign(this.teraz, cel, { az: cel.az - 1.1, wys: cel.wys + 0.3, odl: cel.odl * 1.4 });
  }

  /** Najważniejsze liczby sceny: promień biżuterii i wysokość, na której wisi po uniesieniu. */
  private miary(w: number) {
    const R = this.uklad?.promien ?? 80;
    const zwis = this.uklad?.zwis ?? 0;
    return { R, kat: PRZECHYL * w, wGore: w * (R * Math.sin(PRZECHYL) + zwis * 0.35 + 9) };
  }

  /** Punkt biżuterii w świecie: na stole albo uniesiony i przechylony. */
  private swiat(p: V3, w: number): V3 {
    const { kat, wGore } = this.miary(w);
    const [c, s] = [Math.cos(kat), Math.sin(kat)];
    return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c + wGore];
  }

  /** Ile razy dalej trzeba stanąć, żeby koło o promieniu 1 zmieściło się w kadrze. */
  private dopasuj() {
    const wolne = Math.max(0.35, (this.h - this.dol) / Math.max(1, this.h));
    const f = Math.tan(POLE / 2);
    const proporcja = this.h ? (this.w * (1 - this.wBok)) / (this.h * wolne) : 1.4;
    return 1.06 / (f * wolne * Math.min(1, proporcja));
  }

  private cel(): Kamera {
    const u = this.uklad;
    const R = u?.promien ?? 80;
    const D = this.dopasuj();
    const baza = { cx: 0, cy: 0, cz: 0, w: 0, ostrosc: 0.35 };
    const az = this.az;
    if (this.lot && u) return this.wLocie(u, D);
    if ((this.ujecie === "makro" || this.ujecie === "zapiecie") && u) {
      const przod = u.ksztalt.zapiecie.zPrzodu;
      const t = this.ujecie === "zapiecie" ? 1 : this.naNici;
      const { poz, kierunek } = u.naNici(t);
      // z tyłu patrzę na przerwę między końcami nici
      const cel: V3 = this.ujecie === "zapiecie" ? [0, poz[1] - (przod ? 3 : 0), 2] : poz;
      const naZewnatrz = Math.atan2(kierunek[1], kierunek[0]);
      const odl = (this.ujecie === "zapiecie" ? 62 : u.zawieszki.length ? 66 : 54) * (D / 4.6) ** 0.6;
      return {
        ...baza,
        cx: cel[0], cy: cel[1], cz: cel[2],
        az: (this.ujecie === "zapiecie" ? (przod ? 0.35 : Math.PI + 0.35) : naZewnatrz) + az,
        wys: ogranicz((this.ujecie === "zapiecie" ? 42 : 30) * STOPIEN + this.wys, 5 * STOPIEN, MAX_WYS),
        odl: odl / this.zoom,
        ostrosc: 2.6,
      };
    }
    const wzor = {
      calosc: { az: -0.42, wys: 47, odl: 0.94, ostrosc: 0.7, w: 0 },
      powietrze: { az: -0.35, wys: 8, odl: 1.27, ostrosc: 0.9, w: 1 },
      nisko: { az: -0.5, wys: 12, odl: 0.52, ostrosc: 2, w: 0 },
      gory: { az: 0, wys: 87, odl: 1, ostrosc: 0, w: 0 },
      makro: { az: 0, wys: 30, odl: 1, ostrosc: 1, w: 0 },
      zapiecie: { az: 0, wys: 30, odl: 1, ostrosc: 1, w: 0 },
    }[this.ujecie];
    const kam: Kamera = {
      ...baza,
      az: wzor.az + az,
      wys: ogranicz(wzor.wys * STOPIEN + this.wys, (wzor.w ? 1 : 4) * STOPIEN, MAX_WYS),
      odl: (R * D * wzor.odl) / this.zoom,
      ostrosc: wzor.ostrosc,
      w: wzor.w,
    };
    const { wGore } = this.miary(wzor.w);
    kam.cz = wGore - (wzor.w ? (u?.zwis ?? 0) * 0.3 : 0);
    if (this.ujecie === "nisko") Object.assign(kam, { cy: -R * 0.8, cz: R * 0.12 });
    // w zbliżeniu kamera krąży wokół koralików, które ma najbliżej
    const f = gladko(1.05, 2.4, this.zoom);
    if (f > 0 && u) {
      const p = this.najblizszy(u, kam);
      kam.cx += (p[0] - kam.cx) * f;
      kam.cy += (p[1] - kam.cy) * f;
      kam.cz += (p[2] - kam.cz) * f;
      kam.ostrosc += (2 - kam.ostrosc) * f;
    }
    return kam;
  }

  /** Miejsce biżuterii najbliżej kamery, uśrednione z sąsiadami, żeby nie skakało. */
  private najblizszy(u: Uklad3D, kam: Kamera): V3 {
    const [x, y] = [Math.sin(kam.az), -Math.cos(kam.az)];
    let [waga, s]: [number, V3] = [0, [0, 0, 0]];
    for (const { poz } of u.koraliki) {
      const p = this.swiat(poz, kam.w);
      const g = Math.exp((p[0] * x + p[1] * y - u.promien) / 5);
      waga += g;
      s = plus(s, p, g);
    }
    return waga ? [s[0] / waga, s[1] / waga, s[2] / waga] : s;
  }

  // ---------- lot kamery ----------

  /** Przelot: wzdłuż koralików z bliska, uniesienie, pełny obrót i powrót na stół. */
  lec(potem: "calosc" | "powietrze" = "calosc") {
    this.poLocie = potem;
    this.lot = performance.now();
    this.ped = 0;
    this.naZmiane.lot?.(true);
    this.odswiez();
  }

  przerwijLot() {
    if (!this.lot) return;
    this.lot = 0;
    this.naZmiane.lot?.(false);
  }

  private wLocie(u: Uklad3D, D: number): Kamera {
    const t = (performance.now() - this.lot) / 1000;
    const zaPrzodem = u.ksztalt.zapiecie.zPrzodu;
    const { wGore } = this.miary(1);
    if (t < 8.4) {
      // makro: aparat sunie nad koralikami
      const e = gladko(0, 8.4, t) * 0.75 + (t / 8.4) * 0.25;
      const s = zaPrzodem ? 0.72 + 0.24 * e : 0.27 + 0.25 * e;
      const { poz, kierunek } = u.naNici(s);
      return {
        cx: poz[0], cy: poz[1], cz: poz[2],
        az: Math.atan2(kierunek[1], kierunek[0]) - 0.45 + 0.75 * e,
        wys: (17 + 15 * e) * STOPIEN,
        odl: 44 + 16 * e,
        ostrosc: 3,
        w: 0,
      };
    }
    if (t < 16) {
      const e = gladko(8.4, 16.4, t);
      return { cx: 0, cy: 0, cz: wGore - u.zwis * 0.3, az: 0.3 + DWA_PI * e, wys: (24 - 18 * e) * STOPIEN, odl: u.promien * D * 1.17, ostrosc: 0.9, w: 1 };
    }
    return { cx: 0, cy: 0, cz: 0, az: DWA_PI - 0.42, wys: 47 * STOPIEN, odl: u.promien * D * 0.94, ostrosc: 0.7, w: 0 };
  }

  // ---------- sterowanie ----------

  private dotkniete() {
    this.odpoczynek = performance.now();
    if (this.lot) {
      // zatrzymany lot zostaje tam, gdzie był
      const { w } = this.teraz;
      this.przerwijLot();
      this.ujecie = w > 0.5 ? "powietrze" : "calosc";
      this.wyjsciowy();
      this.naZmiane.ujecie?.(this.ujecie);
      this.odpoczynek = performance.now();
    }
  }

  przeciagnij(dx: number, dy: number) {
    this.dotkniete();
    const { R } = this.miary(0);
    if (this.ujecie === "makro" && this.uklad) {
      const mm = (2 * this.teraz.odl * Math.tan(POLE / 2)) / Math.max(1, this.h);
      this.naNici = ogranicz(this.naNici - (dx * mm) / (this.uklad.ksztalt.nic.length ? R * 5.2 : 400), 0.02, 0.98);
    } else {
      const o = -dx * (this.zoom > 1.4 ? 0.0032 : 0.0072);
      this.az += o;
      this.teraz.az += o;
    }
    this.wys = ogranicz(this.wys + dy * 0.0055, -1.3, 1.4);
    this.ped = 0;
    for (const z of this.wahania) z.v += dx * 0.012;
    this.odswiez();
  }

  pusc(predkosc: number) {
    if (this.bezRuchu.matches || this.ujecie === "makro") return;
    this.ped = ogranicz(-predkosc * 7.2, -5, 5);
    this.odswiez();
  }

  obroc(stopnie: number) {
    this.dotkniete();
    if (this.ujecie === "makro") this.naNici = ogranicz(this.naNici + stopnie / 900, 0.02, 0.98);
    else this.az += stopnie * STOPIEN;
    this.odswiez();
  }

  pochyl(stopnie: number) {
    this.dotkniete();
    this.wys = ogranicz(this.wys + stopnie * STOPIEN, -1.3, 1.4);
    this.odswiez();
  }

  przybliz(razy: number) {
    this.dotkniete();
    const [min, max] = this.ujecie === "makro" || this.ujecie === "zapiecie" ? [0.55, 2.4] : [0.8, 5];
    this.zoom = ogranicz(this.zoom * razy, min, max);
    this.odswiez();
  }

  /** Poza ekranem strony nie rysuję i nie kręcę biżuterią. */
  ustawWidoczna(widoczna: boolean) {
    this.widoczna = widoczna;
    if (!widoczna) return;
    if (this.czekaNaWejscie && this.s?.silnik.gotowy) this.wejscie();
    this.odswiez();
  }

  ustawBok(wBok: number) {
    if (wBok === this.wBok) return;
    this.wBok = wBok;
    this.ustawPoczatek();
    this.odswiez();
  }

  // ---------- wskazywanie ----------

  private klatkaKamery(w: number, h: number) {
    const { az, wys, odl, cx, cy, cz } = this.teraz;
    const cel: V3 = [cx, cy, cz];
    const oko: V3 = [cx + Math.sin(az) * Math.cos(wys) * odl, cy - Math.cos(az) * Math.cos(wys) * odl, Math.max(1.5, cz + Math.sin(wys) * odl)];
    return { oko, cel, pole: POLE, w, h, wGore: this.mini || !this.h ? 0 : this.dol / this.h, wBok: this.zdjecie ? 0 : this.wBok };
  }

  /** Koralik albo zawieszka pod palcem; `numer` pozwala do niego podjechać. */
  wskaz(x: number, y: number): (NonNullable<Wskazany> & { numer: number }) | null {
    if (!this.uklad || this.lot) return null;
    const { macierz: m } = kamera(this.klatkaKamery(this.w, this.h));
    const rzut = (p: V3) => {
      const s = this.swiat(p, this.teraz.w);
      const [a, b, d] = [0, 1, 3].map((r) => m[r] * s[0] + m[r + 4] * s[1] + m[r + 8] * s[2] + m[r + 12]);
      return { x: ((a / d) * 0.5 + 0.5) * this.w, y: (0.5 - (b / d) * 0.5) * this.h, d };
    };
    const skala = this.h / 2 / Math.tan(POLE / 2);
    let wynik: { nazwa: string; x: number; y: number; numer: number; d: number } | null = null;
    this.uklad.zawieszki.forEach(({ slug }, i) => {
      const { mm, proporcje, nazwa } = ZAWIESZKA[slug];
      const model = this.modelZawieszki(i);
      const s: V3 = [0, 1, 2].map((r) => model[4 + r] * (4 + mm * 0.5) + model[12 + r]) as V3;
      const [a, b, d] = [0, 1, 3].map((r) => m[r] * s[0] + m[r + 4] * s[1] + m[r + 8] * s[2] + m[r + 12]);
      const p = { x: ((a / d) * 0.5 + 0.5) * this.w, y: (0.5 - (b / d) * 0.5) * this.h };
      const r = Math.max(14, ((mm * Math.max(0.6, proporcje)) / 2) * (skala / d));
      if (Math.hypot(p.x - x, p.y - y) < r && (!wynik || d < wynik.d)) wynik = { nazwa, ...p, y: p.y - r, d, numer: -1 };
    });
    if (wynik) return wynik;
    this.uklad.koraliki.forEach(({ nazwa, poz, promien }, i) => {
      const p = rzut(poz);
      const r = Math.max(11, promien * (skala / p.d) * 1.1);
      const o = Math.hypot(p.x - x, p.y - y);
      if (o < r && (!wynik || p.d < wynik.d - 2)) wynik = { nazwa, x: p.x, y: p.y - promien * (skala / p.d), d: p.d, numer: i };
    });
    return wynik;
  }

  /** Podjeżdża do wskazanego koralika w ujęciu makro. */
  podjedz(numer: number) {
    const u = this.uklad;
    const cel = u?.koraliki[numer];
    if (!u || !cel) return;
    this.przerwijLot();
    this.ujecie = "makro";
    this.wyjsciowy();
    let najlepszy = 9e9;
    for (let i = 0; i <= 200; i++) {
      const { poz } = u.naNici(i / 200);
      const o = Math.hypot(poz[0] - cel.poz[0], poz[1] - cel.poz[1]);
      if (o < najlepszy) [najlepszy, this.naNici] = [o, i / 200];
    }
    this.naZmiane.ujecie?.("makro");
    this.odswiez();
  }

  // ---------- ruch ----------

  protected przesun(dt: number, ile: number): boolean {
    const { teraz } = this;
    let ruch = false;
    if (this.lot && performance.now() - this.lot > (this.poLocie === "powietrze" ? 16 : LOT_S) * 1000) {
      this.przerwijLot();
      this.ujecie = this.poLocie;
      this.wyjsciowy();
      this.naZmiane.ujecie?.(this.ujecie);
    }
    if (this.ped) {
      this.az += this.ped * dt;
      this.ped *= Math.exp(-dt * 2.6);
      if (Math.abs(this.ped) < 0.03) this.ped = 0;
      ruch = true;
    }
    // w powietrzu biżuteria kołysze się w prawo i w lewo, dopóki nikt jej nie dotyka; bokiem prawie by jej nie było widać
    const kreci = this.ujecie === "powietrze" && !this.lot && !this.mini && !this.bezRuchu.matches && this.widoczna;
    if (kreci && performance.now() - this.odpoczynek > 2600) this.az += dt * 0.36 * Math.cos((this.kolysanie += dt * 0.45));
    const cel = this.mini ? { ...this.cel(), w: 0, wys: 0.9 } : this.cel();
    // najkrótszą drogą dookoła
    teraz.az += Math.round((cel.az - teraz.az) / DWA_PI) * DWA_PI;
    const wolniej = this.lot ? 0.42 : 0.72;
    const krok = this.bezRuchu.matches && !this.lot ? 1 : 1 - (1 - Math.min(ile, 0.999)) ** wolniej;
    const staraW = teraz.w;
    for (const k of KLUCZE) {
      const roznica = cel[k] - teraz[k];
      if (Math.abs(roznica) < (k === "az" || k === "wys" || k === "w" ? 0.0004 : 0.004)) teraz[k] = cel[k];
      else {
        teraz[k] += roznica * krok;
        ruch = true;
      }
    }
    for (const z of this.wahania) {
      z.v += ((teraz.w - staraW) * 14 - z.kat * 46 - z.v * 1.9) * dt;
      z.kat = ogranicz(z.kat + z.v * dt, -0.6, 0.6);
      if (Math.abs(z.kat) > 0.002 || Math.abs(z.v) > 0.01) ruch = true;
      else z.kat = z.v = 0;
    }
    return (ruch || kreci || !!this.lot) && this.widoczna;
  }

  // ---------- rysowanie ----------

  private modelZawieszki(i: number) {
    const z = this.uklad!.zawieszki[i];
    const { w } = this.teraz;
    const { kat } = this.miary(w);
    const [c, s] = [Math.cos(kat), Math.sin(kat)];
    const obroc = (v: V3): V3 => [v[0], v[1] * c - v[2] * s, v[1] * s + v[2] * c];
    // na stole leży odchylona na zewnątrz, w powietrzu zwisa prosto w dół i patrzy od środka na zewnątrz
    const lezy = obroc(z.kierunek);
    const wBok = jednostka(plus([z.poz[0], z.poz[1], 0], [0, 0, 0]));
    const f = gladko(0.05, 0.8, w);
    const bujanie = this.wahania[i]?.kat ?? 0;
    const styczna = jednostka(krzyzowo([0, 0, 1], wBok));
    const wisi = jednostka(plus([0, 0, -1], styczna, bujanie * 0.9));
    let y = jednostka(plus([lezy[0] * (1 - f), lezy[1] * (1 - f), lezy[2] * (1 - f)], wisi, f));
    if (w < 0.05 && bujanie) y = jednostka(plus(y, obroc(jednostka(krzyzowo([0, 0, 1], z.kierunek))), bujanie * 0.35));
    const przod = jednostka(plus([obroc([0, 0, 1])[0] * (1 - f), obroc([0, 0, 1])[1] * (1 - f), obroc([0, 0, 1])[2] * (1 - f)], wBok, f));
    const x = jednostka(krzyzowo(y, przod));
    return zOsi(x, y, krzyzowo(x, y), this.swiat(z.poz, w));
  }

  private klatka3D(w: number, h: number, t: number): Klatka {
    const { teraz } = this;
    const { kat, wGore } = this.miary(teraz.w);
    const [c, s] = [Math.cos(kat), Math.sin(kat)];
    return {
      ...this.klatkaKamery(w, h),
      model: new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, wGore, 1]),
      zawieszki: (this.uklad?.zawieszki ?? []).map((_, i) => {
        const e = ogranicz((t - (this.startyZawieszek[i] ?? -9)) / 0.5, 0, 1);
        return { model: this.modelZawieszki(i), skala: e <= 0 ? 0 : 1 - (1 - e) ** 3 };
      }),
      nastroj: this.nastroj,
      przeslona: this.mini ? 0 : teraz.ostrosc,
      czas: t,
      odKiedy: this.odKiedy,
      oszczednie: !this.zdjecie && POZIOMY[this.poziom][1],
      dokladnie: this.zdjecie,
    };
  }

  protected rysuj(t0: number): boolean {
    const { ctx, w, h } = this;
    if (!w || !this.s || !this.uklad) return false;
    if (this.s.silnik.zepsuty) {
      this.s.odczep();
      this.s = silnik(() => this.odswiez());
      if (!this.s) {
        this.naZmiane.padl?.();
        return false;
      }
      this.s.silnik.ustawUklad(this.uklad, this.starty);
    }
    this.mierz(t0);
    const t = this.zegar(t0);
    // duża scena zaczyna od rozsądnej liczby pikseli
    const skala = Math.min(this.dpr, 2, Math.sqrt(MAX_PIKSELI / (w * h))) * POZIOMY[this.poziom][0];
    const obraz = this.s.silnik.rysuj(this.klatka3D(w * skala, h * skala, t));
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(obraz, 0, 0, ctx.canvas.width, ctx.canvas.height);
    const koniec = Math.max(this.odKiedy, ...this.starty, ...this.startyZawieszek) + 0.6;
    return this.widoczna && t < koniec && !this.czekaNaWejscie;
  }

  /** Gdy klatki trwają za długo, oszczędzam na cieniach i rozdzielczości - płynność jest ważniejsza niż ostrość w ruchu. */
  private mierz(t: number) {
    const dt = t - this.ostatnia;
    this.ostatnia = t;
    if (dt <= 0 || dt > 1000) {
      this.czasy = [];
      return;
    }
    // liczy się średnia: przeciążona karta graficzna daje kilka szybkich klatek i jedną bardzo długą
    this.czasy.push(Math.min(dt, 300));
    if (this.czasy.length < 16) return;
    const sredni = this.czasy.slice(1).reduce((a, b) => a + b, 0) / 15;
    this.czasy = [];
    // pierwsze klatki są wolne, bo karta graficzna dopiero wczytuje studio
    if (++this.pomiarow < 4) return;
    if (sredni > 30 && this.poziom < POZIOMY.length - 1) {
      this.poziom = Math.min(POZIOMY.length - 1, this.poziom + (sredni > 70 ? 2 : 1));
      this.najlepszy = Math.max(this.najlepszy, this.poziom - (sredni > 70 ? 1 : 0));
    } else if (sredni < 21 && this.poziom > this.najlepszy) this.poziom--;
  }

  /** Obraz do zapisania: kwadratowe albo pionowe zdjęcie tego, co widać, w pełnej jakości. */
  zdjecieW(szer: number, wys: number): HTMLCanvasElement | null {
    if (!this.s || !this.uklad) return null;
    const c = document.createElement("canvas");
    c.width = szer;
    c.height = wys;
    const g = c.getContext("2d");
    if (!g) return null;
    const { w, h, dol } = this;
    // kadr do zapisu ma inne proporcje niż okno, więc odległość liczy się od nowa
    const przedtem = { ...this.teraz };
    const D0 = this.dopasuj();
    Object.assign(this, { w: szer, h: wys, dol: 0 });
    this.teraz.odl *= this.dopasuj() / D0;
    this.zdjecie = true;
    try {
      g.drawImage(this.s.silnik.rysuj(this.klatka3D(szer, wys, this.zegar())), 0, 0);
    } finally {
      this.zdjecie = false;
      this.teraz = przedtem;
      Object.assign(this, { w, h, dol });
      this.odswiez();
    }
    return c;
  }
}
