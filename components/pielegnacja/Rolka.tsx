"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import { ArrowLeftIcon, ArrowRightIcon } from "@/components/icons";
import type { ZdjeciePielegnacji } from "@/lib/pielegnacja-zdjecia.generated";
import { Ikona, type IkonaPielegnacji } from "./Ikony";
import styles from "./Rolka.module.css";

export type Slajd = {
  id: string;
  ikona: IkonaPielegnacji;
  etykieta: string;
  tytul: ReactNode;
  zdjecie: ZdjeciePielegnacji;
  alt: string;
  /** Slajd bez pozycji na liście rozdziałów (np. zakończenie). */
  bezRozdzialu?: boolean;
};

/** Czas jednego slajdu (ms) - podobnie jak w rolce na Instagramie. */
const CZAS = 4200;

const mediaRuch = () =>
  typeof window === "undefined"
    ? null
    : window.matchMedia("(prefers-reduced-motion: reduce)");
const subskrybujRuch = (cb: () => void) => {
  const m = mediaRuch();
  m?.addEventListener("change", cb);
  return () => m?.removeEventListener("change", cb);
};
const subskrybujWidocznosc = (cb: () => void) => {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
};

/**
 * „Filmik” z zasadami pielęgnacji - jak rolka: kadr w łuku, ikona, hasło i paski postępu.
 * Sam przewija się tylko wtedy, gdy jest na ekranie; przy „ogranicz ruch” startuje zatrzymany.
 * Obok (albo pod spodem na telefonie) lista rozdziałów - kliknięcie przenosi do zasady.
 */
