import { KAMYCZEK_MM, KAMYCZKI, type Kamyczek } from "@/config/kreator-kamienie";

/**
 * Drobne kamyczki rysowane z samego koloru: metalowe kuleczki, szkło, perełki i szlifowane kryształki.
 *
 * Każdy piksel to promień, który trafia w spłaszczony koralik i odbija jasne studio: duże okno z lewej góry,
 * wąskie z prawej i ciepłe światło od skóry. Światło stoi w miejscu, więc obrazek zależy od kierunku nici
 * (i od tego, jak bardzo koralik patrzy otworem na widza) - powstaje przy pierwszym użyciu i zostaje w pamięci.
 */

const N = 96;
/** Koralik wypełnia tyle kwadratu co kamienie na zdjęciach (koraliki.ts). */
const R = (N / 2) * 0.96;
/** Połowa długości koralika względem jego promienia. */
const A = KAMYCZEK_MM.naNici / KAMYCZEK_MM.srednica - 0.02;
const KIERUNKOW = 16;
const NACHYLENIA = [1, 0.8, 0.5, 0.15];

type V = [number, number, number];
const iloczyn = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const jednostkowy = (a: V): V => {
  const d = Math.hypot(...a) || 1;
  return [a[0] / d, a[1] / d, a[2] / d];
};
const gladko = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

const OKNO = jednostkowy([-0.46, -0.66, 0.6]);
const OKNO2 = jednostkowy([0.82, -0.12, 0.45]);

/** Ile światła przychodzi z kierunku d (y w dół) i jak bardzo jest ciepłe (odbite od skóry). */
function studio(d: V): [number, number] {
  const gora = 0.34 + 0.4 * gladko(-0.2, 0.9, -d[1]);
  const horyzont = 1 - 0.62 * Math.exp(-((d[1] - 0.12) ** 2) / 0.05);
  const dol = 0.42 * gladko(0.2, 0.9, d[1]);
  const okno = 1.9 * gladko(0.78, 0.9, iloczyn(d, OKNO));
  const okno2 = 0.75 * gladko(0.88, 0.95, iloczyn(d, OKNO2));
  return [gora * horyzont + dol + okno + okno2, dol / (gora + dol)];
}

