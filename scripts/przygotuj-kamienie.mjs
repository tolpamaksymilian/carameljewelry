/**
 * Zdjęcia koralików do kreatora (/kreator).
 *
 *   node scripts/przygotuj-kamienie.mjs ["folder ze zdjęciami"] [--arkusz=plik.png]
 *
 * Bierze wszystkie pliki PNG/WebP z folderu źródłowego (tylko czyta, oryginałów nie zmienia) i dla każdego:
 *   1. odcina przezroczyste marginesy i słaby cień „wypieczony” pod kamieniem (próg alfa),
 *   2. zamalowuje widoczny otwór fakturą tego samego kamienia (jeśli jest opisany w KAMIENIE niżej),
 *   3. obraca tak, żeby oś otworu (kierunek nici) była pozioma,
 *   4. ustawia jednakową średnicę (96% kwadratu) i zapisuje public/kreator/kamienie/<slug>.webp (256 × 256).
 * Na końcu rysuje kryształ górski (krysztal.webp) - wypełnienie brakujących procentów.
 *
 * Nowy kamień: wrzuć zdjęcie (przezroczyste tło) do folderu, dopisz go w KAMIENIE, uruchom skrypt
 * i dodaj wpis w config/kreator-kamienie.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ZRODLO_DOMYSLNE = "E:/MOJE PRACE/GRAFIKA/Firmy/O; Basia Jakim/10_WWW/Kamienie-Kreator";
const argumenty = process.argv.slice(2);
const ZRODLO = argumenty.find((a) => !a.startsWith("--")) ?? ZRODLO_DOMYSLNE;
const ARKUSZ = argumenty.find((a) => a.startsWith("--arkusz="))?.slice("--arkusz=".length);
const CEL = path.join(ROOT, "public", "kreator", "kamienie");

const BOK = 256;
const SREDNICA = Math.round(BOK * 0.96);
const JAKOSC = 85;

/** Nazwy plików źródłowych → slug (literówki i pliki z losową nazwą z generatora; oryginałów nie zmieniam). */
const ALIASY = {
  "japis-dalmatynski": "jaspis-dalmatynski",
  "13f69294-f491-4493-9492-636480853b6e": "agat-indyjski",
  "3fe000c7-e047-4304-ab7d-e6bb44224cb6": "jaspis-czerwony",
  "64b3a654-8a8a-461e-9878-b4ac60e17f20": "tygrysie-oko",
  "770cc2ab-2231-46ba-a963-33abf2e8dbdf": "opal-rozowy",
  "80ceb822-ce2d-47f9-8b53-a87c5f378133": "jaspis-krajobrazowy",
  "a6c2aa82-4036-45b8-9da8-512262ca3cb7": "lapis-lazuli",
  "ac33fac7-3255-443b-85a0-a293ccc128d5": "ametyst",
  "be915039-b56b-4840-8493-d0c19be76dcd": "jaspis-cesarski",
  "de6de711-53e2-4d30-bc16-e53e744426ea": "serpentynit-antygoryt",
  "e5df3ce5-b05b-4d73-91e8-1d053a484d93": "turmalin-rozowy",
  "be66d2b4-3e6a-4775-9044-56ce373eacc7": "apatyt",
};

/**
 * Ustawienia kamieni (współrzędne w pikselach oryginału):
 *   obrot - o ile stopni obrócić zdjęcie w prawo, żeby otwór leżał w poziomie (90, gdy otwór jest u góry),
 *   otwor - elipsa wokół widocznego otworu do zamalowania: środek x, y i promienie rx, ry,
 *   skad  - o ile stopni dalej (wokół środka koralika) wziąć fakturę do zamalowania,
 *   kostka - koralik nie jest kulą: zachowuję proporcje zdjęcia (pełny wymiar wzdłuż nici).
 */
