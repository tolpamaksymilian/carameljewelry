import OBRYSY from "@/config/kreator-3d.json";
import { KAMIENIE_KREATORA, KAMYCZEK_MM, KAMYCZKI, type Kamyczek } from "@/config/kreator-kamienie";
import { ksztalt, type Ksztalt, type Metal } from "@/lib/kreator";
import { ZAWIESZKA, ZWIS_MM } from "./koraliki";
import { STOPIEN, type Dane } from "./scena";
import { drutyToggla, drutyZapiecia, type Drut } from "./toggle";

/** Biżuteria jako bryły w milimetrach: x w prawo, y w głąb stołu, z w górę; środek naszyjnika jest w (0, 0, 0). */

export type V3 = [number, number, number];
export const plus = (a: V3, b: V3, k = 1): V3 => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
export const krzyzowo = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const jednostka = (a: V3): V3 => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};

/** Kolor z zapisu #rrggbb w liniowym świetle. */
export const liniowo = (hex: string): V3 => {
  const n = parseInt(hex.slice(1), 16);
  return [n >> 16, (n >> 8) & 255, n & 255].map((v) => (v / 255) ** 2.2) as V3;
};

/** szorstkość, przejrzystość, wypukłości, rodzaj (1 metal, 2 perła, 3 tygrysie oko), rozjaśnienie zdjęcia, ścianki szlifu */
type Material = [number, number, number, number, number, number?];
const KAMIENNY: Material = [0.1, 0, 0.25, 0, 1.35];
const MATERIALY: Record<string, Material> = {
  "tygrysie-oko": [0.07, 0.1, 0.1, 3, 1.7],
  ametyst: [0.05, 0.6, 0.12, 0, 1.7],
  apatyt: [0.08, 0.2, 0.15, 0, 1.1],
  cytryn: [0.05, 0.7, 0.1, 0, 1.4],
  "cytryn-fasetowany": [0.04, 0.6, 0, 0, 1.6, 9],
  granat: [0.04, 0.32, 0.12, 0, 2.6],
  "jadeit-opal-pink": [0.08, 0.35, 0, 0, 1.5],
  "jaspis-opal-pink": [0.1, 0.15, 0.1, 0, 1.6],
  "jaspis-czerwony": [0.12, 0, 0.2, 0, 1.9],
  "jaspis-czerwony-kulka": [0.1, 0, 0.1, 0, 1.9],
  "jaspis-cesarski-kolorowy": [0.1, 0, 0.12, 0, 1.6],
  "jaspis-krajobrazowy": [0.16, 0, 0.3, 0, 1.6],
  "lapis-lazuli": [0.08, 0.04, 0.2, 0, 1.75],
  "lawa-wulkaniczna": [0.66, 0, 4.2, 0, 1.75],
  "lawa-wulkaniczna-mala": [0.66, 0, 3.6, 0, 1.75],
  "onyks-rurka": [0.04, 0, 0, 0, 0.8],
  perla: [0.12, 0, 0, 2, 1.45],
  "perly-ryz-male": [0.12, 0, 0, 2, 1.55],
  "perly-ryz-niedoskonale": [0.14, 0, 0, 2, 1.5],
  "rodolit-tuba": [0.1, 0.25, 0.1, 0, 1.7],
  "hematyt-serce-zloty": [0.16, 0, 0, 1, 1.3],
  "hematyt-serce-grafitowy": [0.14, 0, 0, 1, 1.2],
  turmalin: [0.06, 0.5, 0.12, 0, 1.8],
  "turmalin-arbuzowy": [0.08, 0.3, 0.05, 0, 1.3],
};
const DROBNE: Record<Kamyczek["rodzaj"], Material> = {
  metal: [0.1, 0, 0, 1, 1.15],
  perla: [0.14, 0, 0, 2, 0.95],
  szklo: [0.06, 0.25, 0, 0, 1.25],
  krysztal: [0.04, 0.6, 0, 0, 1.45, 11],
};
const DRUTY: Record<Metal | "czern", V3> = { zloto: [0.86, 0.55, 0.2], srebro: [0.8, 0.81, 0.83], czern: [0.16, 0.16, 0.18] };
export const METAL_ZAWIESZEK: Record<"zloto" | "srebro" | "czern", V3> = { zloto: [0.92, 0.62, 0.22], srebro: [0.82, 0.83, 0.86], czern: [0.3, 0.3, 0.34] };