function rgb(kolor: string): V {
  const n = parseInt(kolor.slice(1), 16);
  return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

/** Ustawienie ścianki szlifu: cztery rzędy po jedenaście, mijające się jak w prawdziwym kryształku. */
function scianka(wzdluz: number, p: V, os: V, bok: V, bok2: V): V {
  const ile = 11;
  const pas = (Math.abs(wzdluz) > A * 0.46 ? 2 : 1) * (wzdluz < 0 ? -1 : 1);
  const przesuniecie = pas === 1 || pas === -2 ? 0.75 : 0.25;
  const krok = (2 * Math.PI) / ile;
  const a = (Math.round(Math.atan2(iloczyn(p, bok2), iloczyn(p, bok)) / krok + przesuniecie) - przesuniecie) * krok;
  const tau = Math.sign(pas) * (Math.abs(pas) === 2 ? 0.95 : 0.34);
  const [c, s, ct, st] = [Math.cos(a), Math.sin(a), Math.cos(tau), Math.sin(tau)];
  return [0, 1, 2].map((i) => ct * (c * bok[i] + s * bok2[i]) + st * os[i]) as V;
}

function rysuj({ kolor, rodzaj, slug }: Kamyczek, kat: number, skrot: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = N;
  const g = c.getContext("2d");
  if (!g) return c;
  const obraz = g.createImageData(N, N);
  const barwa = rgb(kolor);
  const os: V = [Math.cos(kat) * skrot, Math.sin(kat) * skrot, Math.sqrt(1 - skrot * skrot)];
  const bok = jednostkowy([-os[1], os[0], 0]);
  const bok2: V = [os[1] * bok[2] - os[2] * bok[1], os[2] * bok[0] - os[0] * bok[2], os[0] * bok[1] - os[1] * bok[0]];
  const przejrzysty = slug === "przezroczyste";
  // kształt: baryłka |wzdłuż/A|^2.5 + promień² = 1
  const pole = (x: number, y: number, z: number) => {
    const u = x * os[0] + y * os[1] + z * os[2];
    const t = Math.abs(u) / A;
    return t * t * Math.sqrt(t) + x * x + y * y + z * z - u * u - 1;
  };
  for (let py = 0; py < N; py++)
    for (let px = 0; px < N; px++) {
      const [x, y] = [(px + 0.5 - N / 2) / R, (py + 0.5 - N / 2) / R];
      if (x * x + y * y > 1.06) continue;
      let [z, poprzednie, najmniej] = [1.02, 1.02, 9];
      let traf = false;
      for (let i = 0; i < 16; i++) {
        const v = pole(x, y, z);
        najmniej = Math.min(najmniej, v);
        if (v < 0) {
          traf = true;
          break;
        }
        poprzednie = z;
        z -= 0.13;
      }
      let krycie = 1;
      if (traf) {
        for (let i = 0; i < 6; i++) {
          const m = (z + poprzednie) / 2;
          if (pole(x, y, m) < 0) z = m;
          else poprzednie = m;
        }
      } else {
        krycie = 1 - najmniej * (R / 2.4);
        if (krycie <= 0) continue;
        z = 0;
      }
      const p: V = [x, y, z];
      const u = iloczyn(p, os);
      const du = (2.5 / A) * Math.sign(u) * (Math.abs(u) / A) ** 1.5 - 2 * u;
      const gladka = jednostkowy([2 * x + du * os[0], 2 * y + du * os[1], 2 * z + du * os[2]]);
      const n = rodzaj === "krysztal" ? jednostkowy(scianka(u, p, os, bok, bok2).map((v, i) => v * 0.8 + gladka[i] * 0.2) as V) : gladka;
      const nz = Math.max(0, n[2]);
      const odbicie: V = [2 * nz * n[0], 2 * nz * n[1], 2 * nz * n[2] - 1];
      const [swiatlo, cieple] = studio(odbicie);
      const brzeg = (1 - Math.max(0, gladka[2])) ** 4;
      const wprost = Math.max(0, iloczyn(n, OKNO));
      const oddolu = gladko(0, 1, gladka[1]);
      let wynik: V;
      if (rodzaj === "metal") {
        const s = 0.16 + swiatlo * 0.92;
        wynik = barwa.map((b, i) => b * s * (1 + cieple * [0.12, 0, -0.14][i]) + Math.max(0, s - 1.15) * 0.75 + brzeg * 0.12) as V;
      } else if (rodzaj === "perla") {
        const polysk = gladko(0.72, 1, iloczyn(odbicie, OKNO)) * 0.42;
        const s = 0.62 + 0.42 * wprost;
        wynik = barwa.map((b, i) => b * (s + oddolu * [0.2, 0.13, 0.07][i] + brzeg * [0.1, 0.02, 0.07][i]) + polysk) as V;
      } else if (rodzaj === "szklo") {
        const s = 0.4 + 0.66 * wprost;
        const odbite = swiatlo * (0.05 + 0.5 * brzeg) + Math.max(0, swiatlo - 1.1) * 0.62;
        wynik = barwa.map((b, i) => b * (s + oddolu * [0.3, 0.24, 0.2][i]) + odbite) as V;
      } else {
        // światło przechodzi przez kryształek i zbiera się po stronie przeciwnej do okna; każda ścianka łapie je inaczej
        const wskros: V = jednostkowy([-n[0] * 0.9 + x * 0.5, -n[1] * 0.9 + y * 0.5, 0.45]);
        const [przez] = studio(wskros);
        const odbite = swiatlo * (0.1 + 0.4 * brzeg) + Math.max(0, swiatlo - 1) * 0.55;
        const s = 0.22 + 0.5 * przez + 0.34 * wprost;
        wynik = barwa.map((b) => b * s + odbite) as V;
        if (przejrzysty) krycie *= Math.min(0.96, 0.4 + 0.5 * brzeg + odbite * 0.55 + Math.max(0, 0.75 - s) * 0.5);
      }
      // otwór na nić i ciemniejszy styk z sąsiednim koralikiem
      const odOsi = Math.sqrt(Math.max(0, x * x + y * y + z * z - u * u));
      const styk = 1 - 0.34 * gladko(0.8, 1, Math.abs(u) / A);
      const otwor = u > 0 && u > A * 0.8 ? 1 - 0.7 * (1 - gladko(0.2, 0.32, odOsi)) : 1;
      const i = (py * N + px) * 4;
      for (let k = 0; k < 3; k++) obraz.data[i + k] = Math.round(255 * Math.min(1, Math.max(0, wynik[k] * styk * otwor)));
      obraz.data[i + 3] = Math.round(255 * Math.min(1, krycie));
    }
  g.putImageData(obraz, 0, 0);
  return c;
}

const DANE = Object.fromEntries(KAMYCZKI.map((k) => [k.slug, k]));
const gotowe = new Map<string, HTMLCanvasElement>();

/** osia - kierunek nici na ekranie, skrot - jak bardzo nić jest w płaszczyźnie ekranu (0-1). */
export function kamyczek(slug: string, osia: number, skrot: number): HTMLCanvasElement {
  // koralik jest symetryczny, więc wystarczy pół obrotu
  const k = ((Math.round((osia / Math.PI) * KIERUNKOW) % KIERUNKOW) + KIERUNKOW) % KIERUNKOW;
  const j = NACHYLENIA.reduce((a, v, i) => (Math.abs(v - skrot) < Math.abs(NACHYLENIA[a] - skrot) ? i : a), 0);
  const klucz = `${slug},${k},${j}`;
  let c = gotowe.get(klucz);
  if (!c) gotowe.set(klucz, (c = rysuj(DANE[slug], (k / KIERUNKOW) * Math.PI, NACHYLENIA[j])));
  return c;
}
