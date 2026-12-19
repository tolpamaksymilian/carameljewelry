/**
 * Czytelne nazwy do statystyk wizyt (panel → Statystyki). Te same nazwy stron i źródeł
 * ma funkcja raportu e-mail (supabase/functions/raport-wizyt) - zmieniaj w obu miejscach.
 */
import { STONES } from "./stones";

const STRONY: Record<string, string> = {
  "/": "Strona główna",
  "/kreator": "Kreator",
  "/prace": "Moje prace",
  "/pracownia": "Moja pracownia",
  "/moc-kamieni": "Moc kamieni",
  "/pielegnacja": "Pielęgnacja",
  "/kontakt": "Napisz do mnie",
};

export function nazwaStrony(sciezka: string): string {
  if (STRONY[sciezka]) return STRONY[sciezka];
  const kamien = sciezka.match(/^\/moc-kamieni\/([a-z0-9-]+)$/)?.[1];
  if (kamien) return `Kamień: ${STONES.find((s) => s.slug === kamien)?.name ?? kamien}`;
  return sciezka;
}

export const ZRODLA: Record<string, string> = {
  bezpośrednie: "Bezpośrednio",
  instagram: "Instagram",
  facebook: "Facebook",
  google: "Google",
  bing: "Bing",
  pinterest: "Pinterest",
  tiktok: "TikTok",
  inne: "Inne strony",
};

export const URZADZENIA: Record<string, string> = {
  telefon: "Telefon",
  tablet: "Tablet",
  komputer: "Komputer",
};

export type DzienWizyt = { dzien: string; wizyty: number; odslony: number };
export type DaneWizyt = {
  dni: DzienWizyt[];
  strony: { sciezka: string; odslony: number }[];
  zrodla: { zrodlo: string; wizyty: number }[];
  urzadzenia: { urzadzenie: string; wizyty: number }[];
  dzis?: string;
};

/** „2026-12-12” → „12.12” / „sobota, 12 grudnia”. */
export const krotkaData = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}`;
export const pelnaData = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("pl-PL", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

export const liczba = (n: number) => n.toLocaleString("pl-PL");

/** Odmiana po liczbie: 1 wizyta, 3 wizyty, 5 wizyt. */
export const odmiana = (n: number, [jeden, kilka, wiele]: [string, string, string]) => {
  if (n === 1) return jeden;
  const r10 = n % 10;
  const r100 = n % 100;
  return r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14) ? kilka : wiele;
};

/** Ładna górna granica osi (z całkowitą połową): 1, 2, 3, 4, 6, 8 × 10^n. */
export function gornaGranica(max: number) {
  if (max <= 4) return 4;
  const p = 10 ** Math.floor(Math.log10(max));
  for (const k of [1, 2, 3, 4, 6, 8, 10]) if (k * p >= max) return k * p;
  return 10 * p;
}