const KAMIENIE = {
  cytryn: { obrot: 0 },
  granat: { obrot: 90, otwor: { x: 631, y: 271, rx: 98, ry: 60 }, skad: -42 },
  "jaspis-dalmatynski": { obrot: 90, otwor: { x: 625, y: 200, rx: 82, ry: 54 }, skad: -28 },
  "lawa-wulkaniczna": { obrot: 90, otwor: { x: 627, y: 240, rx: 104, ry: 62 }, skad: 34 },
  malachit: { obrot: 90, otwor: { x: 627, y: 206, rx: 94, ry: 60 }, skad: 24 },
  perla: { obrot: 90, otwor: { x: 620, y: 306, rx: 78, ry: 54 }, skad: 36 },
  "agat-indyjski": { obrot: 90, otwor: { x: 628, y: 200, rx: 112, ry: 86 }, skad: 95 },
  "jaspis-czerwony": { obrot: 90, otwor: { x: 629, y: 181, rx: 102, ry: 84 }, skad: 80 },
  "tygrysie-oko": { obrot: 90, otwor: { x: 625, y: 164, rx: 116, ry: 80 }, skad: 180 },
  "opal-rozowy": { obrot: 90, otwor: { x: 629, y: 271, rx: 108, ry: 74 }, skad: 90, kostka: true },
  "jaspis-krajobrazowy": { obrot: 90, otwor: { x: 631, y: 178, rx: 104, ry: 92 }, skad: 180 },
  "lapis-lazuli": { obrot: 90, otwor: { x: 627, y: 174, rx: 116, ry: 90 }, skad: -90 },
  ametyst: { obrot: 90, otwor: { x: 627, y: 193, rx: 102, ry: 72 }, skad: 180 },
  "jaspis-cesarski": { obrot: 90, otwor: { x: 628, y: 178, rx: 116, ry: 90 }, skad: 90 },
  "serpentynit-antygoryt": { obrot: 90, otwor: { x: 633, y: 171, rx: 116, ry: 84 }, skad: 180 },
  apatyt: { obrot: 0, otwor: { x: 1108, y: 599, rx: 56, ry: 112 }, skad: 180 },
  "turmalin-rozowy": { obrot: 90, otwor: { x: 625, y: 238, rx: 120, ry: 94 }, skad: 180 },
};

const PL = { ą: "a", ć: "c", ę: "e", ł: "l", ń: "n", ó: "o", ś: "s", ź: "z", ż: "z" };
const slugZNazwy = (plik) => {
  const s = path
    .parse(plik)
    .name.normalize("NFC")
    .toLowerCase()
    .replace(/[ąćęłńóśźż]/g, (z) => PL[z])
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return ALIASY[s] ?? s;
};

