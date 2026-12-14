import { KAMIEN_MM } from "@/config/kreator-kamienie";
import { ZAPIECIE_Z_PRZODU, type Metal, type Typ } from "@/lib/kreator";
import { glebokosc, MANEKIN, naManekinie, normalna, zaslania, type NaCiele, type UlozenieNaCiele } from "@/lib/manekin";
import { bryla } from "./bryla";
import { cienKoralika, gladko, ogranicz, rysujKolko, rysujKoralik, rysujZawieszke, wymiary, ZAWIESZKA, ZWIS_MM } from "./koraliki";
import { Scena, STOPIEN, type Dane } from "./scena";
import { drutyToggla, rysujDrut } from "./toggle";

/**
 * Widok na manekinie: obracana bryła szyi albo dłoni (bryla.ts), a na niej biżuteria w tej samej skali.
 * Świat jest w milimetrach zdjęcia (lib/manekin.ts), kamera okrąża manekina i patrzy na wprost, bez perspektywy.
 * Koraliki zasłonięte ciałem rysuję za nim, więc chowają się za szyją także z boku.
 * Manekin stoi na postumencie, który widać po oddaleniu.
 */

/** Najwięcej otoczenia, ile pokazuję wokół krótkiej biżuterii (mm), i przesunięcie kadru w stronę reszty zdjęcia. */
const KADR: Record<Typ, { w: number; h: number; dx: number; dy: number }> = {
  naszyjnik: { w: 245, h: 285, dx: 0, dy: -0.12 },
  bransoletka: { w: 255, h: 300, dx: 0.5, dy: -0.62 },
};
/** Na małym ekranie mniej otoczenia, żeby koraliki nie były drobniejsze niż tyle px na mm. */
const NAJMNIEJ_PX = 2.3;
/** Ile milimetrów szerokości widać w zbliżeniu. */
const ZBLIZENIE_MM: Record<Typ, number> = { naszyjnik: 92, bransoletka: 78 };
/** Postument: lewa i prawa krawędź, tylna i przednia krawędź blatu (mm). */
const POSTUMENT: Record<Typ, [number, number, number, number]> = {
  naszyjnik: [62, 270, 397, 414],
  bransoletka: [2, 196, 319, 341],
};

/** Ujęcia pod strzałkami: od lewego boku do prawego. Dalej jest już to, czego nie ma na zdjęciu. */
export const UJECIA: { nazwa: string; kat: number }[] = [
  { nazwa: "Lewy bok", kat: 54 },
  { nazwa: "Z lewej", kat: 27 },
  { nazwa: "Z przodu", kat: 0 },
  { nazwa: "Z prawej", kat: -27 },
  { nazwa: "Prawy bok", kat: -54 },
];
export const NA_WPROST = 2;
const MAX_KAT = UJECIA[0].kat * STOPIEN;
/** Jak daleko od środka z przodu (część długości nici) patrzy zbliżenie przy największym obrocie. */
const DO_BOKU: Record<Typ, number> = { naszyjnik: 0.2, bransoletka: 0.17 };

/** Cień i kolor ogniw przy zapięciu. */
const OGNIWA: Record<Metal, [string, string]> = { zloto: ["#86591f", "#e0b562"], srebro: ["#666d75", "#d8dce0"] };

/** x, y: środek kadru po obrocie (mm); s: px na mm; kat: dodatni = patrzę z lewej */
type Kamera = { x: number; y: number; s: number; kat: number };
type Wahadlo = { kat: number; predkosc: number };

export class Manekin extends Scena {
  private uklad: UlozenieNaCiele | null = null;
  private zblizenie = false;
  /** ręczne przesunięcie (mm) i powiększenie względem kadru - zostają przy zmianie kamieni */
  private odsun = 0;
  private lupa = 1;
  private kat = 0;
  private ped = 0;
  private teraz: Kamera | null = null;
  private cel: Kamera = { x: 0, y: 0, s: 1, kat: 0 };
  private wahadla: Wahadlo[] = [];
  private poprzedniPed = 0;
  /** kamera w ruchu: bryła rysuje się trochę mniej dokładnie, żeby telefon nadążał */
  private jedzie = false;
  private odczepBryle: () => void;