const KAMIEN = Object.fromEntries(KAMIENIE_KREATORA.map((k) => [k.slug, k]));
const DROBNY = Object.fromEntries(KAMYCZKI.map((k) => [k.slug, k]));
const OBRYS = OBRYSY as Record<string, { od: number; obrys: string[] }>;
/** wykładnik bryły toczonej: 2 to elipsoida, a im więcej, tym bliżej walca */
const TOCZONE: Partial<Record<string, number>> = { oponka: 2.7, ryz: 2.15, rurka: 16 };
const GRUBOSC: Partial<Record<string, number>> = { sieczka: 0.74, serce: 0.4 };

export const LICZB = 27;
export type Koral = { slug: string; nazwa: string; drobny: boolean; poz: V3; promien: number };
export type Zawieszka3D = {
  slug: string;
  poz: V3;
  /** kierunek, w którym leży na stole, i wysokość jej końca nad stołem */
  kierunek: V3;
  /** wierzchołki kółka łącznikowego w układzie zawieszki */
  kolko: Float32Array;
};
export type Uklad3D = {
  ksztalt: Ksztalt;
  koraliki: Koral[];
  /** duże kamienie dostają gęstszą siatkę */
  duze: Float32Array;
  male: Float32Array;
  /** numer koralika kolejnych wpisów w `duze` i `male` */
  numery: { duze: number[]; male: number[] };
  druty: Float32Array;
  zawieszki: Zawieszka3D[];
  promien: number;
  /** ile zawieszki zwisają poniżej nici */
  zwis: number;
  /** punkt na nici: 0 i 1 to jej końce */
  naNici: (t: number) => { poz: V3; kierunek: V3 };
};

