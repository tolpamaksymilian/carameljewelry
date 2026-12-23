/**
 * Zdjęcia prawdziwych kamieni do kreatora (/kreator).
 *
 *   node scripts/przygotuj-kamienie.mjs ["folder ze zdjęciami"] [--arkusz=plik.png]
 *
 * Czyta katalog.json i kamienie/<id>/*.png z folderu źródłowego (oryginałów nie zmienia). Każdy kamień ma jedno lub
 * więcej zdjęć, czyli wersji. Dla każdej wersji:
 *   1. wygładza poszarpany brzeg wycięcia,
 *   2. zamalowuje widoczny otwór fakturą tego samego kamienia - na nici otwór jest z boku, a nie na wprost,
 *   3. obraca tak, żeby nić szła poziomo przez środek, a oponki pokazuje z boku, jak leżą na nici,
 *   4. lekko rozjaśnia (zdjęcia są niedoświetlone, kolor zostaje ten sam),
 *   5. ustawia prawdziwą wielkość z katalogu: PX_NA_MM pikseli na milimetr.
 * Wersje jednego kamienia trafiają obok siebie do public/kreator/kamienie/<slug>.webp, obrazek do palety
 * do public/kreator/kamienie/paleta/<slug>.webp, a ich miejsca, wymiary i kolor do config/kreator-wersje.json.
 *
 * Nowy kamień: dopisz go w KSZTALTY (i otwory w OTWORY), uruchom skrypt i dodaj wpis w config/kreator-kamienie.ts,
 *   a potem uruchom scripts/kamienie-3d.py (kamienie do Studia 3D).
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const argumenty = process.argv.slice(2);
const ZRODLO =
  argumenty.find((a) => !a.startsWith("--")) ?? "E:/MOJE PRACE/GRAFIKA/Firmy/O; Basia Jakim/10_WWW/Kamienie-Kreator-realne";
const ARKUSZ = argumenty.find((a) => a.startsWith("--arkusz="))?.slice("--arkusz=".length);
const CEL = path.join(ROOT, "public", "kreator", "kamienie");
const DANE = path.join(ROOT, "config", "kreator-wersje.json");

const PX_NA_MM = 32;
/** na tylu pikselach najdłuższego boku pracuję, zanim zmniejszę */
const ROBOCZY = 560;
/** przerwa między wersjami, żeby brzegi się nie mieszały */
const PRZERWA = 4;
const PALETA = 176;

/**
 * Kształt decyduje o ułożeniu na nici:
 *   kulka - z każdej strony taka sama, oponka - na nici widać jej bok (grubosc w mm),
 *   sieczka - nieregularna, dłuższym bokiem w poprzek nici,
 *   ryz i rurka - nawleczone wzdłuż, serce - ostrym końcem na zewnątrz (obroty zdjęć w stopniach).
 * jasniej - gdy zdjęcie jest ciemniejsze albo jaśniejsze od pozostałych; cieplej - perły wyszły na zdjęciu zielonkawe.
 * brzeg - ile średnicy obciąć z brzegu, gdy na zdjęciu zostało tam tło.
 * slug - nazwa w linkach do projektów, gdy jest inna niż w katalogu; mm - wymiar zmierzony ręcznie, ważniejszy od
 * katalogu (perły mają wtedy dokładnie takie proporcje); tezJako - ten sam kamień w innych wielkościach: slug → mm.
 * barwa - kolory od cienia do światła, gdy zdjęcie wyszło w innym kolorze niż kamień; metal - to samo i połysk metalu;
 * pliki - zdjęcia innego kamienia o tym samym kształcie; miarka - dodatkowe sztuki ze zdjęcia z miarką: środek i promień
 * w pikselach, miejsce otworu, nasycenie i obrót; paleta - które wersje pokazać na obrazku do palety.
 */