  constructor(
    canvas: HTMLCanvasElement,
    private gdyUjecie: (i: number) => void = () => undefined,
  ) {
    super(canvas);
    this.odczepBryle = bryla().sluchaj(() => this.odswiez());
  }

  zniszcz() {
    super.zniszcz();
    this.odczepBryle();
  }

  get obracalny() {
    return bryla().obracalna;
  }

  protected poZmianieRozmiaru() {
    this.celuj();
  }

  protected noweDane(dane: Dane, stare: Dane | null) {
    const bylo = this.uklad;
    this.uklad = naManekinie(dane.projekt, dane.koraliki);
    this.dane = dane;
    if (stare?.projekt.typ !== dane.projekt.typ) {
      this.lupa = 1;
      this.odsun = 0;
      this.teraz = null; // między szyją a dłonią kamera nie ma po czym jechać
    }
    // nowa zawieszka chwilę się kołysze
    const znane = bylo?.zawieszki.map((z) => z.slug).join() === this.uklad.zawieszki.map((z) => z.slug).join();
    if (!znane || this.wahadla.length !== this.uklad.zawieszki.length)
      this.wahadla = this.uklad.zawieszki.map((_, i) => ({ kat: stare ? (i % 2 ? -0.2 : 0.2) : 0, predkosc: 0 }));
    this.celuj();
    return { bylo, jest: this.uklad };
  }

  /** Cały manekin albo zbliżenie na zawieszkę; cofa ręczne przesunięcia i obrót. */
  ustawZblizenie(zblizenie: boolean, zObrotem = true) {
    this.zblizenie = zblizenie;
    this.odsun = 0;
    this.lupa = 1;
    this.ped = 0;
    if (zObrotem) this.ustawKat(0);
    this.celuj();
    this.odswiez();
  }

  ustawUjecie(i: number) {
    this.ped = 0;
    this.ustawKat(UJECIA[ogranicz(i, 0, UJECIA.length - 1)].kat * STOPIEN);
    this.celuj();
    this.odswiez();
  }

  private ustawKat(kat: number) {
    this.kat = this.obracalny ? ogranicz(kat, -MAX_KAT, MAX_KAT) : 0;
    const odleglosci = UJECIA.map((u) => Math.abs(u.kat * STOPIEN - this.kat));
    this.gdyUjecie(odleglosci.indexOf(Math.min(...odleglosci)));
  }

  // ---------- kamera ----------

  /** Punkt ze świata po obrocie: x, y na ekranie w mm, z - bliżej widza. */
  private obroc({ x, y, z }: { x: number; y: number; z: number }, kat: number) {
    const { os } = MANEKIN[this.dane!.projekt.typ];
    const [s, c] = [Math.sin(kat), Math.cos(kat)];
    return { x: os + (x - os) * c + z * s, y, z: -(x - os) * s + z * c };
  }

  /**
   * Na co patrzy zbliżenie: na wprost zawieszka najbliżej środka albo środek z przodu,
   * a po obrocie kolejne koraliki po tej samej stronie - jakby kamera jechała wzdłuż naszyjnika.
   */
  private ognisko(kat: number) {
    const { nic, zawieszki } = this.uklad!;
    const naNici = (f: number) => nic[Math.round(ogranicz(f, 0, 1) * (nic.length - 1))];
    const srodek = naNici(0.5);
    const odSrodka = (m: NaCiele) => Math.hypot(m.x - srodek.x, m.y - srodek.y, m.z - srodek.z);
    const z = [...zawieszki].sort((a, b) => odSrodka(a) - odSrodka(b))[0];
    const mm = z ? ZWIS_MM + ZAWIESZKA[z.slug].mm : 0;
    const bok = kat / MAX_KAT;
    const m = naNici(0.5 - DO_BOKU[this.dane!.projekt.typ] * bok);
    // im dalej od środka, tym mniej liczy się zawieszka
    const waga = z ? 1 - gladko(0.1, 0.8, Math.abs(bok)) : 0;
    const [a, b] = [this.obroc(m, kat), z ? this.obroc(z, kat) : srodek];
    return { x: a.x + (b.x - a.x) * waga, y: a.y + (b.y + mm * 0.42 - a.y) * waga, mm };
  }

