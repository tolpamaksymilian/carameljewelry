import { TOGGLE, type Metal } from "@/lib/kreator";

/** Zapięcie z przodu: kółko i przełożona przez nie poprzeczka - wspólne dla podglądu na manekinie i na kartce. */

/** Cień, kolor i połysk „rurki” metalu. */
export const METAL: Record<Metal, [string, string, string]> = {
  zloto: ["#86591f", "#d2a456", "#fdeec6"],
  srebro: ["#666d75", "#bfc5cb", "#ffffff"],
};

type XY = readonly [number, number];
/** Kawałek drutu: kolejne punkty i grubość w mm. */
export type Drut = { punkty: XY[]; mm: number };

/** Owal o środku w (x, y), wydłużony w kierunku `kat`. */
const owal = (x: number, y: number, dl: number, szer: number, kat = 0): XY[] => {
  const [c, s] = [Math.cos(kat), Math.sin(kat)];
  return Array.from({ length: 41 }, (_, i) => {
    const a = (i / 40) * 2 * Math.PI;
    const [u, v] = [dl * Math.cos(a), szer * Math.sin(a)];
    return [x + u * c - v * s, y + u * s + v * c] as const;
  });
};

/**
 * Kolejne druty od spodu, w mm od środka między końcami nici (y w dół). `lewy` i `prawy` to te końce:
 * lewy trzyma kółko, a prawy poprzeczkę, która układa się w poprzek tego, jak ciągnie ją nić.
 */
export function drutyToggla(lewy: XY, prawy: XY): Drut[] {
  const { r, nizej } = TOGGLE;
  const kierunek = ([x, y]: XY): [number, number, number] => {
    const [dx, dy] = [x, y - nizej];
    const d = Math.hypot(dx, dy) || 1;
    return [dx / d, dy / d, d];
  };
  const [lx, ly, ld] = kierunek(lewy);
  const [px, py, pd] = kierunek(prawy);
  const wTym = (ux: number, uy: number, d: number): XY => [ux * d, nizej + uy * d];
  const ogniwo = (ux: number, uy: number, od: number, do_: number, szer: number): Drut => ({
    punkty: owal(...wTym(ux, uy, (od + do_) / 2), Math.abs(do_ - od) / 2, szer, Math.atan2(uy, ux)),
    mm: 0.75,
  });
  const SRODEK = 2.1; // poprzeczka opiera się o kółko od strony, w którą ciągnie ją nić
  const BELKA = 9.6;
  const b = wTym(px, py, SRODEK);
  const zakonczenie = (ux: number, uy: number, d: number): Drut => ({ punkty: [wTym(ux, uy, d - 0.3), wTym(ux, uy, d + 0.5)], mm: 2.2 });
  return [
    ogniwo(px, py, SRODEK - 0.4, (SRODEK + pd) / 2 + 0.4, 1.05),
    { punkty: owal(0, nizej, r, r), mm: 1.55 },
    ogniwo(px, py, (SRODEK + pd) / 2 - 0.4, pd, 1.05),
    ogniwo(lx, ly, r - 0.7, ld, 1.2),
    { punkty: [[b[0] + py * BELKA, b[1] - px * BELKA], [b[0] - py * BELKA, b[1] + px * BELKA]], mm: 1.9 },
    ogniwo(px, py, SRODEK - 1.3, SRODEK + 1.3, 0.8),
    zakonczenie(lx, ly, ld),
    zakonczenie(px, py, pd),
  ];
}

/** Zapięcie z tyłu: karabińczyk z języczkiem i kółko między końcami nici w x1 i x2 (mm). */
export function drutyZapiecia(x1: number, x2: number): Drut[] {
  // szerszy z jednej strony, jak prawdziwy karabińczyk
  const oczko = (cx: number, rx: number, ry: number): XY[] =>
    owal(cx, 0, rx, ry).map(([x, y]) => [x, y * (1 - (0.14 * (x - cx)) / rx)] as const);
  const prosta = (a: number, b: number): XY[] => [[a, 0], [b, 0]];
  return [
    { punkty: prosta(x1 - 0.2, -7.9), mm: 1 },
    { punkty: prosta(8, x2 + 0.2), mm: 1 },
    { punkty: oczko(5.7, 2.4, 2.4), mm: 0.9 },
    { punkty: oczko(-6.5, 1.5, 1.5), mm: 0.8 },
    { punkty: oczko(-0.6, 4.3, 2.9), mm: 1.45 },
    { punkty: prosta(x1 - 0.5, x1 + 0.1), mm: 2.3 },
    { punkty: prosta(x2 - 0.1, x2 + 0.5), mm: 2.3 },
  ];
}

/** Metalowy drut: ciemny brzeg, kolor i połysk od światła z lewej góry. k - px na mm. */
export function rysujDrut(ctx: CanvasRenderingContext2D, punkty: { x: number; y: number }[], mm: number, k: number, metal: Metal) {
  const [ciemny, sredni, jasny] = METAL[metal];
  for (const [kolor, ile, dx, dy] of [
    [ciemny, 1, 0, 0],
    [sredni, 0.72, -0.04, -0.08],
    [jasny, 0.24, -0.1, -0.2],
  ] as const) {
    ctx.beginPath();
    for (const p of punkty) ctx.lineTo(p.x + dx * mm * k, p.y + dy * mm * k);
    ctx.lineWidth = Math.max(0.5, ile * mm * k);
    ctx.strokeStyle = kolor;
    ctx.stroke();
  }
}