const KSZTALTY = {
  "tygrysie-oko": { ksztalt: "sieczka" },
  ametyst: { ksztalt: "sieczka" },
  apatyt: { ksztalt: "sieczka", barwa: ["#1d6f90", "#58b4d0", "#8ed3e3", "#d9f4f6"] },
  cytryn: { ksztalt: "sieczka" },
  "cytryn-fasetowany": { ksztalt: "kulka" },
  granat: { ksztalt: "sieczka" },
  "jadeit-opal-pink": { ksztalt: "kulka" },
  "jaspis-opal-pink": { ksztalt: "kulka" },
  "jaspis-cesarski-kolorowy": { ksztalt: "kulka" },
  "jaspis-cesarski": { ksztalt: "oponka", grubosc: 5 },
  "jaspis-czerwony": { ksztalt: "sieczka" },
  "jaspis-czerwony-kulka": { ksztalt: "kulka" },
  "jaspis-dalmatynski": { ksztalt: "oponka", grubosc: 5 },
  "jaspis-dalmatynski-maly": { ksztalt: "kulka" },
  "jaspis-krajobrazowy": { ksztalt: "sieczka" },
  "lapis-lazuli": { ksztalt: "sieczka" },
  "lawa-wulkaniczna": { ksztalt: "kulka", brzeg: 0.035 },
  "lawa-wulkaniczna-mala": { ksztalt: "kulka" },
  "perly-ryz-duze": { slug: "perla", ksztalt: "ryz", jasniej: 1.4, cieplej: true, mm: [6, 5] },
  "perly-ryz-male": { ksztalt: "ryz", jasniej: 1.4, cieplej: true, mm: [4, 3] },
  "perly-ryz-niedoskonale": { ksztalt: "ryz", jasniej: 1.4, cieplej: true, mm: [4, 3] },
  "rodolit-tuba": { ksztalt: "rurka" },
  "jaspis-dalmatynski-tuba": { ksztalt: "rurka" },
  "serpentynit-antygoryt": { ksztalt: "kulka", tezJako: { "serpentynit-antygoryt-4mm": 4, "serpentynit-antygoryt-2mm": 2 } },
  "hematyt-serce-grafitowy": {
    ksztalt: "serce",
    obroty: [180, 0],
    // na zdjęciach grafitowych serduszek sąsiednie nachodzą na siebie, a kształt jest ten sam co złotych
    pliki: ["kamienie/hematyt-serce-zloty/hematyt-serce-zloty-1.png", "kamienie/hematyt-serce-zloty/hematyt-serce-zloty-2.png"],
    metal: ["#101116", "#3d4047", "#868b94", "#f7f9fc"],
  },
  "hematyt-serce-zloty": { ksztalt: "serce", obroty: [180, 0], metal: ["#3b2506", "#9a6a1f", "#dcac4e", "#fff3cf"] },
  "onyks-rurka": { ksztalt: "rurka" },
  "turmalin-arbuzowy": {
    ksztalt: "oponka",
    grubosc: 5,
    obroty: [-50, 70, 140],
    paleta: [0, 3, 1],
    miarka: {
      plik: "turmalin arbuzowy.JPG",
      sztuki: [
        { kolo: [2328, 2515, 126], otwor: [0.525, 0.459], nasycenie: 1.35, obrot: 90 },
        { kolo: [2328, 2515, 126], otwor: [0.525, 0.459], nasycenie: 1.25, obrot: -60 },
        { kolo: [2355, 2881, 127], otwor: [0.508, 0.52], nasycenie: 1.7, obrot: 70 },
        { kolo: [2624, 3142, 127], otwor: [0.492, 0.492], nasycenie: 1.6, obrot: -50 },
        { kolo: [2075, 2613, 130], otwor: [0.492, 0.476], nasycenie: 1.15, obrot: -90 },
      ],
    },
  },
  turmalin: { ksztalt: "sieczka" },
};

/** Folder ze zdjęciami z miarką (leży obok folderu źródłowego). */
const Z_MIARKA = path.join(ZRODLO, "..", "Zdjecia i miary kamieni i dodatkow");

/** Otwory do zamalowania: środek x, y i promienie, jako ułamki szerokości i wysokości samego kamienia na zdjęciu. */
// prettier-ignore
const OTWORY = {
  "tygrysie-oko-1": [0.748, 0.242, 0.06, 0.081],
  "tygrysie-oko-2": [0.496, 0.117, 0.103, 0.127],
  "tygrysie-oko-3": [0.607, 0.505, 0.09, 0.108],
  "apatyt-1": [0.487, 0.495, 0.134, 0.119],
  "apatyt-2": [0.405, 0.367, 0.148, 0.095],
  "apatyt-3": [0.48, 0.443, 0.113, 0.11],
  "cytryn-2": [0.427, 0.629, 0.159, 0.095],
  "cytryn-fasetowany-1": [0.392, 0.624, 0.076, 0.052],
  "granat-2": [0.327, 0.419, 0.095, 0.076],
  "jadeit-opal-pink-1": [0.505, 0.43, 0.31, 0.29],
  "jaspis-cesarski-kolorowy-1": [0.719, 0.41, 0.129, 0.148],
  "jaspis-cesarski-kolorowy-3": [0.281, 0.205, 0.124, 0.105],
  "jaspis-cesarski-kolorowy-5": [0.105, 0.49, 0.105, 0.143],
  "jaspis-cesarski-kolorowy-6": [0.5, 0.433, 0.138, 0.129],
  "jaspis-cesarski-kolorowy-8": [0.443, 0.476, 0.143, 0.133],
  "jaspis-cesarski-kolorowy-11": [0.581, 0.948, 0.114, 0.057],
  "jaspis-cesarski-kolorowy-12": [0.557, 0.781, 0.143, 0.133],
  "jaspis-cesarski-kolorowy-13": [0.41, 0.395, 0.143, 0.152],
  "jaspis-cesarski-kolorowy-15": [0.952, 0.371, 0.067, 0.124],
  "jaspis-cesarski-1": [0.5, 0.471, 0.1, 0.1],
  "jaspis-cesarski-2": [0.5, 0.467, 0.105, 0.11],
  "jaspis-cesarski-3": [0.519, 0.495, 0.124, 0.11],
  "jaspis-cesarski-4": [0.562, 0.529, 0.105, 0.105],
  "jaspis-cesarski-5": [0.524, 0.529, 0.1, 0.1],
  "jaspis-cesarski-6": [0.5, 0.514, 0.1, 0.095],
  "jaspis-cesarski-7": [0.457, 0.529, 0.105, 0.095],
  "jaspis-cesarski-8": [0.505, 0.529, 0.1, 0.095],
  "jaspis-cesarski-9": [0.524, 0.562, 0.095, 0.09],
  "jaspis-cesarski-10": [0.51, 0.552, 0.11, 0.1],
  "jaspis-czerwony-1": [0.359, 0.076, 0.081, 0.062],
  "jaspis-czerwony-2": [0.47, 0.556, 0.137, 0.094],
  "jaspis-czerwony-3": [0.372, 0.639, 0.09, 0.067],
  "jaspis-czerwony-kulka-1": [0.405, 0.4, 0.119, 0.119],
  "jaspis-czerwony-kulka-2": [0.619, 0.895, 0.129, 0.095],
  "jaspis-dalmatynski-1": [0.652, 0.329, 0.119, 0.114],
  "jaspis-dalmatynski-2": [0.557, 0.41, 0.086, 0.129],
  "jaspis-dalmatynski-3": [0.59, 0.529, 0.105, 0.119],
  "jaspis-dalmatynski-4": [0.552, 0.514, 0.086, 0.1],
  "jaspis-dalmatynski-5": [0.557, 0.543, 0.095, 0.1],
  "jaspis-dalmatynski-6": [0.59, 0.505, 0.09, 0.1],
  "jaspis-dalmatynski-maly-1": [0.548, 0.271, 0.124, 0.124],
  "jaspis-krajobrazowy-1": [0.778, 0.405, 0.076, 0.086],
  "jaspis-krajobrazowy-2": [0.393, 0.804, 0.073, 0.06],
  "jaspis-krajobrazowy-3": [0.33, 0.357, 0.215, 0.081],
  "jaspis-krajobrazowy-4": [0.625, 0.448, 0.108, 0.11],
  "lapis-lazuli-2": [0.436, 0.612, 0.073, 0.081],
  "lapis-lazuli-3": [0.647, 0.362, 0.115, 0.1],
  "lapis-lazuli-5": [0.505, 0.4, 0.094, 0.09],
  "lapis-lazuli-6": [0.383, 0.381, 0.106, 0.067],
  "lapis-lazuli-7": [0.559, 0.448, 0.12, 0.11],
  "lapis-lazuli-9": [0.387, 0.438, 0.116, 0.09],
  "lapis-lazuli-10": [0.33, 0.648, 0.099, 0.071],
  "lawa-wulkaniczna-mala-1": [0.514, 0.362, 0.143, 0.133],
  "lawa-wulkaniczna-mala-4": [0.629, 0.514, 0.152, 0.143],
  "lawa-wulkaniczna-mala-5": [0.595, 0.424, 0.143, 0.133],
  "serpentynit-antygoryt-1": [0.319, 0.848, 0.086, 0.057],
  "serpentynit-antygoryt-3": [0.19, 0.552, 0.105, 0.095],
  "turmalin-arbuzowy-1": [0.476, 0.452, 0.119, 0.114],
  "turmalin-arbuzowy-2": [0.538, 0.486, 0.1, 0.1],
  "turmalin-arbuzowy-3": [0.471, 0.514, 0.11, 0.124],
  "turmalin-6": [0.65, 0.481, 0.152, 0.119],
  "turmalin-7": [0.487, 0.415, 0.111, 0.157],
  "turmalin-8": [0.5, 0.471, 0.064, 0.091],
  "turmalin-9": [0.55, 0.552, 0.113, 0.119],
};

