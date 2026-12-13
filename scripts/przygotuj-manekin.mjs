/**
 * Manekin do kreatora (/kreator): z jednego zdjęcia (szyja, dłoń) robi teksturę i głębokość bryły,
 * dzięki którym manekina można obracać. Oryginałów nie zmienia.
 *
 *   node scripts/przygotuj-manekin.mjs ["folder ze zdjęciami"]
 *
 * Wynik:
 * - public/kreator/manekin/*.webp - u góry kolor (rozlany poza krawędź, bez obwódek), u dołu maska kształtu,
 * - lib/manekin-glebia.ts - kwadrat głębokości w mm co kilka milimetrów (patrz glebokosc() w lib/manekin.ts).
 *
 * Po podmianie zdjęcia trzeba poprawić skalę, najwieksza (głębokość) i punkty krawędzi w lib/manekin.ts.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ZRODLO = process.argv[2] ?? "E:/MOJE PRACE/GRAFIKA/Firmy/O; Basia Jakim/10_WWW/MANEKIN";
const CEL = path.join(ROOT, "public", "kreator", "manekin");

/** skala: px na mm (ta sama co w lib/manekin.ts), krok: siatka głębokości w mm, najwieksza: [wysokość px, głębokość mm]. */
const ZDJECIA = [
  {
    plik: "6e97453c-71c2-4ef8-af54-de3e438cef20 (1).png",
    nazwa: "szyja",
    typ: "naszyjnik",
    skala: 3.35,
    krok: 4,
    najwieksza: [
      [0, 62],
      [400, 60],
      [540, 55],
      [700, 54],
      [880, 57],
      [1050, 68],
      [1250, 78],
      [1380, 80],
    ],
  },
  {
    plik: "daw.png",
    nazwa: "dlon",
    typ: "bransoletka",
    skala: 3.9,
    krok: 3,
    najwieksza: [
      [0, 10],
      [500, 17],
      [700, 21],
      [860, 23],
      [1000, 27],
      [1120, 34],
      [1210, 60],
      [1312, 70],
    ],
  },
];

const zTabeli = (tabela, v) => {
  const i = tabela.findIndex(([od]) => od > v);
  if (i < 0) return tabela.at(-1)[1];
  if (i === 0) return tabela[0][1];
  const [a, b] = [tabela[i - 1], tabela[i]];
  return a[1] + ((b[1] - a[1]) * (v - a[0])) / (b[0] - a[0]);
};

/** Rozmycie w jednym kanale (trzy przejścia średniej ruchomej ≈ Gauss). */
function rozmyj(dane, w, h, r) {
  let a = dane;
  for (let n = 0; n < 3; n++)
    for (const [dl, il, krok, skok] of [
      [w, h, 1, w],
      [h, w, w, 1],
    ]) {
      const b = new Float32Array(a.length);
      for (let j = 0; j < il; j++) {
        const o = j * skok;
        let s = 0;
        for (let i = -r; i <= r; i++) s += a[o + Math.min(dl - 1, Math.max(0, i)) * krok];
        for (let i = 0; i < dl; i++) {
          b[o + i * krok] = s / (2 * r + 1);
          s += a[o + Math.min(dl - 1, i + r + 1) * krok] - a[o + Math.max(0, i - r) * krok];
        }
      }
      a = b;
    }
  return a;
}

