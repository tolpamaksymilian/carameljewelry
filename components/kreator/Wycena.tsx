"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import ui from "@/components/site/ui.module.css";
import { nbsp } from "@/lib/typografia";
import styles from "./Kreator.module.css";
import { rozwiaz } from "./zagadka";

const URL_BAZY = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim()
  .replace(/\/+$/, "")
  .replace(/\/(rest|auth|storage)\/v1$/, "");
const KLUCZ = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

async function rpc(funkcja: string, dane: object): Promise<string> {
  const odpowiedz = await fetch(`${URL_BAZY}/rest/v1/rpc/${funkcja}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: KLUCZ!, Authorization: `Bearer ${KLUCZ}` },
    body: JSON.stringify(dane),
  });
  if (!odpowiedz.ok) throw new Error(`${funkcja}: ${odpowiedz.status}`);
  return (await odpowiedz.json()) as string;
}

/** Bilet z bazy i rozwiązana zagadka; kiedy - bo baza nie przyjmuje biletu młodszego niż 4 sekundy. */
type Przepustka = { bilet: string; liczba: number; kiedy: number };
async function przepustka(): Promise<Przepustka> {
  const bilet = await rpc("wycena_bilet", {});
  const kiedy = performance.now();
  return { bilet, liczba: await rozwiaz(bilet), kiedy };
}
const CZEKAJ = 4500;
const WAZNA = 100 * 60 * 1000;

/** Co mówię, gdy baza nie przyjmie prośby (kody z funkcji zapytaj_o_wycene). */
const BLEDY: Record<string, string> = {
  dane: "Sprawdź wpisane dane: potrzebuję imienia oraz poprawnego e-maila albo numeru telefonu.",
  linki: "W wiadomości nie może być linków. Projekt z kreatora dołącza się sam.",
  limit: "To już kilka próśb z rzędu. Spróbuj jutro albo napisz do mnie na Instagramie.",
};
const BLAD = "Nie udało się wysłać. Spróbuj ponownie za chwilę albo napisz do mnie na Instagramie.";

type Stan = "" | "wysyla" | "wyslane";

/** Prośba o wycenę projektu z kreatora: trafia do panelu /admin, zakładka Zamówienia → Prośby o wycenę. */
export function Wycena({ link, opis }: { link: string; opis: string }) {
  const [stan, setStan] = useState<Stan>("");
  const [blad, setBlad] = useState("");
  const gotowa = useRef<{ p: Promise<Przepustka>; od: number } | null>(null);

  /** Zaczyna liczyć przy pierwszym dotknięciu formularza, więc przy wysyłce zwykle nie trzeba już czekać. */
  const przygotuj = () => {
    if (!gotowa.current || performance.now() - gotowa.current.od > WAZNA) {
      const p = przepustka();
      p.catch(() => (gotowa.current = null));
      gotowa.current = { p, od: performance.now() };
    }
    return gotowa.current.p;
  };

  async function wyslij(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (stan === "wysyla") return;
    const formularz = e.currentTarget;
    const pola = Object.fromEntries([...new FormData(formularz)].map(([k, v]) => [k, String(v).trim()]));
    if (!pola.email && !pola.telefon) {
      setBlad("Podaj e-mail albo telefon - inaczej nie mam jak odpowiedzieć.");
      formularz.querySelector<HTMLInputElement>("[name=email]")?.focus();
      return;
    }
    setBlad("");
    setStan("wysyla");
    try {
      let wynik = "bilet";
      // bilet mógł wygasnąć albo zostać już użyty - wtedy biorę nowy
      for (let proba = 0; proba < 2 && (wynik === "bilet" || wynik === "szybko"); proba++) {
        const { bilet, liczba, kiedy } = await przygotuj();
        await new Promise((r) => setTimeout(r, Math.max(0, CZEKAJ - (performance.now() - kiedy))));
        wynik = await rpc("zapytaj_o_wycene", { p_bilet: bilet, p_liczba: liczba, p_dane: { ...pola, projekt: `?${link}`, opis } });
        if (wynik === "bilet" || wynik === "ok") gotowa.current = null;
      }
      if (wynik === "ok") {
        formularz.reset();
        setStan("wyslane");
        return;
      }
      setBlad(BLEDY[wynik] ?? BLAD);
    } catch {
      setBlad(BLAD);
    }
    setStan("");
  }

  return (
    <section className={`${ui.card} ${styles.karta}`} aria-labelledby="kr-wycena">
      <div className={styles.naglowek}>
        <h2 id="kr-wycena" className={ui.cardTitle}>
          Zapytaj o{" "}wycenę
        </h2>
      </div>
      {!URL_BAZY || !KLUCZ ? (
        <p className={styles.uwaga}>
          Skopiuj link do projektu i <Link href="/kontakt">napisz do{" "}mnie</Link>.
        </p>
      ) : stan === "wyslane" ? (
        <>
          <p role="status">{nbsp("Dziękuję, mam Twój projekt. Odezwę się z wyceną.")}</p>
          <button type="button" className={styles.tekstowy} onClick={() => setStan("")}>
            Wyślij kolejny projekt
          </button>
        </>
      ) : (
        <form className={styles.formularz} onSubmit={wyslij} onFocus={() => void przygotuj().catch(() => undefined)}>
          <p className={styles.uwaga}>{nbsp("Twój projekt z kreatora dołączy się sam. Prośba o wycenę do niczego nie zobowiązuje.")}</p>
          <label>
            Imię
            <input name="imie" required maxLength={100} autoComplete="given-name" />
          </label>
          <div className={styles.dwa}>
            <label>
              E-mail
              <input name="email" type="email" maxLength={200} autoComplete="email" inputMode="email" />
            </label>
            <label>
              Telefon
              <input
                name="telefon"
                type="tel"
                maxLength={20}
                autoComplete="tel"
                pattern="\+?[0-9 \(\)\-]{7,20}"
                title="Numer telefonu, np. 600 100 200"
              />
            </label>
          </div>
          <p className={styles.uwaga}>Wystarczy e-mail albo telefon.</p>
          <label>
            Wiadomość (nieobowiązkowo)
            <textarea name="wiadomosc" rows={3} maxLength={2000} placeholder="np. na kiedy, na jaką okazję" />
          </label>
          {/* pułapka na boty: ludzie tego pola nie widzą */}
          <label className={styles.pulapka} aria-hidden="true">
            Strona www
            <input name="strona_www" tabIndex={-1} autoComplete="off" />
          </label>
          {blad && (
            <p className={styles.blad} role="alert">
              {nbsp(blad)}
            </p>
          )}
          <button type="submit" className={ui.pill} aria-disabled={stan === "wysyla"}>
            {stan === "wysyla" ? "Wysyłam..." : "Wyślij prośbę o wycenę"}
          </button>
          <p className={styles.uwaga}>{nbsp("Twoje dane wykorzystam tylko po to, żeby odpowiedzieć na tę prośbę.")}</p>
        </form>
      )}
    </section>
  );
}