/** O ile rozjaśniam ciemne miejsca; jasne prawie się nie zmieniają, więc połysk się nie przepala. */
const JASNIEJ = 1.34;

const ogranicz = (v, a, b) => Math.min(b, Math.max(a, v));

// ---------- obraz: { w, h, px: Float32Array RGBA 0-255 } ----------

const zPliku = async (wejscie) => {
  const { data, info } = await wejscie.ensureAlpha().toColourspace("srgb").raw().toBuffer({ resolveWithObject: true });
  return { w: info.width, h: info.height, px: Float32Array.from(data) };
};
const doSharp = ({ w, h, px }) =>
  sharp(Buffer.from(Uint8ClampedArray.from(px).buffer), { raw: { width: w, height: h, channels: 4 } });

function ramka({ w, h, px }) {
  let [x0, x1, y0, y1] = [w, -1, h, -1];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (px[(y * w + x) * 4 + 3] > 128) {
        x0 = Math.min(x0, x);
        x1 = Math.max(x1, x);
        y0 = Math.min(y0, y);
        y1 = Math.max(y1, y);
      }
  if (x1 < 0) throw new Error("zdjęcie jest całe przezroczyste");
  return { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 };
}

/** Wycina ramkę z marginesem i zmniejsza do rozmiaru roboczego. */
async function wczytaj(plik) {
  const calosc = await zPliku(sharp(plik));
  // słaby cień wypieczony pod kamieniem znika, brzeg zostaje gładki
  for (let i = 3; i < calosc.px.length; i += 4) calosc.px[i] = ogranicz(((calosc.px[i] - 64) / 136) * 255, 0, 255);
  const r = ramka(calosc);
  const skala = ROBOCZY / Math.max(r.w, r.h);
  const [w, h] = [Math.round(r.w * skala), Math.round(r.h * skala)];
  const m = 24;
  const buf = await doSharp(calosc).extract({ left: r.x, top: r.y, width: r.w, height: r.h }).png().toBuffer();
  const maly = await sharp(buf).resize(w, h, { fit: "fill", kernel: "lanczos3" }).png().toBuffer();
  const tlo = { r: 0, g: 0, b: 0, alpha: 0 };
  return zPliku(sharp(maly).extend({ top: m, bottom: m, left: m, right: m, background: tlo }));
}