  private kadr(kat: number): Kamera {
    if (!this.dane || !this.uklad || !this.w) return this.cel;
    const { typ } = this.dane.projekt;
    const [w, h] = [this.w, this.h - (this.mini ? 0 : this.dol)];
    if (this.zblizenie && !this.mini) {
      const { x, y, mm } = this.ognisko(kat);
      return { x, y, s: Math.min(w / ZBLIZENIE_MM[typ], h / (mm * 1.3 + 14)), kat };
    }
    // skala z ujęcia na wprost, żeby obracanie nie zmieniało wielkości
    const widac = this.uklad.miejsca.filter((m) => m.z > 0);
    const xs = widac.map((m) => m.x);
    const ys = [...widac.map((m) => m.y), ...this.uklad.zawieszki.map((m) => m.y + ZWIS_MM + ZAWIESZKA[m.slug].mm)];
    const [x1, x2] = [Math.min(...xs) - 12, Math.max(...xs) + 12];
    const [y1, y2] = [Math.min(...ys) - 22, Math.max(...ys) + 9];
    const k = KADR[typ];
    const s = Math.min(w / (x2 - x1), h / (y2 - y1), this.mini ? Infinity : Math.max(w / k.w, h / k.h, NAJMNIEJ_PX));
    // wolne miejsce w kadrze pokazuje więcej szyi albo dłoni
    const [luzX, luzY] = [Math.max(0, w / s - (x2 - x1)), Math.max(0, h / s - (y2 - y1))];
    const obrocone = widac.map((m) => this.obroc(m, kat).x);
    const x = (Math.min(...obrocone) + Math.max(...obrocone)) / 2;
    return { x: x + (luzX / 2) * k.dx * Math.cos(kat), y: (y1 + y2) / 2 + (luzY / 2) * k.dy, s, kat };
  }

  /** Najdalej widać całego manekina. */
  private najmniej(s: number) {
    const { h, skala } = MANEKIN[this.dane!.projekt.typ];
    return Math.min(1, (this.h - this.dol) / ((h / skala) * 1.06) / s);
  }

  /** Kadr razem z ręcznym powiększeniem i przesunięciem. */
  private celuj() {
    if (!this.dane || !this.uklad || !this.w) return;
    const { typ } = this.dane.projekt;
    const { h, skala } = MANEKIN[typ];
    const kadr = this.kadr(this.kat);
    const min = this.najmniej(kadr.s);
    this.lupa = ogranicz(this.lupa, min, Math.max(1, ((this.w / ZBLIZENIE_MM[typ]) * 2.2) / kadr.s));
    let { x, y } = kadr;
    if (this.lupa > 1 && !this.zblizenie) {
      // przybliżam do zawieszki albo do kamieni na środku, a nie do pustego dekoltu
      const o = this.ognisko(this.kat);
      const t = gladko(1, 1.7, this.lupa);
      [x, y] = [x + (o.x - x) * t, y + (o.y - y) * t];
    } else if (this.lupa < 1) y += (h / skala / 2 - y) * ((1 - this.lupa) / (1 - min));
    const dol = Math.max(h / skala, ...this.uklad.miejsca.map((m) => m.y));
    this.odsun = ogranicz(y + this.odsun, 0, dol) - y;
    this.cel = { x, y: y + this.odsun, s: kadr.s * this.lupa, kat: this.kat };
  }

  /** W bok obraca manekina, w pionie przesuwa kadr. */
  przeciagnij(dx: number, dy: number) {
    if (!this.teraz || !this.dane) return;
    this.ped = 0;
    this.ustawKat(this.kat + dx / this.naRadian());
    this.odsun -= dy / this.teraz.s;
    this.celuj();
    // za palcem bez opóźnienia
    this.teraz.y -= dy / this.teraz.s;
    this.odswiez();
  }

  /** Ile px przeciągnięcia to jeden radian: przód manekina idzie za palcem. */
  private naRadian() {
    return Math.max(150, (this.zblizenie ? 34 : 62) * (this.teraz?.s ?? 1));
  }