/** Przezroczyste marginesy i słaby cień → 0, brzeg kamienia zostaje gładki. Zwraca też ramkę samego koralika. */
function oczysc(px, W, H) {
  let [x0, x1, y0, y1] = [W, -1, H, -1];
  for (let i = 0; i < W * H; i++) {
    const a = px[i * 4 + 3];
    px[i * 4 + 3] = Math.max(0, Math.min(255, Math.round(((a - 64) / 136) * 255)));
    if (a <= 128) continue;
    const x = i % W;
    const y = (i - x) / W;
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }
  if (x1 < 0) throw new Error("zdjęcie jest całe przezroczyste");
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Otwór na wylot: przezroczyste piksele wewnątrz elipsy, do których nie da się dojść od zewnątrz, robię pełne. */
function zakryj(px, W, H, { x: ox, y: oy, rx, ry }) {
  const zewn = new Uint8Array(W * H);
  const stos = [0];
  zewn[0] = 1;
  while (stos.length) {
    const i = stos.pop();
    const x = i % W;
    for (const j of [x > 0 ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W])
      if (j >= 0 && j < W * H && !zewn[j] && px[j * 4 + 3] < 255) {
        zewn[j] = 1;
        stos.push(j);
      }
  }
  for (let y = Math.floor(oy - ry); y <= oy + ry; y++)
    for (let x = Math.floor(ox - rx); x <= ox + rx; x++)
      if (!zewn[y * W + x] && ((x - ox) / rx) ** 2 + ((y - oy) / ry) ** 2 <= 1) px[(y * W + x) * 4 + 3] = 255;
}

/**
 * Zamalowanie otworu: faktura z miejsca obok (ten sam promień, obrócona o `skad` stopni) wklejona bezszwowo
 * (równanie Poissona) - zostają szczegóły kamienia, a jasność i kolor dopasowują się do otoczenia.
 */
function zamaluj(px, W, H, ramka, { x: ox, y: oy, rx, ry }, skad) {
  const cx = ramka.x + ramka.w / 2;
  const cy = ramka.y + ramka.h / 2;
  const [pw, ph] = [ramka.w / 2, ramka.h / 2];
  const [sin, cos] = [Math.sin((skad * Math.PI) / 180), Math.cos((skad * Math.PI) / 180)];
  zakryj(px, W, H, { x: ox, y: oy, rx, ry });
  const oryg = Float32Array.from(px);
  const jest = (x, y) => x >= 0 && y >= 0 && x < W && y < H && oryg[(y * W + x) * 4 + 3] > 10;

  const zrodlo = (x, y, k) => {
    const nx = ((x - cx) / pw) * 0.985;
    const ny = ((y - cy) / ph) * 0.985;
    const sx = cx + (nx * cos - ny * sin) * pw;
    const sy = cy + (nx * sin + ny * cos) * ph;
    const [ix, iy] = [Math.floor(sx), Math.floor(sy)];
    const [fx, fy] = [sx - ix, sy - iy];
    const v = (a, b) => oryg[((iy + b) * W + ix + a) * 4 + k];
    return (v(0, 0) * (1 - fx) + v(1, 0) * fx) * (1 - fy) + (v(0, 1) * (1 - fx) + v(1, 1) * fx) * fy;
  };

  const punkty = [];
  const nr = new Map();
  for (let y = Math.floor(oy - ry); y <= oy + ry; y++)
    for (let x = Math.floor(ox - rx); x <= ox + rx; x++)
      if (((x - ox) / rx) ** 2 + ((y - oy) / ry) ** 2 <= 1 && jest(x, y)) {
        nr.set(y * W + x, punkty.length);
        punkty.push([x, y]);
      }

  for (let k = 0; k < 3; k++) {
    const g = new Float64Array(punkty.map(([x, y]) => zrodlo(x, y, k)));
    const f = Float64Array.from(g);
    const sasiedzi = punkty.map(([x, y], i) =>
      [[1, 0], [-1, 0], [0, 1], [0, -1]].flatMap(([dx, dy]) => {
        const [a, b] = [x + dx, y + dy];
        if (!jest(a, b)) return []; // poza koralikiem - bez warunku
        const j = nr.get(b * W + a);
        const roznica = g[i] - (j === undefined ? zrodlo(a, b, k) : g[j]);
        return [{ j, stale: roznica + (j === undefined ? oryg[(b * W + a) * 4 + k] : 0) }];
      }),
    );
    for (let krok = 0; krok < 900; krok++)
      for (let i = 0; i < f.length; i++) {
        const s = sasiedzi[i];
        if (!s.length) continue;
        let suma = 0;
        for (const { j, stale } of s) suma += stale + (j === undefined ? 0 : f[j]);
        f[i] += 1.92 * (suma / s.length - f[i]);
      }
    punkty.forEach(([x, y], i) => (px[(y * W + x) * 4 + k] = Math.max(0, Math.min(255, Math.round(f[i])))));
  }
}

async function koralik(plik, slug) {
  const ust = KAMIENIE[slug] ?? { obrot: 0 };
  if (!KAMIENIE[slug]) console.warn(`  ! ${slug}: brak wpisu w KAMIENIE - zostawiam bez obrotu i retuszu.`);
  const { data, info } = await sharp(plik).ensureAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  const ramka = oczysc(data, info.width, info.height);
  if (ust.otwor) zamaluj(data, info.width, info.height, ramka, ust.otwor, ust.skad);
  // najpierw wycięcie i obrót, potem rozmiar (osobne kroki - sharp sam ustala kolejność w jednym łańcuchu)
  const wyciety = await sharp(data, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: ramka.x, top: ramka.y, width: ramka.w, height: ramka.h })
    .png()
    .toBuffer();
  const obrocony = await sharp(wyciety).rotate(ust.obrot).png().toBuffer();
  return naKwadracie(await sharp(obrocony).resize(SREDNICA, SREDNICA, { fit: ust.kostka ? "inside" : "fill", kernel: "lanczos3" }).png().toBuffer());
}