/** Okrągły kamień wycięty wprost ze zdjęcia z miarką. */
async function wczytajZMiarki(plik, { kolo: [x, y, r], nasycenie }) {
  const bok = ROBOCZY;
  const prosto = await sharp(path.join(Z_MIARKA, plik)).rotate().toBuffer();
  const o = await zPliku(
    sharp(await sharp(prosto).extract({ left: x - r, top: y - r, width: 2 * r, height: 2 * r }).png().toBuffer())
      .resize(bok, bok, { kernel: "lanczos3" })
      .modulate({ saturation: nasycenie }),
  );
  for (let i = 0; i < bok * bok; i++)
    o.px[i * 4 + 3] = ogranicz((bok / 2 - 1 - Math.hypot((i % bok) + 0.5 - bok / 2, Math.floor(i / bok) + 0.5 - bok / 2)) * 255, 0, 255);
  return o;
}

/** Kolor kamienia rozlany na przezroczyste piksele wokół: obrót i wygładzanie brzegu nie łapią wtedy czerni. */
function rozlej({ w, h, px }) {
  const jest = new Uint8Array(w * h);
  let fala = [];
  for (let i = 0; i < w * h; i++)
    if (px[i * 4 + 3] > 235) {
      jest[i] = 1;
      fala.push(i);
    }
  while (fala.length) {
    const nowa = [];
    for (const i of fala) {
      const x = i % w;
      for (const j of [x ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= w * h || jest[j]) continue;
        // średnia z sąsiadów, które już mają kolor
        let [n, r, g, b] = [0, 0, 0, 0];
        for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, 1], [1, -1], [-1, 1]]) {
          const [a, c] = [(j % w) + dx, Math.floor(j / w) + dy];
          if (a < 0 || c < 0 || a >= w || c >= h || jest[c * w + a] !== 1) continue;
          const k = (c * w + a) * 4;
          [n, r, g, b] = [n + 1, r + px[k], g + px[k + 1], b + px[k + 2]];
        }
        if (!n) continue;
        px.set([r / n, g / n, b / n], j * 4);
        jest[j] = 2;
        nowa.push(j);
      }
    }
    for (const j of nowa) jest[j] = 1;
    fala = nowa;
  }
}

/** Brzeg bez schodków i zadziorów po wycinaniu: rozmyta maska i ostry próg. */
async function wygladzBrzeg(o, sigma) {
  const maska = Buffer.alloc(o.w * o.h);
  for (let i = 0; i < maska.length; i++) maska[i] = o.px[i * 4 + 3];
  const { data } = await sharp(maska, { raw: { width: o.w, height: o.h, channels: 1 } })
    .blur(sigma)
    .toColourspace("b-w")
    .raw()
    .toBuffer({ resolveWithObject: true });
  const ostrosc = 12 / sigma;
  for (let i = 0; i < maska.length; i++) o.px[i * 4 + 3] = ogranicz((data[i] - 128) * ostrosc + 128, 0, 255);
}

/**
 * Zamalowanie otworu: łata z innego miejsca kamienia wklejona bezszwowo (równanie Poissona), więc faktura zostaje,
 * a jasność dopasowuje się do otoczenia. Miejsce wybieram samo: to, którego brzeg najlepiej pasuje do brzegu otworu.
 * samKolor: gładkie wypełnienie kolorem z brzegu, gdy wokół otworu jest odbicie lampy, którego nie chcę powielić.
 */
function zamaluj({ w, h, px }, [fx, fy, frx, fry], samKolor = false) {
  const r = ramka({ w, h, px });
  const [ox, oy, rx, ry] = [r.x + fx * r.w, r.y + fy * r.h, frx * r.w, fry * r.h];
  const wOtworze = (x, y, zapas = 1) => ((x - ox) / (rx * zapas)) ** 2 + ((y - oy) / (ry * zapas)) ** 2 <= 1;
  const oryg = Float32Array.from(px);
  const pelny = (x, y) => x >= 0 && y >= 0 && x < w && y < h && oryg[(y * w + x) * 4 + 3] > 200;
  const punkty = [];
  const nr = new Map();
  const brzeg = [];
  for (let y = Math.floor(oy - ry - 2); y <= oy + ry + 2; y++)
    for (let x = Math.floor(ox - rx - 2); x <= ox + rx + 2; x++) {
      if (x < 1 || y < 1 || x >= w - 1 || y >= h - 1) continue;
      if (wOtworze(x, y)) {
        nr.set(y * w + x, punkty.length);
        punkty.push([x, y]);
      } else if (wOtworze(x, y, 1.12) && pelny(x, y)) brzeg.push([x, y]);
    }
  let najlepsze = null;
  const R = Math.max(rx, ry);
  for (let a = 0; a < 36 && !samKolor; a++)
    for (const ile of [2.1, 2.5, 3, 3.6, 4.4]) {
      const [dx, dy] = [Math.round(Math.cos((a * Math.PI) / 18) * R * ile), Math.round(Math.sin((a * Math.PI) / 18) * R * ile)];
      const dobre = [...punkty, ...brzeg].every(([x, y]) => !pelny(x, y) || (pelny(x + dx, y + dy) && !wOtworze(x + dx, y + dy, 1.1)));
      if (!dobre) continue;
      let blad = 0;
      for (let k = 0; k < 3; k++) {
        const roznice = brzeg.map(([x, y]) => oryg[(y * w + x) * 4 + k] - oryg[((y + dy) * w + x + dx) * 4 + k]);
        const srednia = roznice.reduce((s, v) => s + v, 0) / roznice.length;
        blad += roznice.reduce((s, v) => s + (v - srednia) ** 2, 0) + 0.4 * srednia ** 2 * roznice.length;
      }
      if (!najlepsze || blad < najlepsze.blad) najlepsze = { blad, dx, dy };
    }
  if (!najlepsze && !samKolor) console.warn("    ! brak miejsca na łatę - wypełniam samym kolorem z brzegu");
  const { dx, dy } = najlepsze ?? { dx: 0, dy: 0 };
  for (let k = 0; k < 3; k++) {
    const zrodlo = (x, y) => (najlepsze ? oryg[((y + dy) * w + x + dx) * 4 + k] : 0);
    const zBrzegu = brzeg.reduce((s, [x, y]) => s + oryg[(y * w + x) * 4 + k], 0) / brzeg.length;
    const f = Float64Array.from(punkty, ([x, y]) => (najlepsze ? zrodlo(x, y) : zBrzegu));
    const sasiedzi = punkty.map(([x, y]) =>
      [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => {
        const i = (y + b) * w + x + a;
        return { j: nr.get(i), stale: zrodlo(x, y) - zrodlo(x + a, y + b) + (nr.has(i) ? 0 : oryg[i * 4 + k]) };
      }),
    );
    for (let krok = 0; krok < (najlepsze ? 420 : 1600); krok++)
      for (let i = 0; i < f.length; i++) {
        let suma = 0;
        for (const { j, stale } of sasiedzi[i]) suma += stale + (j === undefined ? 0 : f[j]);
        f[i] += 1.9 * (suma / 4 - f[i]);
      }
    punkty.forEach(([x, y], i) => (px[(y * w + x) * 4 + k] = ogranicz(f[i], 0, 255)));
  }
}