  /** Po puszczeniu jeszcze chwilę się obraca (prędkość w px na ms). */
  pusc(predkosc: number) {
    if (this.bezRuchu.matches || !this.obracalny) return;
    this.ped = ogranicz((predkosc * 1000) / this.naRadian(), -3, 3);
    this.odswiez();
  }

  przybliz(razy: number) {
    this.lupa *= razy;
    this.celuj();
    this.odswiez();
  }

  protected przesun(dt: number, ile: number) {
    this.jedzie = false;
    if (!this.w || !this.uklad) return false; // rozmiar okna jeszcze nieznany
    if (this.ped) {
      const bylo = this.kat;
      this.ustawKat(this.kat + this.ped * dt);
      this.ped *= Math.exp(-dt * 4);
      if (Math.abs(this.ped) < 0.03 || this.kat === bylo) this.ped = 0;
      this.celuj();
    }
    const cel = this.mini ? this.kadr(0) : this.cel;
    if (!this.teraz) {
      this.teraz = { ...cel };
      return this.kolysz(dt, 0);
    }
    const { teraz } = this;
    // skala zmienia się o ten sam procent w każdej klatce, więc zbliżanie jest równe
    const ds = Math.log(cel.s / teraz.s);
    const [dx, dy, da] = [cel.x - teraz.x, cel.y - teraz.y, cel.kat - teraz.kat];
    if (!this.ped && Math.abs(ds) < 0.002 && Math.hypot(dx, dy) * teraz.s < 0.3 && Math.abs(da) < 0.002) {
      this.teraz = { ...cel };
      return this.kolysz(dt, 0);
    }
    teraz.s *= Math.exp(ds * ile);
    teraz.x += dx * ile;
    teraz.y += dy * ile;
    teraz.kat += da * ile;
    this.kolysz(dt, dt ? (da * ile) / dt : 0);
    this.jedzie = true;
    return true;
  }

  /** Zawieszki wiszą luźno na kółku, więc przy obrocie zostają w tyle i jeszcze chwilę się kołyszą. */
  private kolysz(dt: number, ped: number) {
    if (this.bezRuchu.matches) {
      for (const w of this.wahadla) w.kat = w.predkosc = 0;
      return false;
    }
    const szarpniecie = ogranicz(ped - this.poprzedniPed, -1.5, 1.5);
    this.poprzedniPed = ped;
    let ruch = false;
    this.wahadla.forEach((w, i) => {
      w.predkosc += szarpniecie * 1.1;
      // krótkimi krokami, żeby przy wolnych klatkach wahadło się nie rozbujało
      for (let k = 0; k < 4; k++) {
        w.predkosc += (-(110 + 14 * (i % 3)) * w.kat - 4.2 * w.predkosc) * (dt / 4);
        w.kat = ogranicz(w.kat + w.predkosc * (dt / 4), -0.3, 0.3);
      }
      if (Math.abs(w.kat) < 0.003 && Math.abs(w.predkosc) < 0.03) w.kat = w.predkosc = 0;
      else ruch = true;
    });
    return ruch;
  }

  // ---------- rysowanie ----------

