/**
 * Zawieszki do kreatora biżuterii (/kreator): przycięcie do kształtu i mały WebP z przezroczystością.
 * Oryginałów nie zmienia.
 *
 *   node scripts/przygotuj-zawieszki.mjs ["folder ze zdjęciami"]
 *
 * Nowa zawieszka: dopisz plik do ZAWIESZKI (slug i środek kółka w pikselach zdjęcia), uruchom skrypt,
 * a wypisaną linijkę dodaj do ZAWIESZKI w config/kreator-kamienie.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ZRODLO = process.argv[2] ?? "E:/MOJE PRACE/GRAFIKA/Firmy/O; Basia Jakim/10_WWW/Zdjecia";
const CEL = path.join(ROOT, "public", "kreator", "zawieszki");
const WYSOKOSC = 420;

/** kolko - przez ten punkt przechodzi nić; dorysuj - poprawka kształtu (SVG we współrzędnych zdjęcia). */
const ZAWIESZKI = {
  "34cba819-65a5-489d-8c83-625cf941ed80": { slug: "wisienki", kolko: [584, 184] },
  "4321bbcc-3126-499e-89ae-eaac94bdcb3a": { slug: "pomarancza", kolko: [581, 200] },
  "c637b32e-1150-4b8f-83bc-174906c99dbf": { slug: "cytrynka", kolko: [507, 188] },
  "d645082d-41d0-4c75-9d68-b75ca1911f8d": { slug: "truskawka", kolko: [550, 255] },
  // na zdjęciu sierp nie jest połączony z kółkiem - dorysowuję dwa cienkie łańcuszki
  "cec6b18c-a72c-4984-ab88-42daafb1471f": {
    slug: "zloty-polksiezyc",
    kolko: [654, 215],
    dorysuj: ["M632 478Q480 560 376 474", "M676 478Q830 560 944 474"],
  },
  "c541091a-4839-4a41-8ceb-cb9bce1ee897": { slug: "czarny-polksiezyc", kolko: [585, 217] },
};

const lancuszek = (d) =>
  `<path d="${d}" stroke="#7d551c" stroke-width="15"/><path d="${d}" stroke="#d9ac55" stroke-width="10"/>` +
  `<path d="${d}" stroke="#fff0c4" stroke-width="5" stroke-dasharray="7 11"/>`;

fs.mkdirSync(CEL, { recursive: true });
for (const [plik, { slug, kolko, dorysuj }] of Object.entries(ZAWIESZKI)) {
  const zrodlo = ["png", "webp"].map((r) => path.join(ZRODLO, `${plik}.${r}`)).find((f) => fs.existsSync(f));
  if (!zrodlo) {
    console.warn(`  pominięta ${slug}: brak pliku ${plik}`);
    continue;
  }
  const { width, height } = await sharp(zrodlo).metadata();
  const pelna = dorysuj
    ? await sharp(zrodlo)
        .composite([
          {
            input: Buffer.from(
              `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" fill="none" stroke-linecap="round">${dorysuj.map(lancuszek).join("")}</svg>`,
            ),
            blend: "dest-over",
          },
        ])
        .png()
        .toBuffer()
    : await sharp(zrodlo).png().toBuffer();

  // ramka z wyraźnie widocznych pikseli (zdjęcia mają w tle ledwo widoczny pył)
  const { data } = await sharp(pelna).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  let [x0, y0, x1, y1] = [width, height, 0, 0];
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++)
      if (data[(y * width + x) * 4 + 3] > 60) {
        [x0, x1] = [Math.min(x0, x), Math.max(x1, x)];
        [y0, y1] = [Math.min(y0, y), Math.max(y1, y)];
      }
  const [w, h] = [x1 - x0 + 1, y1 - y0 + 1];
  const { size } = await sharp(pelna)
    .extract({ left: x0, top: y0, width: w, height: h })
    .resize({ height: WYSOKOSC, kernel: "lanczos3" })
    .webp({ quality: 88, alphaQuality: 95, effort: 6 })
    .toFile(path.join(CEL, `${slug}.webp`));
  const ulamek = (v) => v.toFixed(3);
  console.log(
    `  ${slug}.webp ${(size / 1024).toFixed(1)} kB  proporcje: ${ulamek(w / h)}, kolko: [${ulamek((kolko[0] - x0) / w)}, ${ulamek((kolko[1] - y0) / h)}]`,
  );
}
