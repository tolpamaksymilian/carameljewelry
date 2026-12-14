/**
 * Ułożenie biżuterii na manekinie (/kreator): z długości w centymetrach liczę, gdzie w przestrzeni leży każdy koralik.
 *
 * Manekin to bryła zrobiona ze zdjęcia (głębokość: lib/manekin-glebia.ts), a biżuteria to zamknięta pętla wokół
 * szyi albo nadgarstka, która dotyka jej powierzchni. Pętla ma jeden parametr t: im większy, tym niżej leży
 * i tym jest dłuższa - szukam takiego t, przy którym jej długość zgadza się z wybraną. Wymiary ciała są oszacowane
 * (przeciętna kobieta: szyja ok. 32 cm, nadgarstek ok. 15 cm), więc podgląd jest orientacyjny.
 *
 * Układ: milimetry od lewego górnego rogu zdjęcia, x w prawo, y w dół, z w stronę widza (0 = obrys sylwetki).
 */
import { KAMIEN_MM } from "@/config/kreator-kamienie";
import { rozmiesc, ZAPIECIE_Z_PRZODU, type Koralik, type Projekt, type Typ } from "@/lib/kreator";
import { GLEBIA } from "@/lib/manekin-glebia";

/** Zdjęcia: wymiary w pikselach i piksele na milimetr; os - x osi obrotu w mm. */
export const MANEKIN: Record<Typ, { zdjecie: string; w: number; h: number; skala: number; os: number }> = {
  naszyjnik: { zdjecie: "/kreator/manekin/szyja.webp", w: 1140, h: 1380, skala: 3.35, os: 184 },
  bransoletka: { zdjecie: "/kreator/manekin/dlon.webp", w: 1199, h: 1312, skala: 3.9, os: 98 },
};

/** Plecy są trochę płytsze niż przód. */
export const TYL = 0.9;

// ---------- bryła ----------

export type Siatka = { w: number; h: number; krok: number; dane: Float32Array };

function odczytaj({ w, h, krok, dane }: { w: number; h: number; krok: number; dane: string }): Siatka {
  const bajty = Uint8Array.from(atob(dane), (c) => c.charCodeAt(0));
  const widok = new DataView(bajty.buffer);
  return { w, h, krok, dane: Float32Array.from({ length: w * h }, (_, i) => widok.getInt16(i * 2, true)) };
}
const siatki = new Map<Typ, Siatka>();
export function siatka(typ: Typ): Siatka {
  let s = siatki.get(typ);
  if (!s) siatki.set(typ, (s = odczytaj(GLEBIA[typ])));
  return s;
}

/** Kwadrat głębokości w punkcie (mm²); poza sylwetką ujemny. */
function kwadrat(typ: Typ, x: number, y: number): number {
  const { w, h, krok, dane } = siatka(typ);
  const fx = Math.min(w - 1.001, Math.max(0, x / krok));
  const fy = Math.min(h - 1.001, Math.max(0, y / krok));
  const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
  const [tx, ty] = [fx - x0, fy - y0];
  const i = y0 * w + x0;
  return (dane[i] * (1 - tx) + dane[i + 1] * tx) * (1 - ty) + (dane[i + w] * (1 - tx) + dane[i + w + 1] * tx) * ty;
}

/** Jak daleko przed obrysem jest powierzchnia ciała (mm); poza sylwetką 0. */
export const glebokosc = (typ: Typ, x: number, y: number) => Math.sqrt(Math.max(0, kwadrat(typ, x, y)));

/** Kierunek, w którym zwrócona jest skóra w punkcie (wektor jednostkowy); z tyłu odbity. */
export function normalna(typ: Typ, x: number, y: number, z: number) {
  const e = 4;
  const gx = (kwadrat(typ, x + e, y) - kwadrat(typ, x - e, y)) / (2 * e);
  const gy = (kwadrat(typ, x, y + e) - kwadrat(typ, x, y - e)) / (2 * e);
  const nz = 2 * z;
  const d = Math.hypot(gx, gy, nz) || 1;
  return { x: -gx / d, y: -gy / d, z: nz / d, d };
}

/** Wypycha punkt z ciała najkrótszą drogą, tak żeby był co najmniej `odstep` mm nad skórą. */
function naSkorze(typ: Typ, [x, y, z]: Punkt, odstep: number): Punkt {
  for (let i = 0; i < 8; i++) {
    const n = normalna(typ, x, y, z);
    const pod = z - n.z * odstep;
    const k = pod < 0 ? pod / TYL : pod;
    const wGlab = kwadrat(typ, x - n.x * odstep, y - n.y * odstep) - k * k;
    if (wGlab <= 0) break;
    const ile = Math.min(6, wGlab / n.d + 0.05);
    [x, y, z] = [x + n.x * ile, y + n.y * ile, z + n.z * ile];
  }
  return [x, y, z];
}