/** Obrót o kąt (stopnie, w prawo) z przycięciem do samego kamienia. */
function obroc(o, stopnie) {
  const [c, s] = [Math.cos((stopnie * Math.PI) / 180), Math.sin((stopnie * Math.PI) / 180)];
  const W = Math.ceil(Math.abs(o.w * c) + Math.abs(o.h * s));
  const H = Math.ceil(Math.abs(o.w * s) + Math.abs(o.h * c));
  const px = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++)
    for (let x = 0; x < W; x++) {
      const [a, b] = [x - W / 2 + 0.5, y - H / 2 + 0.5];
      const [sx, sy] = [a * c + b * s + o.w / 2 - 0.5, -a * s + b * c + o.h / 2 - 0.5];
      px.set(probka(o, sx, sy), (y * W + x) * 4);
    }
  return przytnij({ w: W, h: H, px });
}

function probka({ w, h, px }, x, y) {
  const [ix, iy] = [Math.floor(x), Math.floor(y)];
  if (ix < 0 || iy < 0 || ix >= w - 1 || iy >= h - 1) return [0, 0, 0, 0];
  const [fx, fy] = [x - ix, y - iy];
  const i = (iy * w + ix) * 4;
  return [0, 1, 2, 3].map(
    (k) => (px[i + k] * (1 - fx) + px[i + 4 + k] * fx) * (1 - fy) + (px[i + w * 4 + k] * (1 - fx) + px[i + w * 4 + 4 + k] * fx) * fy,
  );
}

function przytnij(o) {
  const r = ramka(o);
  const px = new Float32Array(r.w * r.h * 4);
  for (let y = 0; y < r.h; y++) px.set(o.px.subarray(((r.y + y) * o.w + r.x) * 4, ((r.y + y) * o.w + r.x + r.w) * 4), y * r.w * 4);
  return { w: r.w, h: r.h, px };
}

/** Obrót, przy którym kamień jest najwęższy w poziomie (wPoprzek) albo najniższy (wzdłuż nici). */
function najwezszy({ w, h, px }, wPoprzek) {
  const punkty = [];
  for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) if (px[(y * w + x) * 4 + 3] > 128) punkty.push([x, y]);
  let najlepszy = [Infinity, 0];
  for (let a = -90; a < 90; a++) {
    const [c, s] = [Math.cos((a * Math.PI) / 180), Math.sin((a * Math.PI) / 180)];
    let [min, max] = [Infinity, -Infinity];
    for (const [x, y] of punkty) {
      const v = wPoprzek ? x * c - y * s : x * s + y * c;
      if (v < min) min = v;
      if (v > max) max = v;
    }
    if (max - min < najlepszy[0] - 0.5) najlepszy = [max - min, a];
  }
  return najlepszy[1];
}

/** Kulka bez skrawka tła, który został na brzegu zdjęcia: nowe, trochę mniejsze koło. */
function obetnij(o, ile) {
  if (!ile) return o;
  const r = Math.min(o.w, o.h) * (0.5 - ile);
  for (let y = 0; y < o.h; y++)
    for (let x = 0; x < o.w; x++)
      o.px[(y * o.w + x) * 4 + 3] = ogranicz((r - Math.hypot(x + 0.5 - o.w / 2, y + 0.5 - o.h / 2) + 0.5) * 255, 0, 255);
  return przytnij(o);
}