  protected rysuj(t: number): boolean {
    const { ctx, dane, uklad } = this;
    if (!dane || !uklad || !this.w) return false;
    this.teraz ??= this.mini ? this.kadr(0) : { ...this.cel };
    const { typ } = dane.projekt;
    const { x: cx, y: cy, s, kat } = this.teraz;
    const srodekY = (this.h - (this.mini ? 0 : this.dol)) / 2;
    const [ox, oy] = [this.w / 2 - cx * s, srodekY - cy * s];
    const [sn, cs] = [Math.sin(kat), Math.cos(kat)];
    this.czysc();
    const naEkranie = (m: { x: number; y: number; z: number }) => {
      const p = this.obroc(m, kat);
      return { x: ox + p.x * s, y: oy + p.y * s, z: p.z };
    };
    const widac = (p: { x: number; y: number }, zapas: number) =>
      p.x > -zapas && p.x < this.w + zapas && p.y > -zapas && p.y < this.h + zapas;

    this.postument(typ, ox, oy, s);
    const dpr = this.jedzie ? Math.min(this.dpr, 1.5) : this.dpr;
    const jestManekin = bryla().rysuj(ctx, typ, { x: cx, y: cy, s, kat, w: this.w, h: this.h, dpr, srodekY });

    const postep = this.postepy(t);
    type Rzecz = { z: number; przod: boolean; cien: () => void; rysuj: () => void };
    const rzeczy: Rzecz[] = [];
    uklad.miejsca.forEach((m, i) => {
      const k = dane.koraliki[i];
      const p = naEkranie(m);
      if (!widac(p, 1.5 * Math.max(...wymiary(k)) * s)) return;
      rzeczy.push({
        z: p.z,
        przod: !zaslania(typ, m, kat),
        cien: () => {
          const { r, odsun, sila } = cienKoralika(k);
          const ile = (k.drobny && k.slug === "przezroczyste" ? 0.4 : k.drobny ? 0.8 : 0.95) * sila;
          for (const o of odsun)
            this.cienKoralika(typ, { ...m, x: m.x + m.dx * o, y: m.y + m.dy * o, z: m.z + m.dz * o }, r, naEkranie, kat, ile);
        },
        rysuj: () => {
          const e = postep(`k${i}`);
          // kierunek nici po obrocie kamery
          const [tx, ty] = [m.dx * cs + m.dz * sn, m.dy];
          rysujKoralik(ctx, this.dpr, k, {
            x: p.x,
            y: p.y,
            k: s * (0.7 + 0.3 * e),
            osia: Math.atan2(ty, tx),
            skrot: Math.hypot(tx, ty),
            krycie: e,
          });
        },
      });
    });
    uklad.zawieszki.forEach((m, i) => {
      const z = this.zwisa(typ, m, kat);
      const p = naEkranie(m);
      if (!widac(p, 40 * s)) return;
      const rysujWMiejscu = (gdzie: { x: number; y: number }, cien: boolean) => {
        ctx.save();
        ctx.transform(s, 0, z.pochylX * s, z.pochylY * s, gdzie.x, gdzie.y);
        ctx.rotate(this.wahadla[i]?.kat ?? 0);
        const e = postep(`z${i}`);
        if (!cien) rysujKolko(ctx, m.slug, z.otwarcie, e, false);
        rysujZawieszke(ctx, m.slug, s * this.dpr, e, cien, z.szerokosc);
        if (!cien) rysujKolko(ctx, m.slug, z.otwarcie, e, true);
        ctx.restore();
      };
      rzeczy.push({
        // leży na wierzchu: niżej na nici, pod którą zwisa, są już koraliki bliżej widza
        z: Math.max(p.z, naEkranie(z.srodek).z) + 3,
        przod: !zaslania(typ, z.srodek, kat) || !zaslania(typ, m, kat),
        // cień leży na skórze, czyli głębiej niż zawieszka
        cien: () => rysujWMiejscu(naEkranie({ x: m.x + 1.1, y: m.y + 1.7, z: m.z - KAMIEN_MM * 0.55 }), true),
        rysuj: () => rysujWMiejscu(p, false),
      });
    });
    const [ciemny, jasny] = OGNIWA[dane.projekt.metal];
    for (const m of uklad.zapiecie) {
      const p = naEkranie(m);
      if (!widac(p, 4 * s)) continue;
      const [tx, ty] = [m.dx * cs + m.dz * sn, m.dy];
      const ogniwo = (kolor: string, mm: number) => {
        ctx.beginPath();
        ctx.ellipse(p.x, p.y, Math.max(0.7, 1.5 * Math.hypot(tx, ty)) * s, 1.05 * s, Math.atan2(ty, tx), 0, 2 * Math.PI);
        ctx.lineWidth = mm * s;
        ctx.strokeStyle = kolor;
        ctx.stroke();
      };
      const rysuj = () => {
        ctx.globalAlpha = 1;
        // za manekinem rysuję od wierzchu w głąb
        const kolejno = [() => ogniwo(ciemny, 0.75), () => ogniwo(jasny, 0.4)];
        if (ctx.globalCompositeOperation === "destination-over") kolejno.reverse();
        kolejno.forEach((f) => f());
      };
      rzeczy.push({ z: p.z, przod: !zaslania(typ, m, kat), cien: () => undefined, rysuj });
    }
    if (uklad.toggle) rzeczy.push(...this.toggle(typ, uklad.toggle, dane.projekt.metal, naEkranie, kat));
    rzeczy.sort((a, b) => a.z - b.z);
    const przod = rzeczy.filter((r) => r.przod);

    // cienie tylko na manekinie i postumencie, nie w powietrzu obok
    ctx.globalCompositeOperation = "source-atop";
    for (const r of przod) r.cien();

    // tył chowa się za manekinem; bez manekina nie rysuję go wcale
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "destination-over";
    if (jestManekin) for (const r of rzeczy.filter((n) => !n.przod).reverse()) r.rysuj();

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.beginPath();
    let pisze = false;
    const przerwa = uklad.toggle ? ZAPIECIE_Z_PRZODU / (dane.projekt.dlugosc * 10) / 2 : 0;
    for (const [i, m] of uklad.nic.entries()) {
      const jest = Math.abs(i / (uklad.nic.length - 1) - 0.5) >= przerwa && !zaslania(typ, m, kat);
      const p = naEkranie(m);
      if (jest) (pisze ? ctx.lineTo : ctx.moveTo).call(ctx, p.x, p.y);
      pisze = jest;
    }
    ctx.lineWidth = Math.max(0.6, 0.5 * s);
    ctx.strokeStyle = "#8d6f4e";
    ctx.stroke();
    for (const r of przod) r.rysuj();
    return postep.trwa();
  }