fs.mkdirSync(CEL, { recursive: true });
const glebie = [];
for (const { plik, nazwa, typ, skala, krok, najwieksza } of ZDJECIA) {
  const { data, info } = await sharp(path.join(ZRODLO, plik)).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const { width: w, height: h } = info;
  const n = w * h;
  const alfa = new Float32Array(n);
  for (let i = 0; i < n; i++) alfa[i] = data[i * 4 + 3] / 255;

  // ---------- kolor: wnętrze wygładzone z ziarna, a brzeg wypełniony kolorem spod krawędzi ----------
  const blisko = rozmyj(alfa, w, h, 2);
  const wnetrze = Float32Array.from(blisko, (v) => (v > 0.985 ? 1 : 0));
  const kolor = Buffer.alloc(w * h * 2 * 3);
  const warstwy = [2, 6, 18, 60, 200].map((r) => ({ r, waga: rozmyj(wnetrze, w, h, r) }));
  for (let k = 0; k < 3; k++) {
    const kanal = new Float32Array(n);
    for (let i = 0; i < n; i++) kanal[i] = data[i * 4 + k] * wnetrze[i];
    const gladki = rozmyj(kanal, w, h, 1);
    const wagaGladka = rozmyj(wnetrze, w, h, 1);
    const poza = warstwy.map(({ r, waga }) => ({ waga, v: rozmyj(kanal, w, h, r) }));
    for (let i = 0; i < n; i++) {
      let v;
      if (wnetrze[i]) v = (gladki[i] / wagaGladka[i]) * 0.8 + kanal[i] * 0.2;
      else {
        const p = poza.find(({ waga }) => waga[i] > 0.004);
        v = p ? p.v[i] / p.waga[i] : 200;
      }
      kolor[i * 3 + k] = Math.max(0, Math.min(255, Math.round(v)));
    }
  }
  for (let i = 0; i < n; i++) kolor.fill(Math.round(alfa[i] * 255), (n + i) * 3, (n + i) * 3 + 3);
  const out = await sharp(kolor, { raw: { width: w, height: h * 2, channels: 3 } })
    .webp({ quality: 86, effort: 6 })
    .toFile(path.join(CEL, `${nazwa}.webp`));

  // ---------- głębokość: nadmuchanie kształtu (∇²q = -2, na krawędzi 0), więc walec wychodzi okrągły ----------
  const G = 2; // mm
  const [gw, gh] = [Math.ceil(w / skala / G) + 1, Math.ceil(h / skala / G) + 1];
  const pole = new Uint8Array(gw * gh);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const [px, py] = [Math.min(w - 1, Math.round(x * G * skala)), Math.min(h - 1, Math.round(y * G * skala))];
      pole[y * gw + x] = alfa[py * w + px] > 0.5 ? 1 : 0;
    }
  const q = new Float32Array(gw * gh);
  for (let it = 0; it < 6000; it++)
    for (let y = 0; y < gh; y++)
      for (let x = (y + it) % 2; x < gw; x += 2) {
        const i = y * gw + x;
        if (!pole[i]) continue;
        const l = x ? q[i - 1] : 0;
        const p = x < gw - 1 ? q[i + 1] : 0;
        const g = y ? q[i - gw] : 0;
        // dół zdjęcia to płaska podstawa, a nie zaokrąglenie
        const d = y < gh - 1 && pole[i + gw] ? q[i + gw] : y > gh - 8 ? q[i] : 0;
        q[i] += 1.9 * ((l + p + g + d + 2 * G * G) / 4 - q[i]);
      }
  // najbliższa krawędź po stronie zewnętrznej: ujemne wartości, żeby zero wypadało dokładnie na obrysie
  const gotowe = new Float32Array(gw * gh);
  for (let y = 0; y < gh; y++)
    for (let x = 0; x < gw; x++) {
      const i = y * gw + x;
      if (pole[i]) {
        const z = Math.sqrt(Math.max(0, q[i]));
        const max = zTabeli(najwieksza, y * G * skala);
        gotowe[i] = (z / (1 + (z / max) ** 4) ** 0.25) ** 2;
      } else {
        let d = 99;
        for (let dy = -6; dy <= 6; dy++)
          for (let dx = -6; dx <= 6; dx++) {
            const [a, b] = [x + dx, y + dy];
            if (a >= 0 && b >= 0 && a < gw && b < gh && pole[b * gw + a]) d = Math.min(d, Math.hypot(dx, dy));
          }
        gotowe[i] = -Math.min(d, 7) * G * 45;
      }
    }
  const miekkie = rozmyj(gotowe, gw, gh, 1);
  const [kw, kh] = [Math.ceil(w / skala / krok) + 1, Math.ceil(h / skala / krok) + 1];
  const siatka = new Int16Array(kw * kh);
  for (let y = 0; y < kh; y++)
    for (let x = 0; x < kw; x++) {
      const [fx, fy] = [Math.min(gw - 1.001, (x * krok) / G), Math.min(gh - 1.001, (y * krok) / G)];
      const [x0, y0] = [Math.floor(fx), Math.floor(fy)];
      const g = (a, b) => miekkie[b * gw + a];
      const [tx, ty] = [fx - x0, fy - y0];
      siatka[y * kw + x] = Math.round(
        (g(x0, y0) * (1 - tx) + g(x0 + 1, y0) * tx) * (1 - ty) + (g(x0, y0 + 1) * (1 - tx) + g(x0 + 1, y0 + 1) * tx) * ty,
      );
    }
  glebie.push(
    `  ${typ}: {\n    w: ${kw},\n    h: ${kh},\n    krok: ${krok},\n    dane: "${Buffer.from(siatka.buffer).toString("base64")}",\n  },`,
  );
  console.log(`${nazwa}.webp ${out.width}x${out.height} ${(out.size / 1024).toFixed(0)} kB, głębokość ${kw}x${kh}`);
}
fs.writeFileSync(
  path.join(ROOT, "lib", "manekin-glebia.ts"),
  `/** Wygenerowane przez scripts/przygotuj-manekin.mjs - nie edytować. Kwadrat głębokości (mm²) w siatce, Int16 w base64. */\nexport const GLEBIA = {\n${glebie.join("\n")}\n} as const;\n`,
);