/** Czy ciało zasłania punkt widzowi, który patrzy pod kątem `kat` (radiany; dodatni = z lewej). */
export function zaslania(typ: Typ, { x, y, z }: { x: number; y: number; z: number }, kat: number): boolean {
  const [s, c] = [Math.sin(kat), Math.cos(kat)];
  for (let t = 1.5; t < 170; t += 3) {
    const pz = z + t * c;
    if (pz > 90) return false;
    const k = pz < 0 ? pz / TYL : pz;
    if (k * k < kwadrat(typ, x - t * s, y)) return true;
  }
  return false;
}

// ---------- pętla ----------

/** Miejsce na nici i jej kierunek w przestrzeni (dx, dy, dz: wektor jednostkowy). */
export type NaCiele = { x: number; y: number; z: number; dx: number; dy: number; dz: number };
type Punkt = [x: number, y: number, z: number];

/** Wartości między wierszami tabeli; za ostatnim wierszem zostaje ostatni. */
function zTabeli(tabela: number[][], t: number): number[] {
  const i = tabela.findIndex(([od]) => od > t);
  if (i <= 0) return tabela[i < 0 ? tabela.length - 1 : 0].slice(1);
  const [a, b] = [tabela[i - 1], tabela[i]];
  const f = (t - a[0]) / (b[0] - a[0]);
  return a.slice(1).map((v, j) => v + (b[j + 1] - v) * f);
}

const PROBEK = 480;
const R = KAMIEN_MM / 2;
/** f: 0 = zapięcie z tyłu, 0.25 = lewa krawędź, 0.5 = środek z przodu, 0.75 = prawa krawędź. */
type Petla = (f: number) => Punkt;

/**
 * Szyja (w pikselach zdjęcia): gdzie nić przechodzi za krawędź (lewa x, y, prawa x, y) i o ile przód wisi niżej.
 * t 0 = w połowie szyi, 1 = na obojczykach; dalej naszyjnik opada już głównie w dół.
 */
const SZYJA = [
  [0, 447, 540, 796, 534, 62],
  [0.3, 443, 586, 815, 584, 96],
  [0.65, 424, 628, 838, 627, 158],
  [1, 396, 658, 868, 657, 232],
  [2.5, 378, 668, 886, 667, 532],
  [4, 372, 671, 892, 670, 832],
];
function naszyjnik(t: number): Petla {
  const { skala } = MANEKIN.naszyjnik;
  const [xl, yl, xr, yr, opad] = zTabeli(SZYJA, t).map((v) => v / skala);
  const dlugi = Math.min(1, Math.max(0, t - 1) / 2.5);
  // dołek między obojczykami jest na zdjęciu trochę na lewo od osi szyi
  const wBok = (-22 * Math.min(1, t)) / skala;
  const karku = (25 + 45 * Math.min(1, t)) / skala;
  return (f) => {
    const a = (f - 0.25) * 2 * Math.PI; // 0..π = przód
    const bok = (1 - Math.cos(a)) / 2;
    const s = Math.sin(a);
    const x = xl + (xr - xl) * bok;
    const y = yl + (yr - yl) * bok;
    // na boki odsuwam o promień koralika, żeby leżał na skórze, a nie w niej
    const naBok = -Math.cos(a) * R * 0.8;
    if (s >= 0) {
      const [px, py] = [x + wBok * s * s, y + opad * s ** (1 + 0.5 * dlugi)];
      return [px + naBok, py, glebokosc("naszyjnik", px, py) + R * s];
    }
    const py = y + karku * s;
    return [x + naBok, py, -(glebokosc("naszyjnik", x, py) * TYL - R * s)];
  };
}

/** Nadgarstek: wysokość na zdjęciu oraz krawędzie ręki; luźniejsza bransoletka zsuwa się niżej, gdzie ręka jest szersza. */
const REKA = [
  [0, 858, 295, 503],
  [0.4, 920, 272, 496],
  [0.8, 980, 250, 492],
  [1.2, 1040, 228, 492],
];
/** Ręka jest pochylona, więc bransoletka też. */
const POCHYLENIE_REKI = (14 * Math.PI) / 180;
function bransoletka(t: number): Petla {
  const { skala } = MANEKIN.bransoletka;
  const [yc, xl, xr] = zTabeli(REKA, t);
  const [c, s] = [Math.cos(POCHYLENIE_REKI), Math.sin(POCHYLENIE_REKI)];
  const luz = KAMIEN_MM * 0.42 + t * 4;
  const pol = ((xr - xl) / 2 / skala) * c;
  const [szer, glab] = [pol + luz, pol * 0.8 + luz];
  const przechyl = Math.tan(((15 + Math.min(1.5, t) * 7) * Math.PI) / 180);
  const [x0, y0] = [(xl + xr) / 2 / skala, yc / skala];
  return (f) => {
    const a = (f - 0.25) * 2 * Math.PI;
    const wPoprzek = -szer * Math.cos(a);
    const z = glab * Math.sin(a);
    const wDol = z * przechyl;
    const [x, y] = [x0 + wPoprzek * c - wDol * s, y0 + wPoprzek * s + wDol * c];
    // nigdy w skórze
    const d = glebokosc("bransoletka", x, y) + R * 0.9;
    return [x, y, d > R ? (z >= 0 ? Math.max(z, d) : Math.min(z, -d * TYL)) : z];
  };
}

