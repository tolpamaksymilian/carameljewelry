/**
 * Slajd hero „Różowy komplet”.
 *
 * Uruchomienie (z folderu projektu):  node scripts/hero-rozowy-komplet.mjs
 *
 * Źródło: _archiwum/zdjecia/hero/rozowy-komplet-pc.webp - gotowy poziomy kadr 16:10 (1586x992)
 * z dorobionym tłem z papieru pakowego: pudełka po prawej, po lewej pusty papier pod tekst.
 *
 * Komputer: -2400 i -1440 to ten sam kadr w dwóch rozmiarach.
 * Telefon (760x1500): komplet wycięty z prawej części kadru, na dole; nad nim prawdziwy papier
 * z lewej (pustej) części tego samego zdjęcia, połączony miękkim przejściem. Na samym dole pas
 * papieru pod licznik slajdów ze strzałkami. Biżuteria nie jest ruszana ani ucinana.
 * Na koniec wypisuje rozmyte podglądy do HERO_BLUR (lib/zdjecia.generated.ts).
 */
import { createRequire } from "node:module";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sharp = createRequire(path.join(ROOT, "package.json"))("sharp");

const SRC = path.join(ROOT, "_archiwum", "zdjecia", "hero", "rozowy-komplet-pc.webp");
const DIR = path.join(ROOT, "public", "zdjecia", "hero");
const NAZWA = "hero-rozowy-komplet";
const JAKOSC = 80;

const zrodlo = () => sharp(SRC);

/** Kanał przezroczystości z miękkimi krawędziami: osobna szerokość wygaszania przy każdej krawędzi (px). */
function maska(w, h, { lewa = 0, prawa = 0, gora = 0, dol = 0 }) {
  const rampa = (d, szer) => {
    if (szer <= 0) return 1;
    const t = Math.min(1, d / szer);
    return t * t * (3 - 2 * t);
  };
  const m = Buffer.alloc(w * h);
  for (let y = 0; y < h; y++) {
    const ay = rampa(y, gora) * rampa(h - 1 - y, dol);
    for (let x = 0; x < w; x++) m[y * w + x] = Math.round(255 * ay * rampa(x, lewa) * rampa(w - 1 - x, prawa));
  }
  return m;
}

async function podglad(plik) {
  const buf = await sharp(plik).resize(16, 16, { fit: "inside" }).blur(1.2).webp({ quality: 45 }).toBuffer();
  return `data:image/webp;base64,${buf.toString("base64")}`;
}

fs.mkdirSync(DIR, { recursive: true });
const { width: SW, height: SH } = await zrodlo().metadata();

/** Papier o naturalnej fakturze: lewa, pusta część kadru, powtórzona z odbiciem lustrzanym na całą szerokość. */
async function papier(w, h) {
  const pas = await zrodlo()
    .extract({ left: 0, top: 0, width: Math.round(SW * 0.4), height: SH })
    .removeAlpha()
    .resize({ height: h })
    .toBuffer({ resolveWithObject: true });
  const odbity = await sharp(pas.data).flop().toBuffer();
  const pw = pas.info.width;
  const kafle = [];
  for (let x = 0, i = 0; x < w; x += pw, i++) kafle.push({ input: i % 2 ? odbity : pas.data, left: x, top: 0 });
  const szer = kafle.length * pw;
  const pelny = await sharp({ create: { width: szer, height: h, channels: 3, background: "#b48e60" } })
    .composite(kafle)
    .png()
    .toBuffer();
  return sharp(pelny).extract({ left: 0, top: 0, width: w, height: h }).toBuffer();
}

// ---------- komputer ----------
// Cały kadr byłby za duży: karty „Wyróżniona praca” w prawym dolnym rogu hero zasłoniłyby dół pudełka
// i zawieszkę bransoletki. Dlatego kadr jest zmniejszony i dosunięty do prawego górnego rogu,
// a lewa i dolna część to ten sam papier (miękkie przejście).
{
  const W = 2400;
  const H = 1500;
  const SKALA = 0.76;
  const fw = Math.round(W * SKALA);
  const fh = Math.round(H * SKALA);
  const kadrZr = await zrodlo().resize(fw, fh, { fit: "cover", kernel: "lanczos3" }).removeAlpha().sharpen({ sigma: 0.5 }).toBuffer();
  const foto = await sharp(kadrZr)
    .joinChannel(maska(fw, fh, { lewa: 260, dol: 110 }), { raw: { width: fw, height: fh, channels: 1 } })
    .png()
    .toBuffer();
  const kadr = await sharp(await papier(W, H))
    .composite([{ input: foto, left: W - fw, top: 0 }])
    .toBuffer();
  await sharp(kadr).webp({ quality: JAKOSC }).toFile(path.join(DIR, `${NAZWA}-2400.webp`));
  await sharp(kadr).resize(1440).webp({ quality: JAKOSC }).toFile(path.join(DIR, `${NAZWA}-1440.webp`));
}

// ---------- telefon ----------
{
  const MW = 760;
  const MH = 1500;
  const POD_SPODEM = 150; // papier pod licznikiem slajdów

  // komplet: prawa część kadru (od lewej ścianki czerwonego pudełka do prawej krawędzi)
  const x0 = Math.round(SW * 0.44);
  // removeAlpha w osobnym kroku - w jednym łańcuchu sharp usunąłby też dołączoną maskę
  const wyciety = await zrodlo()
    .extract({ left: x0, top: 0, width: SW - x0, height: SH })
    .resize({ width: MW })
    .removeAlpha()
    .toBuffer({ resolveWithObject: true });
  const fh = wyciety.info.height;
  const fotoGora = MH - POD_SPODEM - fh;
  const foto = await sharp(wyciety.data)
    .joinChannel(maska(MW, fh, { gora: 120, dol: 70 }), { raw: { width: MW, height: fh, channels: 1 } })
    .png()
    .toBuffer();

  // papier: lewa, pusta część kadru (bez pudełek), w naturalnej fakturze
  const papierZrodlo = await zrodlo()
    .extract({ left: 0, top: 0, width: Math.round(SW * 0.4), height: SH })
    .toBuffer();
  const papier = await sharp(papierZrodlo).resize(MW, MH, { fit: "cover", position: "left" }).toBuffer();

  const kadr = await sharp(papier)
    .composite([{ input: foto, left: 0, top: fotoGora }])
    .toBuffer();
  await sharp(kadr).webp({ quality: JAKOSC }).toFile(path.join(DIR, `${NAZWA}-mobile.webp`));
  for (const w of [520, 680]) {
    await sharp(kadr).resize({ width: w }).webp({ quality: JAKOSC }).toFile(path.join(DIR, `${NAZWA}-mobile-${w}.webp`));
  }
}

console.log(
  JSON.stringify(
    {
      [NAZWA]: {
        wide: await podglad(path.join(DIR, `${NAZWA}-1440.webp`)),
        mobile: await podglad(path.join(DIR, `${NAZWA}-mobile.webp`)),
      },
    },
    null,
    2,
  ),
);
