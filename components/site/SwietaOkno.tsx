"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import { ArrowUpRightIcon, CloseIcon } from "@/components/icons";
import ui from "./ui.module.css";
import styles from "./Swieta.module.css";

type Props = {
  /** Ostatni dzień pokazywania (RRRR-MM-DD, czas polski). */
  doDnia: string;
  zdjecie: ReactNode;
  nadtytul: string;
  tytul: ReactNode;
  tekst: string;
  dopisek: string;
};

const OPOZNIENIE = 1200;
const CZAS_ZAMYKANIA = 260;

/**
 * Okno komunikatu (natywny <dialog>: fokus zostaje w oknie, Esc zamyka, fokus wraca na stronę).
 * Pokazuje się chwilę po wejściu, tylko do podanego dnia i tylko dopóki ktoś go nie zamknie.
 */
export function SwietaOkno({ doDnia, zdjecie, nadtytul, tytul, tekst, dopisek }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const klucz = `caramel-swieta-${doDnia}`;

  useEffect(() => {
    // koniec dnia „do” w Polsce (zimą UTC+1)
    if (Date.now() > new Date(`${doDnia}T23:59:59+01:00`).getTime()) return;
    try {
      if (localStorage.getItem(klucz)) return;
    } catch {
      // bez dostępu do pamięci przeglądarki pokazuję okno normalnie
    }
    const timer = window.setTimeout(() => {
      const okno = ref.current;
      if (!okno || okno.open || document.querySelector("dialog[open], [role='dialog'][aria-modal='true']")) return;
      okno.showModal();
    }, OPOZNIENIE);
    return () => window.clearTimeout(timer);
  }, [doDnia, klucz]);

  function zamknij() {
    const okno = ref.current;
    try {
      localStorage.setItem(klucz, "zamkniete");
    } catch {
      // trudno - okno pojawi się przy następnej wizycie
    }
    if (!okno?.open || okno.dataset.zamyka) return;
    okno.dataset.zamyka = "";
    window.setTimeout(() => {
      okno.close();
      delete okno.dataset.zamyka;
    }, CZAS_ZAMYKANIA);
  }

  return (
    <dialog
      ref={ref}
      className={styles.okno}
      aria-labelledby="swieta-tytul"
      aria-describedby="swieta-tekst"
      onCancel={(e) => {
        e.preventDefault();
        zamknij();
      }}
      onClick={(e) => {
        // klik w tło za oknem
        if (e.target === e.currentTarget) zamknij();
      }}
    >
      <div className={styles.uklad}>
        <button type="button" className={`${ui.round} ${styles.zamknij}`} aria-label="Zamknij komunikat" onClick={zamknij}>
          <CloseIcon />
        </button>

        <div className={styles.foto}>{zdjecie}</div>

        <div className={styles.tresc}>
          <p className={`${ui.eyebrow} ${styles.nadtytul}`}>
            <Gwiazdka />
            {nadtytul}
          </p>
          <h2 id="swieta-tytul" className={styles.tytul}>
            {tytul}
          </h2>
          <p id="swieta-tekst" className={styles.tekst}>
            {tekst}
          </p>
          {dopisek && (
            <p className={styles.dopisek}>
              <Klepsydra />
              {dopisek}
            </p>
          )}
          <div className={styles.przyciski}>
            <Link href="/kontakt" className={ui.pill} onClick={zamknij}>
              Napisz do mnie
              <ArrowUpRightIcon />
            </Link>
            <Link href="/prace" className={`${ui.pill} ${ui.pillOutline}`} onClick={zamknij}>
              Wybierz prezent
            </Link>
          </div>
        </div>
      </div>
    </dialog>
  );
}

function Gwiazdka() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.gwiazdka}>
      <path d="M12 2.5c.5 4.6 2.4 6.9 6.9 7.5-4.5.6-6.4 2.9-6.9 7.5-.5-4.6-2.4-6.9-6.9-7.5 4.5-.6 6.4-2.9 6.9-7.5Z" />
      <circle cx="19" cy="18.5" r="1.3" />
      <circle cx="5" cy="4.5" r="1" />
    </svg>
  );
}

function Klepsydra() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className={styles.klepsydra}>
      <path d="M6.5 3h11M6.5 21h11M7.5 3c0 4.5 4.5 5.8 4.5 9s-4.5 4.5-4.5 9M16.5 3c0 4.5-4.5 5.8-4.5 9s4.5 4.5 4.5 9" />
      <path d="M9.5 18.5h5" />
    </svg>
  );
}