/**
 * Punkty pętli i droga wzdłuż niej w mm. Nić jest napięta, więc nie wchodzi w każde zagłębienie i nie załamuje się
 * na krawędzi karku - dlatego wygładzam ją kilka razy, za każdym razem wypychając z ciała.
 */
function zmierz(typ: Typ, petla: Petla) {
  let surowe = Array.from({ length: PROBEK }, (_, i) => petla(i / PROBEK));
  const OKNO = 13;
  for (let n = 0; n < 4; n++) {
    const suma: Punkt = [0, 0, 0];
    for (let j = -OKNO; j <= OKNO; j++) surowe[(j + PROBEK) % PROBEK].forEach((v, k) => (suma[k] += v));
    const gladkie = surowe.map((_, i): Punkt => {
      const [x, y, z] = suma.map((v) => v / (2 * OKNO + 1));
      const [odchodzi, dochodzi] = [surowe[(i - OKNO + PROBEK) % PROBEK], surowe[(i + OKNO + 1) % PROBEK]];
      for (let k = 0; k < 3; k++) suma[k] += dochodzi[k] - odchodzi[k];
      return naSkorze(typ, [x, y, z], R * 0.75);
    });
    surowe = gladkie;
  }
  const punkty = [...surowe, surowe[0]];
  const droga = [0];
  for (let i = 1; i <= PROBEK; i++) {
    const [a, b] = [punkty[i - 1], punkty[i]];
    droga.push(droga[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]));
  }
  return { punkty, droga };
}

/** zapiecie: ogniwa między końcami nici z tyłu; toggle: zapięcie z przodu i końce nici po jego bokach. */
export type UlozenieNaCiele = {
  zapiecie: NaCiele[];
  toggle: { srodek: NaCiele; lewy: NaCiele; prawy: NaCiele } | null;
  miejsca: NaCiele[];
  nic: NaCiele[];
  zawieszki: (NaCiele & { slug: string })[];
};

/** Kształt pętli zależy tylko od rodzaju i długości, więc przy zmianie kamieni nie liczę go od nowa. */
let ostatnia: { klucz: string; petla: ReturnType<typeof zmierz> } | null = null;

function petlaODlugosci(typ: Typ, L: number) {
  const klucz = `${typ}${L}`;
  if (ostatnia?.klucz === klucz) return ostatnia.petla;
  const petla = typ === "naszyjnik" ? naszyjnik : bransoletka;
  let [a, b] = [0, 4];
  for (let i = 0; i < 18; i++) {
    const m = (a + b) / 2;
    if (zmierz(typ, petla(m)).droga[PROBEK] < L) a = m;
    else b = m;
  }
  ostatnia = { klucz, petla: zmierz(typ, petla(a)) };
  return ostatnia.petla;
}

export function naManekinie(projekt: Projekt, koraliki: Koralik[]): UlozenieNaCiele {
  const L = projekt.dlugosc * 10;
  const { punkty, droga } = petlaODlugosci(projekt.typ, L);
  // Za krótka na manekina leży tak samo, tylko nie schodzi się z tyłu - dlatego odmierzam od środka z przodu.
  const srodek = droga[PROBEK / 2];
  const naDrodze = (s: number): NaCiele => {
    const cel = Math.min(droga[PROBEK], Math.max(0, srodek + s - L / 2));
    let [i, j] = [0, PROBEK];
    while (j - i > 1) {
      const m = (i + j) >> 1;
      if (droga[m] <= cel) i = m;
      else j = m;
    }
    const d = droga[j] - droga[i] || 1;
    const f = (cel - droga[i]) / d;
    const [p, q] = [punkty[i], punkty[j]];
    const [dx, dy, dz] = [q[0] - p[0], q[1] - p[1], q[2] - p[2]];
    return { x: p[0] + dx * f, y: p[1] + dy * f, z: p[2] + dz * f, dx: dx / d, dy: dy / d, dz: dz / d };
  };
  const { srodki, zawieszki } = rozmiesc(projekt, koraliki);
  const zPrzodu = projekt.ulozenie === "przod";
  return {
    zapiecie: zPrzodu ? [] : [0.6, 3, 5.4, 7.8].flatMap((s) => [s, L - s]).map(naDrodze),
    toggle: zPrzodu
      ? { srodek: naDrodze(L / 2), lewy: naDrodze((L - ZAPIECIE_Z_PRZODU) / 2), prawy: naDrodze((L + ZAPIECIE_Z_PRZODU) / 2) }
      : null,
    miejsca: srodki.map(naDrodze),
    nic: Array.from({ length: 241 }, (_, i) => naDrodze((L * i) / 240)),
    zawieszki: zawieszki.map(({ slug, s, nizej = 0 }) => {
      const m = naDrodze(s);
      const y = m.y + nizej;
      return { slug, ...m, y, z: nizej ? Math.max(m.z, glebokosc(projekt.typ, m.x, y) + R) : m.z };
    }),
  };
}
