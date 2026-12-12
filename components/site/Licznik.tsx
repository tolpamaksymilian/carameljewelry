"use client";

import { usePathname } from "next/navigation";
import { useEffect } from "react";

/**
 * Licznik odwiedzin bez ciasteczek: każda odsłona to jeden wiersz w Supabase (public.wizyty),
 * zapisywany funkcją zapisz_wizyte(). Nic nie zapisuję w przeglądarce i nie wysyłam adresu IP
 * ani identyfikatora osoby - tylko ścieżkę, źródło wejścia i rodzaj urządzenia.
 *
 * „Wejście” (wizyta) = pierwsza strona po przyjściu spoza strony; przejścia między podstronami
 * i odświeżenia liczą się tylko jako odsłony.
 *
 * Nie liczę: localhost i podglądów Netlify (tylko carameljewelry.pl), botów oraz przeglądarki,
 * w której ktoś jest zalogowany w panelu /admin (własne wizyty nie zawyżają ruchu).
 */
const URL_BAZY = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  .replace(/\/+$/, "")
  .replace(/\/(rest|auth|storage)\/v1$/, "");
const KLUCZ = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();
const DOMENA = "carameljewelry.pl";

const BOT = /bot|crawl|spider|slurp|lighthouse|headless|preview|facebookexternalhit|embedly|pingdom|monitor/i;

function zrodloWejscia(): string {
  const utm = new URLSearchParams(window.location.search).get("utm_source")?.toLowerCase() ?? "";
  const ref = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : "";
  const s = `${utm} ${ref}`;
  if (/instagram|\big\b/.test(s)) return "instagram";
  if (/facebook|\bfb\b|fb\.me|messenger/.test(s)) return "facebook";
  if (/google\./.test(s) || utm === "google") return "google";
  if (/bing\./.test(s) || utm === "bing") return "bing";
  if (/pinterest|pin\.it/.test(s)) return "pinterest";
  if (/tiktok/.test(s)) return "tiktok";
  return s.trim() ? "inne" : "bezpośrednie";
}

function urzadzenie(): "telefon" | "tablet" | "komputer" {
  const dotyk = window.matchMedia("(pointer: coarse)").matches;
  const krotszy = Math.min(window.screen.width, window.screen.height);
  if (dotyk && krotszy < 600) return "telefon";
  if (dotyk) return "tablet";
  return "komputer";
}

function zalogowanyWPanelu(): boolean {
  try {
    return Boolean(localStorage.getItem("caramel-admin-auth"));
  } catch {
    return false;
  }
}

function moznaLiczyc(): boolean {
  if (!URL_BAZY || !KLUCZ) return false;
  const host = window.location.hostname;
  if (host !== DOMENA && !host.endsWith(`.${DOMENA}`)) return false;
  if (navigator.webdriver || BOT.test(navigator.userAgent)) return false;
  return !zalogowanyWPanelu();
}

function wyslij(sciezka: string, wejscie: boolean, zrodlo: string) {
  void fetch(`${URL_BAZY}/rest/v1/rpc/zapisz_wizyte`, {
    method: "POST",
    keepalive: true,
    headers: {
      "Content-Type": "application/json",
      apikey: KLUCZ!,
      Authorization: `Bearer ${KLUCZ}`,
    },
    body: JSON.stringify({
      p_sciezka: sciezka,
      p_wejscie: wejscie,
      p_zrodlo: zrodlo,
      p_urzadzenie: urzadzenie(),
    }),
  }).catch(() => {
    // licznik nigdy nie przeszkadza w oglądaniu strony
  });
}

/** Pierwsza odsłona po załadowaniu strony (kolejne to przejścia między podstronami bez przeładowania). */
let pierwszaOdslona = true;

function zapiszOdslone(sciezka: string) {
  let wejscie = false;
  let zrodlo = "bezpośrednie";
  if (pierwszaOdslona) {
    pierwszaOdslona = false;
    const nawigacja = performance.getEntriesByType("navigation")[0] as PerformanceNavigationTiming | undefined;
    const odswiezenie = nawigacja?.type === "reload" || nawigacja?.type === "back_forward";
    const zWlasnejStrony = document.referrer ? new URL(document.referrer).hostname.endsWith(DOMENA) : false;
    wejscie = !odswiezenie && !zWlasnejStrony;
    zrodlo = zrodloWejscia();
  }
  wyslij(sciezka, wejscie, zrodlo);
}

export function Licznik() {
  const sciezka = usePathname();

  useEffect(() => {
    if (!moznaLiczyc()) return;
    const s = (sciezka || "/").replace(/\/+$/, "") || "/";
    // chwilę po wyświetleniu strony, żeby nie konkurować z treścią
    const t = window.setTimeout(() => zapiszOdslone(s), 1200);
    return () => window.clearTimeout(t);
  }, [sciezka]);

  return null;
}