  /** Zapięcie z przodu wisi płasko na ciele, więc po obrocie widać je węższe. */
  private toggle(
    typ: Typ,
    { srodek, lewy, prawy }: NonNullable<UlozenieNaCiele["toggle"]>,
    metal: Metal,
    naEkranie: (m: { x: number; y: number; z: number }) => { x: number; y: number; z: number },
    kat: number,
  ) {
    const { ctx } = this;
    const { s } = this.teraz!;
    const y0 = (lewy.y + prawy.y) / 2;
    const [p, l, r] = [{ ...srodek, y: y0 }, lewy, prawy].map(naEkranie);
    const n = normalna(typ, srodek.x, srodek.y, Math.max(1, srodek.z));
    const obrot = Math.atan2(n.x, Math.max(0.2, n.z)) + kat;
    const szer = Math.max(0.12, Math.abs(Math.cos(obrot)));
    const druty = drutyToggla([(l.x - p.x) / s / szer, (l.y - p.y) / s], [(r.x - p.x) / s / szer, (r.y - p.y) / s]);
    const punkty = (d: (typeof druty)[number], dx = 0, dy = 0) =>
      d.punkty.map(([x, y]) => ({ x: p.x + (x * szer + dx) * s, y: p.y + (y + dy) * s }));
    return [
      {
        z: p.z + 2,
        przod: !zaslania(typ, srodek, kat),
        cien: () => {
          ctx.globalAlpha = 1;
          ctx.strokeStyle = "rgba(50,26,12,0.1)";
          for (const szerzej of [1.6, 0.8, 0.2])
            for (const d of druty) {
              ctx.beginPath();
              for (const q of punkty(d, 0.7, 1.2)) ctx.lineTo(q.x, q.y);
              ctx.lineWidth = (d.mm + szerzej) * s;
              ctx.stroke();
            }
        },
        rysuj: () => {
          ctx.globalAlpha = 1;
          for (const d of druty) rysujDrut(ctx, punkty(d), d.mm, s, metal);
        },
      },
    ];
  }

  /** Cień koralika leży na skórze, więc układa się zgodnie z jej pochyleniem. */
  private cienKoralika(
    typ: Typ,
    m: NaCiele,
    r: number,
    naEkranie: (m: { x: number; y: number; z: number }) => { x: number; y: number },
    kat: number,
    sila: number,
  ) {
    const { ctx } = this;
    const { s } = this.teraz!;
    const n = normalna(typ, m.x, m.y, m.z);
    // punkt na skórze pod koralikiem, odsunięty od światła z lewej góry
    const p = naEkranie({ x: m.x - n.x * r + r * 0.28, y: m.y - n.y * r + r * 0.5, z: m.z - n.z * r * 0.9 });
    const nx = n.x * Math.cos(kat) + n.z * Math.sin(kat);
    const przodem = Math.sqrt(Math.max(0.06, 1 - nx * nx - n.y * n.y));
    const pr = r * 1.42 * s;
    ctx.save();
    ctx.translate(p.x, p.y);
    const obrot = Math.atan2(n.y, nx);
    ctx.rotate(obrot);
    ctx.scale(Math.max(0.35, przodem), 1);
    ctx.globalAlpha = sila;
    ctx.drawImage(this.obrazki.cien, -pr, -pr, 2 * pr, 2 * pr);
    ctx.restore();
  }

