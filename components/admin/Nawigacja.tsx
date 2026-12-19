"use client";

import { useEffect, useRef, useState } from "react";
import styles from "./Admin.module.css";

export type Zakladka = "zamowienia" | "wiadomosc" | "koszty" | "prace" | "kamienie" | "teksty" | "szablony" | "statystyki";

/** Kreski ikon 24×24; pierwsze cztery zakładki są na telefonie w dolnym pasku, reszta pod „Więcej”. */
const ZAKLADKI: { id: Zakladka; nazwa: string; ikona: string }[] = [
  { id: "zamowienia", nazwa: "Zamówienia", ikona: "M9 4h6v3H9zM9 5.5H6V21h12V5.5h-3M9 12h6M9 16h4" },
  { id: "wiadomosc", nazwa: "Wiadomość", ikona: "M21 3L10 14M21 3l-7 18-4-7-7-4z" },
  { id: "koszty", nazwa: "Koszty", ikona: "M4 7h15v12H4zM4 7l11-3v3M15 13h4" },
  { id: "statystyki", nazwa: "Statystyki", ikona: "M5 20v-7M12 20V4M19 20v-11" },
  { id: "prace", nazwa: "Prace", ikona: "M4 5h16v14H4zM4 16l5-5 4 4 3-3 4 4M15 9h.01" },
  { id: "kamienie", nazwa: "Kamienie", ikona: "M7 5h10l4 5-9 10L3 10zM3 10h18M9 10l3 10 3-10" },
  { id: "teksty", nazwa: "Teksty", ikona: "M5 6V4h14v2M12 4v16M9 20h6" },
  { id: "szablony", nazwa: "E-maile", ikona: "M3 6h18v13H3zM3 7l9 7 9-7" },
];
const NA_PASKU = 4;

const Ikona = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d={d} />
  </svg>
);

/** Na komputerze rząd zakładek w nagłówku, na telefonie pasek na dole ekranu, pod kciukiem. */
export function Nawigacja({ zakladka, onZmien, onWyloguj }: { zakladka: Zakladka; onZmien: (z: Zakladka) => void; onWyloguj: () => void }) {
  const [wiecej, setWiecej] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!wiecej) return;
    const zamknij = (e: Event) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setWiecej(false);
    };
    document.addEventListener("pointerdown", zamknij);
    document.addEventListener("keydown", zamknij);
    return () => {
      document.removeEventListener("pointerdown", zamknij);
      document.removeEventListener("keydown", zamknij);
    };
  }, [wiecej]);

  const przycisk = (z: (typeof ZAKLADKI)[number]) => (
    <button
      key={z.id}
      type="button"
      className={styles.tab}
      aria-current={zakladka === z.id ? "page" : undefined}
      onClick={() => {
        setWiecej(false);
        onZmien(z.id);
      }}
    >
      <Ikona d={z.ikona} />
      <span>{z.nazwa}</span>
    </button>
  );

  return (
    <nav ref={ref} className={styles.tabs} aria-label="Sekcje panelu">
      {ZAKLADKI.slice(0, NA_PASKU).map(przycisk)}
      <button
        type="button"
        className={`${styles.tab} ${styles.wiecej}`}
        aria-expanded={wiecej}
        aria-controls="panel-wiecej"
        data-tutaj={ZAKLADKI.slice(NA_PASKU).some((z) => z.id === zakladka) || undefined}
        onClick={() => setWiecej(!wiecej)}
      >
        <Ikona d="M4 7h16M4 12h16M4 17h16" />
        <span>Więcej</span>
      </button>
      <div id="panel-wiecej" className={styles.reszta} data-otwarte={wiecej || undefined}>
        {ZAKLADKI.slice(NA_PASKU).map(przycisk)}
        <button type="button" className={`${styles.tab} ${styles.wylogujMenu}`} onClick={onWyloguj}>
          <Ikona d="M10 4H5v16h5M14 8l4 4-4 4M18 12H9" />
          <span>Wyloguj</span>
        </button>
      </div>
    </nav>
  );
}