/** Rurka: brzegi wycięcia są nierówne, więc wycinam ją na nowo jako walec z lekko zaokrąglonymi końcami. */
function wyrownajRurke(o) {
  const mediana = (t) => t.sort((a, b) => a - b)[t.length >> 1];
  const [gora, dol] = [[], []];
  for (let x = Math.round(o.w * 0.2); x < o.w * 0.8; x++) {
    let [a, b] = [0, o.h - 1];
    while (a < o.h && o.px[(a * o.w + x) * 4 + 3] < 128) a++;
    while (b > a && o.px[(b * o.w + x) * 4 + 3] < 128) b--;
    gora.push(a);
    dol.push(b);
  }
  const [y0, y1] = [mediana(gora), mediana(dol)];
  const [x0, x1] = [o.w * 0.015, o.w * 0.985];
  const r = (y1 - y0) * 0.16;
  rozlej(o);
  for (let y = 0; y < o.h; y++)
    for (let x = 0; x < o.w; x++) {
      // odległość od prostokąta z zaokrąglonymi rogami
      const dx = Math.max(x0 + r - x, x - x1 + r, 0);
      const dy = Math.max(y0 + r - y, y - y1 + r, 0);
      const i = (y * o.w + x) * 4;
      o.px[i + 3] = ogranicz((r - Math.hypot(dx, dy) + 0.5) * 255, 0, 255);
      // walec ciemnieje przy górnym i dolnym brzegu
      const v = (y - (y0 + y1) / 2) / ((y1 - y0) / 2);
      for (let k = 0; k < 3; k++) o.px[i + k] *= 1 - (v > 0 ? 0.42 : 0.26) * Math.min(1, Math.abs(v)) ** 4;
    }
  return przytnij(o);
}

/**
 * Oponka na nici pokazuje bok, a na zdjęciu leży na płasko. Środkowy pas zdjęcia (bez otworu) naciągam więc
 * na jej obły bok, w tej samej skali, i przyciemniam tam, gdzie powierzchnia odchodzi od światła.
 */
function bokOponki(o, srednica, grubosc) {
  const w = Math.round((o.h * grubosc) / srednica);
  const px = new Float32Array(w * o.h * 4);
  const R = o.h / 2;
  for (let x = 0; x < w; x++) {
    const u = (x + 0.5 - w / 2) / (w / 2);
    const wysokosc = R * (1 - Math.abs(u) ** 2.6) ** (1 / 2.6);
    const naZdjeciu = Math.sqrt(R * R - (x + 0.5 - w / 2) ** 2) * 0.975;
    for (let y = 0; y < o.h; y++) {
      const v = (y + 0.5 - R) / wysokosc;
      const krycie = ogranicz((1 - Math.abs(v)) * wysokosc + 0.5, 0, 1);
      if (!krycie) continue;
      const kolor = probka(o, o.w / 2 + x + 0.5 - w / 2, R + ogranicz(v, -1, 1) * naZdjeciu);
      const cien = (1 - 0.42 * Math.abs(u) ** 5) * (1 - 0.2 * Math.abs(v) ** 4);
      px.set([kolor[0] * cien, kolor[1] * cien, kolor[2] * cien, 255 * krycie], (y * w + x) * 4);
    }
  }
  return { w, h: o.h, px };
}

function rozjasnij({ px }, ile, cieplej) {
  const balans = cieplej ? [1.035, 0.995, 0.97] : [1, 1, 1];
  for (let i = 0; i < px.length; i += 4) {
    const l = (0.3 * px[i] + 0.59 * px[i + 1] + 0.11 * px[i + 2]) / 255;
    if (l <= 0) continue;
    const razy = (1 - (1 - Math.min(1, l)) ** ile) / l;
    for (let k = 0; k < 3; k++) px[i + k] = ogranicz(px[i + k] * razy * balans[k], 0, 255);
  }
}

/** Kolory od cienia (0) do światła (1). */
function zPalety(paleta, v) {
  const rgb = paleta.map((k) => [1, 3, 5].map((i) => parseInt(k.slice(i, i + 2), 16)));
  const p = ogranicz(v, 0, 1) * (rgb.length - 1);
  const i = Math.min(rgb.length - 2, Math.floor(p));
  return rgb[i].map((a, k) => a + (rgb[i + 1][k] - a) * (p - i));
}
const jasnosci = ({ px }) => Float32Array.from({ length: px.length / 4 }, (_, i) => (0.3 * px[i * 4] + 0.59 * px[i * 4 + 1] + 0.11 * px[i * 4 + 2]) / 255);
/** Najciemniejszy i najjaśniejszy kawałek kamienia, bez skrajnych kilku procent. */
function zakres(o, j) {
  const t = [...j].filter((_, i) => o.px[i * 4 + 3] > 200).sort((a, b) => a - b);
  return [t[Math.floor(t.length * 0.04)], t[Math.floor(t.length * 0.97)]];
}

/** Ten sam rysunek i cienie w innym kolorze. */
function przebarw(o, paleta) {
  const j = jasnosci(o);
  const [a, b] = zakres(o, j);
  j.forEach((v, i) => o.px.set(zPalety(paleta, Math.max(0, (v - a) / (b - a)) ** 0.75), i * 4));
}

/**
 * Wypolerowany metal: na zdjęciu płaskie serduszko odbija ciemny pokój i wychodzi czarne. Rysę i kształt biorę ze
 * zdjęcia, a połysk liczę z wypukłości brzegu i światła z lewej góry.
 */