  /** Jak układa się zawieszka: wisi pionowo, a tam, gdzie ciało wystaje, opiera się o nie. */
  private zwisa(typ: Typ, m: NaCiele & { slug: string }, kat: number) {
    const { mm, grubosc } = ZAWIESZKA[m.slug];
    const L = ZWIS_MM + mm * 0.6;
    const podSpodem = glebokosc(typ, m.x, m.y + L) + 2.5;
    const wysun = ogranicz(podSpodem - m.z, 0, L * 0.9);
    const d = Math.hypot(L, wysun);
    // leży płasko na ciele, więc z boku widać ją węższą, ale owoce są pękate
    const n = normalna(typ, m.x, m.y + L * 0.5, Math.max(1, m.z));
    const obrot = Math.atan2(n.x, Math.max(0.2, n.z)) * 0.65 + kat;
    return {
      szerokosc: Math.hypot(Math.cos(obrot), grubosc * Math.sin(obrot)),
      /** kółko łącznikowe jest prostopadłe do zawieszki: na wprost widać samą krawędź */
      otwarcie: Math.abs(Math.sin(obrot)),
      pochylX: (wysun / d) * Math.sin(kat),
      pochylY: L / d,
      srodek: { x: m.x, y: m.y + L * 0.7, z: m.z + wysun * 0.7 + 1 },
    };
  }

  /** Jasny postument: wąski blat widziany trochę z góry i gładki przód. */
  private postument(typ: Typ, ox: number, oy: number, s: number) {
    const { ctx } = this;
    const [x1, x2, tyl, przod] = POSTUMENT[typ].map((v, i) => (i < 2 ? ox : oy) + v * s);
    // sam skrawek blatu u dołu kadru wyglądałby jak błąd, więc postument pojawia się płynnie
    const krycie = ogranicz((this.h - przod) / (przod - tyl), 0, 1);
    if (!krycie) return;
    ctx.globalAlpha = krycie;
    const wciecie = (przod - tyl) * 0.9;
    const blat = ctx.createLinearGradient(0, tyl, 0, przod);
    blat.addColorStop(0, "#efe2d0");
    blat.addColorStop(1, "#faf3e8");
    ctx.fillStyle = blat;
    ctx.beginPath();
    ctx.moveTo(x1 + wciecie, tyl);
    ctx.lineTo(x2 - wciecie, tyl);
    ctx.lineTo(x2, przod);
    ctx.lineTo(x1, przod);
    ctx.fill();
    const front = ctx.createLinearGradient(x1, 0, x2, 0);
    front.addColorStop(0, "#eadbc7");
    front.addColorStop(0.35, "#f3e8d9");
    front.addColorStop(1, "#dfccb4");
    ctx.fillStyle = front;
    ctx.fillRect(x1, przod, x2 - x1, Math.max(0, this.h - przod) + 1);
    ctx.fillStyle = "rgba(255,255,255,0.55)";
    ctx.fillRect(x1, przod, x2 - x1, Math.max(1, 0.5 * s));
    // cień pod podstawą manekina
    const { w, h, skala } = MANEKIN[typ];
    const naszyjnik = typ === "naszyjnik";
    const [bx, by] = [ox + ((naszyjnik ? 0.49 : 0.318) * w * s) / skala, oy + ((h - 14) / skala) * s];
    const [rx, ry] = [(naszyjnik ? 92 : 78) * s, 7 * s];
    ctx.globalAlpha = 0.75 * krycie;
    ctx.drawImage(this.obrazki.cien, bx - rx, by - ry, 2 * rx, 2 * ry);
    ctx.globalAlpha = 1;
  }
}