const los = (i: number) => {
  const v = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** Rurka wzdłuż łamanej: wierzchołek to położenie, normalna, kolor i czy metal. */
function rurka(punkty: V3[], r: number, kolor: V3, metal: number, bokow = 10): number[] {
  const wynik: number[] = [];
  let bok: V3 = [0, 0, 1];
  const pierscienie = punkty.map((p, i) => {
    const t = jednostka(plus(punkty[Math.min(i + 1, punkty.length - 1)], punkty[Math.max(i - 1, 0)], -1));
    bok = jednostka(plus(bok, t, -(bok[0] * t[0] + bok[1] * t[1] + bok[2] * t[2])));
    if (Math.abs(t[2]) > 0.98) bok = jednostka(krzyzowo(t, [1, 0, 0]));
    const bok2 = krzyzowo(t, bok);
    return Array.from({ length: bokow + 1 }, (_, j) => {
      const a = (j / bokow) * 2 * Math.PI;
      const n = plus([bok[0] * Math.cos(a), bok[1] * Math.cos(a), bok[2] * Math.cos(a)], bok2, Math.sin(a));
      return [...plus(p, n, r), ...n, ...kolor, metal];
    });
  });
  for (let i = 1; i < pierscienie.length; i++)
    for (let j = 0; j < bokow; j++) {
      const [a, b, c, d] = [pierscienie[i - 1][j], pierscienie[i][j], pierscienie[i][j + 1], pierscienie[i - 1][j + 1]];
      wynik.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  return wynik;
}

export function uklad3D({ projekt, koraliki }: Dane): Uklad3D {
  const k = ksztalt(projekt, koraliki);
  const punkty = [
    ...k.miejsca.map(({ x, y }) => [x, y]),
    ...k.zawieszki.map(({ slug, x, y, dx, dy }) => [x + dx * (ZWIS_MM + ZAWIESZKA[slug].mm), y + dy * (ZWIS_MM + ZAWIESZKA[slug].mm)]),
  ];
  const ys = punkty.map(([, y]) => y);
  const srodek = (Math.min(...ys) + Math.max(...ys)) / 2;
  const promien = Math.max(...punkty.map(([x, y]) => Math.hypot(x, y - srodek))) + 4;

  const bryly = koraliki.map((b) => {
    if (b.drobny) return { hx: KAMYCZEK_MM.naNici / 2 + 0.04, hy: KAMYCZEK_MM.srednica / 2, hz: KAMYCZEK_MM.srednica / 2 };
    const { wersje, ksztalt: rodzaj } = KAMIEN[b.slug];
    const { mmX, mmY } = wersje[b.wersja];
    return { hx: mmX / 2, hy: mmY / 2, hz: rodzaj in GRUBOSC ? (GRUBOSC[rodzaj]! * Math.min(mmX, mmY)) / 2 : mmY / 2 };
  });
  // nić leży tak wysoko, jak każą kamienie w pobliżu, więc drobne kamyczki wiszą między nimi nad stołem
  const surowe = bryly.map((_, i) =>
    Math.max(...[-2, -1, 0, 1, 2].map((d) => (bryly[i + d] ? Math.max(bryly[i + d].hy, bryly[i + d].hz) * (1 - 0.12 * Math.abs(d)) : 0))),
  );
  const wysokosc = surowe.map((v, i) => Math.max(bryly[i].hz * 0.96, ([-2, -1, 0, 1, 2].reduce((s, d) => s + (surowe[i + d] ?? v), 0) / 5) * 0.96));

  const duze: number[] = [];
  const male: number[] = [];
  const numery = { duze: [] as number[], male: [] as number[] };
  const opis: Koral[] = koraliki.map((b, i) => {
    const { x, y, kat } = k.miejsca[i];
    const { hx, hy, hz } = bryly[i];
    const poz: V3 = [x, srodek - y, wysokosc[i]];
    const os: V3 = [Math.cos(kat * STOPIEN), -Math.sin(kat * STOPIEN), 0];
    const rodzaj = b.drobny ? "" : KAMIEN[b.slug].ksztalt;
    // każdy kamień przekręcił się na nici trochę inaczej
    const przekret = rodzaj === "serce" ? 0.15 * (los(i) - 0.5) : rodzaj === "rurka" || b.drobny ? los(i) * 6.28 : (los(i) - 0.5) * (rodzaj === "sieczka" ? 1.1 : 1.7);
    const wBok = krzyzowo(os, [0, 0, 1]);
    const gora: V3 = [wBok[0] * Math.sin(przekret), wBok[1] * Math.sin(przekret), Math.cos(przekret)];
    const m = b.drobny ? DROBNE[DROBNY[b.slug].rodzaj] : (MATERIALY[b.slug] ?? KAMIENNY);
    const warstwa = b.drobny ? -1 : OBRYS[b.slug].od + b.wersja;
    const wykladnik = b.drobny ? 2.5 : (TOCZONE[rodzaj] ?? 0);
    const kolor = b.drobny ? (liniowo(DROBNY[b.slug].kolor).map((v) => v * m[4]) as V3) : ([m[4], m[4], m[4]] as V3);
    const skos = b.drobny || rodzaj === "rurka" ? 0 : b.skos;
    (b.drobny ? male : duze).push(
      ...poz, ...os, ...gora, hx, hy, hz,
      ...(b.drobny ? [1, 1] : b.lustro), skos, 0,
      warstwa, wykladnik ? 1 : 0, wykladnik, m[5] ?? 0,
      m[0], m[1], m[2], m[3],
      ...kolor,
    );
    (b.drobny ? numery.male : numery.duze).push(i);
    return { slug: b.slug, nazwa: b.drobny ? `Drobne kamyczki: ${DROBNY[b.slug].nazwa.toLowerCase()}` : KAMIEN[b.slug].nazwa, drobny: b.drobny, poz, promien: Math.max(hx, hy) };
  });

  // wysokość nici w dowolnym miejscu, po drodze od koralika do koralika
  const nic: V3[] = k.nic.map(({ x, y }) => {
    const p: V3 = [x, srodek - y, 0];
    let [n1, n2, d1, d2] = [0, 0, 1e9, 1e9];
    opis.forEach(({ poz }, i) => {
      const d = Math.hypot(poz[0] - p[0], poz[1] - p[1]);
      if (d < d1) [n2, d2, n1, d1] = [n1, d1, i, d];
      else if (d < d2) [n2, d2] = [i, d];
    });
    p[2] = opis.length ? (opis[n1].poz[2] * d2 + opis[n2].poz[2] * d1) / (d1 + d2) : 2;
    return p;
  });
  const naNici = (t: number) => {
    const f = Math.min(1, Math.max(0, t)) * (nic.length - 1);
    const i = Math.min(nic.length - 2, Math.floor(f));
    const [a, b] = [nic[i], nic[i + 1]];
    return { poz: plus(a, plus(b, a, -1), f - i), kierunek: jednostka(plus(b, a, -1)) };
  };

  const druty: number[] = rurka(nic, 0.24, [0.4, 0.27, 0.16], 0, 6);
  const { lewy, prawy, zPrzodu } = k.zapiecie;
  const yz = (lewy.y + prawy.y) / 2;
  const kolor = DRUTY[projekt.metal];
  const czesci: Drut[] = zPrzodu
    ? drutyToggla([lewy.x, lewy.y - yz], [prawy.x, prawy.y - yz])
    : drutyZapiecia(lewy.x, prawy.x);
  const zMetalu = zPrzodu ? 1.3 : 2.1;
  czesci.forEach(({ punkty: pkt, mm }, i) => {
    // kolejne druty leżą na poprzednich; kółeczka łączące wchodzą trochę w siebie
    const z = zMetalu + (zPrzodu ? i * 0.28 : (i % 3) * 0.12);
    const gesto = pkt.length === 2 ? Array.from({ length: 9 }, (_, j) => [pkt[0][0] + ((pkt[1][0] - pkt[0][0]) * j) / 8, pkt[0][1] + ((pkt[1][1] - pkt[0][1]) * j) / 8]) : pkt;
    druty.push(...rurka(gesto.map(([a, b]) => [a, srodek - (yz + b), z]), mm / 2, kolor, 1, 14));
    // zaokrąglone końce poprzeczki
    if (pkt.length === 2 && mm > 1.5)
      for (const [a, b] of pkt) druty.push(...kulka([a, srodek - (yz + b), z], (mm / 2) * 1.12, kolor));
  });

  const zawieszki = k.zawieszki.map(({ slug, x, y, dx, dy }) => {
    const { mm, metal, grubosc, proporcje } = ZAWIESZKA[slug];
    const p: V3 = [x, srodek - y, 0];
    const najblizej = opis.reduce((a, b) => (Math.hypot(b.poz[0] - p[0], b.poz[1] - p[1]) < Math.hypot(a.poz[0] - p[0], a.poz[1] - p[1]) ? b : a), opis[0]);
    p[2] = Math.hypot(najblizej.poz[0] - p[0], najblizej.poz[1] - p[1]) > 8 ? 1.6 : najblizej.poz[2];
    const pol = Math.min((grubosc * mm * proporcje) / 2, 7);
    const dol = Math.max(-0.45, (pol + 0.3 - p[2]) / (ZWIS_MM + mm * 0.55));
    const owal = Array.from({ length: 33 }, (_, i): V3 => {
      const a = (i / 32) * 2 * Math.PI;
      return [0, 1.78 + 2.75 * Math.cos(a), 1.75 * Math.sin(a)];
    });
    return { slug, poz: p, kierunek: jednostka([dx, -dy, dol]), kolko: new Float32Array(rurka(owal, 0.36, DRUTY[metal], 1, 10)) };
  });

  return {
    ksztalt: k,
    koraliki: opis,
    duze: new Float32Array(duze),
    male: new Float32Array(male),
    numery,
    druty: new Float32Array(druty),
    zawieszki,
    promien,
    zwis: Math.max(0, ...k.zawieszki.map(({ slug }) => ZWIS_MM + ZAWIESZKA[slug].mm)),
    naNici,
  };
}

/** Mała kulka metalu: zakończenie poprzeczki. */
function kulka(s: V3, r: number, kolor: V3): number[] {
  const wynik: number[] = [];
  const [W, K] = [8, 12];
  const w = (i: number, j: number) => {
    const [f, t] = [(i / W) * Math.PI, (j / K) * 2 * Math.PI];
    const n: V3 = [Math.sin(f) * Math.cos(t), Math.sin(f) * Math.sin(t), Math.cos(f)];
    return [...plus(s, n, r), ...n, ...kolor, 1];
  };
  for (let i = 0; i < W; i++)
    for (let j = 0; j < K; j++) wynik.push(...w(i, j), ...w(i + 1, j), ...w(i + 1, j + 1), ...w(i, j), ...w(i + 1, j + 1), ...w(i, j + 1));
  return wynik;
}