async function wypoleruj(waskie, paleta) {
  // margines, żeby brzeg też miał sąsiadów
  const m = 24;
  const o = { w: waskie.w + 2 * m, h: waskie.h + 2 * m, px: new Float32Array((waskie.w + 2 * m) * (waskie.h + 2 * m) * 4) };
  for (let y = 0; y < waskie.h; y++)
    o.px.set(waskie.px.subarray(y * waskie.w * 4, (y + 1) * waskie.w * 4), ((y + m) * o.w + m) * 4);
  const { w, h } = o;
  const maska = Buffer.from(Uint8Array.from({ length: w * h }, (_, i) => o.px[i * 4 + 3]));
  const rozmyj = async (sigma) =>
    (await sharp(maska, { raw: { width: w, height: h, channels: 1 } }).blur(sigma).toColourspace("b-w").raw().toBuffer());
  const [waski, szeroki] = [await rozmyj(w * 0.022), await rozmyj(w * 0.085)];
  const spadek = (m, i, k) => [(m[i + k] - m[i - k]) / 255, (m[i + k * w] - m[i - k * w]) / 255];
  const j = jasnosci(o);
  const [a, b] = zakres(o, j);
  for (let y = 12; y < h - 12; y++)
    for (let x = 12; x < w - 12; x++) {
      const i = y * w + x;
      if (!o.px[i * 4 + 3]) continue;
      const [bx, by] = spadek(szeroki, i, 8);
      const [ox, oy] = spadek(waski, i, 4);
      // szeroki pas światła w poprzek, jaśniejszy brzeg od strony światła i cień po przeciwnej
      const s = (x / w) * 0.62 + (y / h) * 0.78;
      const pas = Math.exp(-(((s - 0.4) / 0.13) ** 2)) * 0.62 + Math.exp(-(((s - 0.93) / 0.07) ** 2)) * 0.3;
      const brzeg = (bx * 0.6 + by * 0.8) * 2.1 + (ox * 0.6 + oy * 0.8) * 0.9;
      const rysa = ((j[i] - a) / (b - a) - 0.5) * 0.1;
      o.px.set(zPalety(paleta, 0.34 + pas + brzeg + rysa), i * 4);
    }
  return przytnij(o);
}

// ---------- kamienie ----------

/** zdjecie: plik z folderu źródłowego albo { plik, sztuka } ze zdjęcia z miarką. */
async function wersja(zdjecie, nr, ust, [dl, szer]) {
  const { plik, sztuka } = zdjecie;
  const id = path.parse(plik).name;
  let o = sztuka ? await wczytajZMiarki(plik, sztuka) : await wczytaj(plik);
  rozlej(o);
  if (sztuka) zamaluj(o, [...sztuka.otwor, 0.12, 0.12], true);
  if (OTWORY[id]) zamaluj(o, OTWORY[id]);
  if (ust.ksztalt === "sieczka" || ust.ksztalt === "serce") await wygladzBrzeg(o, 5);
  if (ust.ksztalt === "sieczka") o = obroc(o, najwezszy(o, true));
  else if (ust.ksztalt === "ryz" || ust.ksztalt === "rurka") o = obroc(o, najwezszy(o, false));
  else if (ust.ksztalt === "serce") o = obroc(o, ust.obroty[nr]);
  else if (ust.ksztalt === "oponka") o = obroc(o, sztuka?.obrot ?? ust.obroty?.[nr] ?? nr * 70);
  else o = obetnij(przytnij(o), ust.brzeg ?? 0);
  if (ust.ksztalt === "rurka") o = wyrownajRurke(o);
  // wymiary w mm: wzdłuż nici i w poprzek
  let mm = [dl, szer];
  if (ust.ksztalt === "oponka") {
    o = bokOponki(o, dl, ust.grubosc);
    mm = [ust.grubosc, dl];
  } else if (ust.ksztalt === "ryz" && ust.mm) {
    // zmierzone ręcznie: każda perła trochę inna, średnio dokładnie tyle
    const k = 1 + [0, 0.05, -0.05, 0.03, -0.03][nr % 5];
    mm = [dl * k, szer * (2 - k)];
  } else if (ust.ksztalt === "sieczka" || ust.ksztalt === "ryz" || ust.ksztalt === "serce") {
    // katalog podaje typowy kawałek, a każdy ma inne proporcje - zachowuję je przy tej samej wielkości
    const k = Math.sqrt((dl * szer) / (o.w * o.h));
    mm = [o.w * k, o.h * k];
  }
  if (ust.barwa) przebarw(o, ust.barwa);
  else if (ust.metal) o = await wypoleruj(o, ust.metal);
  else rozjasnij(o, ust.jasniej ?? JASNIEJ, ust.cieplej);
  const [w, h] = mm.map((v) => Math.round(v * PX_NA_MM));
  return { w, h, png: await sharp(await doSharp(o).png().toBuffer()).resize(w, h, { fit: "fill", kernel: "lanczos3" }).png().toBuffer() };
}

async function sredniKolor(wersje) {
  const suma = [0, 0, 0, 0];
  for (const { png } of wersje) {
    const { px } = await zPliku(sharp(png));
    for (let i = 0; i < px.length; i += 4)
      if (px[i + 3] > 200) [px[i], px[i + 1], px[i + 2], 1].forEach((v, k) => (suma[k] += v));
  }
  return `#${suma.slice(0, 3).map((v) => Math.round(v / suma[3]).toString(16).padStart(2, "0")).join("")}`;
}

const naPrzezroczystym = (width, height) =>
  sharp({ create: { width, height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } });

