/**
 * Czytelne nazwy do statystyk wizyt (panel → Statystyki). Te same nazwy stron i źródeł
 * ma funkcja raportu e-mail (supabase/functions/raport-wizyt) - zmieniaj w obu miejscach.
 */
import { STONES } from "./stones";

const STRONY: Record<string, string> = {
  "/": "Strona główna",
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