export function Rolka({
  slajdy,
  naglowek,
}: {
  slajdy: Slajd[];
  naglowek: ReactNode;
}) {
  const [nr, setNr] = useState(0);
  /** null = decyzja automatyczna (gra, chyba że ktoś ograniczył ruch). */
  const [gra, setGra] = useState<boolean | null>(null);
  const [naEkranie, setNaEkranie] = useState(false);
  const ograniczRuch = useSyncExternalStore(
    subskrybujRuch,
    () => !!mediaRuch()?.matches,
    () => false,
  );
  const kartaWidoczna = useSyncExternalStore(
    subskrybujWidocznosc,
    () => document.visibilityState === "visible",
    () => true,
  );

  const odtwarza = gra ?? !ograniczRuch;
  const biegnie = odtwarza && naEkranie && kartaWidoczna;

  const ramka = useRef<HTMLDivElement>(null);
  const pasek = useRef<HTMLSpanElement>(null);
  const uplynelo = useRef(0);

  const idzDo = useCallback(
    (n: number) => {
      uplynelo.current = 0;
      if (pasek.current) pasek.current.style.transform = "scaleX(0)";
      setNr((n + slajdy.length) % slajdy.length);
    },
    [slajdy.length],
  );

  // na ekranie?
  useEffect(() => {
    const el = ramka.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(
      ([e]) => setNaEkranie(e.isIntersecting),
      { threshold: 0.35 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // postęp aktualnego slajdu (requestAnimationFrame - działa też przy wyłączonych animacjach CSS)
  useEffect(() => {
    if (!biegnie) return;
    let poprzednio = performance.now();
    let id = requestAnimationFrame(function klatka(teraz) {
      uplynelo.current += teraz - poprzednio;
      poprzednio = teraz;
      const p = Math.min(uplynelo.current / CZAS, 1);
      if (pasek.current) pasek.current.style.transform = `scaleX(${p})`;
      if (p >= 1) {
        idzDo(nr + 1);
        return;
      }
      id = requestAnimationFrame(klatka);
    });
    return () => cancelAnimationFrame(id);
  }, [biegnie, nr, idzDo]);

  const aktualny = slajdy[nr];

  return (
    <div className={styles.rolka}>
      <div
        ref={ramka}
        className={styles.player}
        role="region"
        aria-roledescription="karuzela"
        aria-label="Rolka: jak dbać o biżuterię"
        data-gra={biegnie ? "" : undefined}
      >
        {/* paski postępu */}
        <div className={styles.paski} aria-hidden="true">
          {slajdy.map((s, i) => (
            <span key={s.id} className={styles.odcinek}>
              {i === nr ? (
                // postęp aktualnego slajdu ustawia pętla poniżej (bez przerysowywania Reacta)
                <span
                  key={`teraz-${nr}`}
                  ref={pasek}
                  className={styles.wypelnienie}
                />
              ) : (
                <span
                  className={styles.wypelnienie}
                  style={{ transform: i < nr ? "scaleX(1)" : "scaleX(0)" }}
                />
              )}
            </span>
          ))}
        </div>

        <div className={styles.scena}>
          {slajdy.map((s, i) => (
            <div
              key={s.id}
              className={styles.slajd}
              data-aktywny={i === nr ? "" : undefined}
              aria-roledescription="slajd"
              aria-label={`${i + 1} z ${slajdy.length}`}
              aria-hidden={i !== nr}
              inert={i !== nr}
            >
              <div className={styles.luk}>
                {/* eslint-disable-next-line @next/next/no-img-element -- statyczny eksport: własne rozmiary w srcset */}
                <img
                  src={s.zdjecie.src}
                  srcSet={s.zdjecie.srcset}
                  sizes="(max-width: 720px) 78vw, 380px"
                  width={s.zdjecie.w}
                  height={s.zdjecie.h}
                  alt={s.alt}
                  loading={i < 2 ? "eager" : "lazy"}
                  decoding="async"
                  className={styles.foto}
                  style={{ backgroundImage: `url(${s.zdjecie.blur})` }}
                />
              </div>
              <span className={styles.odznaka}>
                <Ikona id={s.ikona} />
              </span>
              <p className={styles.etykieta}>{s.etykieta}</p>
              <p className={styles.haslo}>{s.tytul}</p>
            </div>
          ))}
        </div>

        {/* dotknięcie lewej / prawej części kadru - jak w rolkach */}
        <button
          type="button"
          className={`${styles.strefa} ${styles.strefaL}`}
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => idzDo(nr - 1)}
        />
        <button
          type="button"
          className={`${styles.strefa} ${styles.strefaP}`}
          tabIndex={-1}
          aria-hidden="true"
          onClick={() => idzDo(nr + 1)}
        />

        <div className={styles.sterowanie}>
          <button
            type="button"
            className={styles.przycisk}
            onClick={() => idzDo(nr - 1)}
            aria-label="Poprzednia zasada"
          >
            <ArrowLeftIcon />
          </button>
          <button
            type="button"
            className={`${styles.przycisk} ${styles.graj}`}
            onClick={() => setGra(!odtwarza)}
            aria-label={odtwarza ? "Zatrzymaj rolkę" : "Odtwórz rolkę"}
          >
            {odtwarza ? (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <rect
                  x="7"
                  y="5.5"
                  width="3.2"
                  height="13"
                  rx="1"
                  fill="currentColor"
                />
                <rect
                  x="13.8"
                  y="5.5"
                  width="3.2"
                  height="13"
                  rx="1"
                  fill="currentColor"
                />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path
                  d="M8 5.6v12.8a.8.8 0 0 0 1.2.7l10-6.4a.8.8 0 0 0 0-1.4l-10-6.4a.8.8 0 0 0-1.2.7Z"
                  fill="currentColor"
                />
              </svg>
            )}
          </button>
          <button
            type="button"
            className={styles.przycisk}
            onClick={() => idzDo(nr + 1)}
            aria-label="Następna zasada"
          >
            <ArrowRightIcon />
          </button>
        </div>
      </div>

      <div className={styles.bok}>
        {naglowek}
        <ol className={styles.rozdzialy}>
          {slajdy.map((s, i) =>
            s.bezRozdzialu ? null : (
              <li key={s.id}>
                <button
                  type="button"
                  className={styles.rozdzial}
                  aria-current={i === nr ? "step" : undefined}
                  onClick={() => idzDo(i)}
                >
                  <span className={styles.rozdzialIkona}>
                    <Ikona id={s.ikona} />
                  </span>
                  <span className={styles.rozdzialTekst}>
                    <span className={styles.rozdzialEtykieta}>
                      {s.etykieta}
                    </span>
                    <span className={styles.rozdzialHaslo}>{s.tytul}</span>
                  </span>
                </button>
              </li>
            ),
          )}
        </ol>
        <p className="visually-hidden" aria-live="polite">
          {!biegnie
            ? `Zasada ${nr + 1} z ${slajdy.length}: ${aktualny.etykieta}`
            : ""}
        </p>
      </div>
    </div>
  );
}