/** Obrazek do palety: jeden kamień albo trzy różne, żeby było widać, że każdy jest inny. */
async function doPalety(wersje, ksztalt, ktore) {
  const ile = Math.min(3, wersje.length);
  const wybrane = (ktore ?? [...Array(ile).keys()].map((i) => Math.floor((i * wersje.length) / ile))).map((i) => wersje[i]);
  const uklad = ksztalt === "rurka"
    ? { bok: ile > 1 ? 0.86 : 0.94, miejsca: ile > 2 ? [[0.5, 0.2], [0.5, 0.5], [0.5, 0.8]] : ile > 1 ? [[0.5, 0.33], [0.5, 0.67]] : [[0.5, 0.5]] }
    : ile > 2
      ? { bok: 0.52, miejsca: [[0.5, 0.27], [0.27, 0.72], [0.73, 0.72]] }
      : ile > 1
        ? { bok: 0.58, miejsca: [[0.31, 0.36], [0.69, 0.64]] }
        : { bok: 0.86, miejsca: [[0.5, 0.5]] };
  const skala = (PALETA * uklad.bok) / Math.max(...wybrane.flatMap((v) => [v.w, v.h]));
  const warstwy = await Promise.all(
    wybrane.map(async ({ w, h, png }, i) => {
      const [a, b] = [Math.round(w * skala), Math.round(h * skala)];
      const [x, y] = uklad.miejsca[i].map((v) => v * PALETA);
      return {
        input: await sharp(png).resize(a, b, { fit: "fill" }).png().toBuffer(),
        left: ogranicz(Math.round(x - a / 2), 0, PALETA - a),
        top: ogranicz(Math.round(y - b / 2), 0, PALETA - b),
      };
    }),
  );
  return naPrzezroczystym(PALETA, PALETA).composite(warstwy).png().toBuffer();
}

const katalog = JSON.parse(fs.readFileSync(path.join(ZRODLO, "katalog.json"), "utf8")).filter((k) => k.typ === "kamien");
fs.rmSync(CEL, { recursive: true, force: true });
fs.mkdirSync(path.join(CEL, "paleta"), { recursive: true });

const dane = {};
const arkusz = [];
let bajtow = 0;
const doZrobienia = katalog.flatMap(({ id, rozmiar_mm, pliki }) => {
  const ust = KSZTALTY[id];
  if (!ust) {
    console.warn(`  ! ${id}: brak wpisu w KSZTALTY - pomijam.`);
    return [];
  }
  const zdjecia = [
    ...(ust.pliki ?? pliki).map((plik) => ({ plik: path.join(ZRODLO, plik) })),
    ...(ust.miarka?.sztuki ?? []).map((sztuka) => ({ plik: ust.miarka.plik, sztuka })),
  ];
  return [
    { slug: ust.slug ?? id, mm: ust.mm ?? [rozmiar_mm.dlugosc, rozmiar_mm.szerokosc], ust, zdjecia },
    ...Object.entries(ust.tezJako ?? {}).map(([slug, mm]) => ({ slug, mm: [mm, mm], ust, zdjecia })),
  ];
});
for (const { slug, mm, ust, zdjecia } of doZrobienia) {
  const wersje = [];
  for (const [i, zdjecie] of zdjecia.entries()) wersje.push(await wersja(zdjecie, i, ust, mm));
  let x = 0;
  const miejsca = wersje.map(({ w, h }) => {
    const m = [x, w, h];
    x += w + PRZERWA;
    return m;
  });
  const wys = Math.max(...wersje.map((v) => v.h));
  const { size } = await naPrzezroczystym(x - PRZERWA, wys)
    .composite(wersje.map(({ png }, i) => ({ input: png, left: miejsca[i][0], top: 0 })))
    .webp({ quality: 84, alphaQuality: 92, effort: 6 })
    .toFile(path.join(CEL, `${slug}.webp`));
  const paleta = await sharp(await doPalety(wersje, ust.ksztalt, ust.paleta))
    .webp({ quality: 82, alphaQuality: 90, effort: 6 })
    .toFile(path.join(CEL, "paleta", `${slug}.webp`));
  bajtow += size + paleta.size;
  dane[slug] = { ksztalt: ust.ksztalt, kolor: await sredniKolor(wersje), wersje: miejsca };
  arkusz.push({ slug, wersje });
  console.log(`  ${slug}: ${wersje.length} × ${ust.ksztalt}, ${(size / 1024).toFixed(0)} kB`);
}
const wiersze = Object.entries(dane).map(([slug, d]) => `  ${JSON.stringify(slug)}: ${JSON.stringify(d)}`);
fs.writeFileSync(DANE, `{\n${wiersze.join(",\n")}\n}\n`);
console.log(`przygotuj-kamienie: ${wiersze.length} kamieni, razem ${(bajtow / 1024).toFixed(0)} kB`);

if (ARKUSZ) {
  // wszystkie wersje w jednej skali, każdy kamień w swoim wierszu, jak na nici
  const wiersz = 300;
  const warstwy = [];
  for (const [i, { slug, wersje }] of arkusz.entries()) {
    const kol = i % 3;
    let x = kol * 1500 + 10;
    const y = Math.floor(i / 3) * wiersz;
    const opis = `<svg xmlns="http://www.w3.org/2000/svg" width="500" height="26"><text x="0" y="18" font-size="18" font-family="Arial">${slug}</text></svg>`;
    warstwy.push({ input: Buffer.from(opis), left: x, top: y });
    const k = Math.min(0.75, 1460 / wersje.reduce((s, v) => s + v.w, 0));
    for (const v of wersje) {
      const [a, b] = [Math.round(v.w * k), Math.round(v.h * k)];
      warstwy.push({ input: await sharp(v.png).resize(a, b).png().toBuffer(), left: Math.round(x), top: Math.round(y + 150 - b / 2) });
      x += a;
    }
  }
  await sharp({ create: { width: 4500, height: Math.ceil(arkusz.length / 3) * wiersz, channels: 3, background: "#fbf5ec" } })
    .composite(warstwy)
    .png()
    .toFile(ARKUSZ);
}