const naKwadracie = (obraz) =>
  sharp({ create: { width: BOK, height: BOK, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite([{ input: obraz, gravity: "centre" }])
    .png()
    .toBuffer();

/** Kryształ górski: przezroczysta, szklista kulka z nicią w środku. Światło z prawej - jak w obróconych kamieniach. */
function krysztal() {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="-104.17 -104.17 208.34 208.34">
  <defs>
    <radialGradient id="szklo" cx="0" cy="0" r="100" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff" stop-opacity=".2"/><stop offset=".55" stop-color="#f4f8fa" stop-opacity=".24"/>
      <stop offset=".8" stop-color="#cfdbe1" stop-opacity=".42"/><stop offset=".93" stop-color="#8fa5b0" stop-opacity=".62"/>
      <stop offset="1" stop-color="#6b828e" stop-opacity=".85"/>
    </radialGradient>
    <radialGradient id="jasny" cx="-52" cy="8" r="62" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#fff" stop-opacity=".85"/><stop offset="1" stop-color="#fff" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="nic" x1="-96" x2="96" y1="0" y2="0" gradientUnits="userSpaceOnUse">
      <stop offset="0" stop-color="#8a6a4a" stop-opacity=".75"/><stop offset=".5" stop-color="#a98a68" stop-opacity=".42"/>
      <stop offset="1" stop-color="#8a6a4a" stop-opacity=".75"/>
    </linearGradient>
    <filter id="b1" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="1.6"/></filter>
    <filter id="b4" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="4"/></filter>
    <clipPath id="kolo"><circle r="100"/></clipPath>
  </defs>
  <g clip-path="url(#kolo)">
    <circle r="100" fill="url(#szklo)"/>
    <path d="M-98-7Q0-11 98-7V7Q0 11-98 7Z" fill="#8fa0a8" opacity=".2"/>
    <path d="M-98-7Q0-11 98-7M-98 7Q0 11 98 7" fill="none" stroke="#fff" stroke-width="1.6" opacity=".6"/>
    <rect x="-100" y="-2.6" width="200" height="5.2" fill="url(#nic)"/>
    <path d="M-72-38Q-92 0-72 40Q-48 26-50 2Q-48-22-72-38Z" fill="url(#jasny)" filter="url(#b4)"/>
    <path d="M-30 60Q6 34 22 66Q2 58-30 60ZM-12-70Q14-58 8-34Q0-52-12-70Z" fill="#fff" opacity=".35" filter="url(#b1)"/>
    <circle r="96.5" fill="none" stroke="#fff" stroke-width="3" opacity=".35" filter="url(#b1)"/>
    <path d="M44-52Q78-34 76 6Q62-8 50-18Q42-32 44-52Z" fill="#fff" opacity=".92" filter="url(#b1)"/>
    <ellipse cx="66" cy="38" rx="7" ry="11" transform="rotate(28 66 38)" fill="#fff" opacity=".7" filter="url(#b1)"/>
  </g>
</svg>`;
  return sharp(Buffer.from(svg)).resize(BOK, BOK).png().toBuffer();
}

const zapisz = (png, slug) => sharp(png).webp({ quality: JAKOSC, alphaQuality: 95, effort: 6 }).toFile(path.join(CEL, `${slug}.webp`));

fs.mkdirSync(CEL, { recursive: true });
const pliki = fs.readdirSync(ZRODLO).filter((f) => /\.(png|webp)$/i.test(f));
if (!pliki.length) throw new Error(`brak zdjęć w ${ZRODLO}`);

const gotowe = [];
for (const f of pliki.sort()) {
  const slug = slugZNazwy(f);
  const { size } = await zapisz(await koralik(path.join(ZRODLO, f), slug), slug);
  gotowe.push(slug);
  console.log(`  ${slug}.webp  ${(size / 1024).toFixed(1)} kB`);
}
await zapisz(await krysztal(), "krysztal");
gotowe.push("krysztal");
console.log(`przygotuj-kamienie: ${gotowe.length} koralików w ${path.relative(ROOT, CEL)}`);

if (ARKUSZ) {
  // u góry duże, na dole nawleczone obok siebie (w kierunku nici) - tak jak w kreatorze
  const n = gotowe.length;
  const kolumn = 9;
  const wierszy = Math.ceil(n / kolumn);
  const male = 84;
  const obraz = (slug, bok) => sharp(path.join(CEL, `${slug}.webp`)).resize(bok, bok).png().toBuffer();
  const rzad = [...Array(Math.floor((kolumn * 270) / (male * 0.96)) - 1).keys()];
  const warstwy = [
    ...(await Promise.all(gotowe.map(async (s, i) => ({ input: await obraz(s, BOK), left: 7 + (i % kolumn) * 270, top: 10 + Math.floor(i / kolumn) * 270 })))),
    ...(await Promise.all(
      rzad.map(async (i) => ({ input: await obraz(gotowe[i % n], male), left: Math.round(20 + i * male * 0.96), top: wierszy * 270 + 30 })),
    )),
  ];
  await sharp({ create: { width: kolumn * 270, height: wierszy * 270 + 130, channels: 3, background: "#fbf5ec" } }).composite(warstwy).png().toFile(ARKUSZ);
  console.log(`arkusz podglądu: ${ARKUSZ}`);
}
