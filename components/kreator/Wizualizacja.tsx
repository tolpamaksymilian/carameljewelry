"use client";

import { memo, useEffect, useRef, useState } from "react";
import { PlusIcon } from "@/components/icons";
import type { Projekt } from "@/lib/kreator";
import styles from "./Kreator.module.css";
import { Scena, WIDOKI, type Widok } from "./scena";

type Props = { projekt: Projekt; koraliki: string[]; opis: string; tytul: string; podpis: string };

/**
 * Podgląd biżuterii: scena 3D, którą można obracać palcem albo myszą, i przyciski widoków.
 * Na telefonie jest przyklejony u góry, więc da się go zwinąć do wąskiego paska z miniaturą.
 */
export const Wizualizacja = memo(function Wizualizacja({ projekt, koraliki, opis, tytul, podpis }: Props) {
  const { typ, dlugosc, rozmiar, metal } = projekt;
  const plotnoRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const kartkaRef = useRef<HTMLDivElement>(null);
  const przyciskiRef = useRef<HTMLDivElement>(null);
  const scenaRef = useRef<Scena | null>(null);
  const [widok, setWidok] = useState<Widok>("skos");
  const [zwiniety, setZwiniety] = useState(false);
  const [podpowiedz, setPodpowiedz] = useState(true);

  useEffect(() => {
    const [box, canvas, kartka] = [plotnoRef.current, canvasRef.current, kartkaRef.current];
    if (!box || !canvas || !kartka) return;
    const scena = new Scena(canvas, kartka);
    scenaRef.current = scena;
    const obserwator = new ResizeObserver(() => {
      const przyciski = przyciskiRef.current;
      scena.ustawRozmiar(box.clientWidth, box.clientHeight, przyciski?.offsetParent ? przyciski.offsetHeight + 10 : 0);
    });
    obserwator.observe(box);
    const odczep = podepnijGesty(box, scena, () => setPodpowiedz(false));
    return () => {
      obserwator.disconnect();
      odczep();
      scena.zniszcz();
      scenaRef.current = null;
    };
  }, []);

  useEffect(() => {
    scenaRef.current?.ustawDane({ projekt: { typ, dlugosc, rozmiar, metal }, koraliki });
  }, [typ, dlugosc, rozmiar, metal, koraliki]);

  useEffect(() => {
    scenaRef.current?.ustawMini(zwiniety);
  }, [zwiniety]);

  useEffect(() => {
    const t = window.setTimeout(() => setPodpowiedz(false), 6000);
    return () => window.clearTimeout(t);
  }, []);

  const pokaz = (w: Widok) => {
    setWidok(w);
    scenaRef.current?.ustawWidok(w);
  };

  return (
    <div className={styles.stol} data-zwiniety={zwiniety || undefined} data-widok={widok}>
      <div className={styles.plotno} ref={plotnoRef} role="img" aria-label={opis}>
        <div className={styles.kartka} ref={kartkaRef} />
        <canvas ref={canvasRef} className={styles.koraliki} />
        <div className={styles.glebia} />
      </div>

      <p className={styles.podpowiedz} data-widac={podpowiedz || undefined} aria-hidden="true">
        Przeciągnij, żeby obrócić
      </p>

      <div className={styles.sterowanie} ref={przyciskiRef}>
        <div className={styles.widoki} role="group" aria-label="Widok">
          {(Object.keys(WIDOKI) as Widok[]).map((w) => (
            <button key={w} type="button" aria-pressed={widok === w} onClick={() => pokaz(w)}>
              {WIDOKI[w]}
            </button>
          ))}
        </div>
        <div className={styles.lupa}>
          <button type="button" aria-label="Obróć" title="Obróć" onClick={() => scenaRef.current?.obroc(45)}>
            <ObrotIcon />
          </button>
          <button
            type="button"
            className={styles.tylkoKomputer}
            aria-label="Oddal"
            title="Oddal"
            onClick={() => scenaRef.current?.przybliz(1 / 1.35)}
          >
            <MinusIcon />
          </button>
          <button
            type="button"
            className={styles.tylkoKomputer}
            aria-label="Przybliż"
            title="Przybliż"
            onClick={() => scenaRef.current?.przybliz(1.35)}
          >
            <PlusIcon />
          </button>
        </div>
      </div>

      {/* tylko telefon i tablet: ten sam przycisk zwija podgląd, a zwinięty jest całym paskiem */}
      <button
        type="button"
        className={styles.zwin}
        aria-expanded={!zwiniety}
        aria-label={zwiniety ? "Pokaż podgląd" : "Ukryj podgląd"}
        onClick={() => setZwiniety(!zwiniety)}
      >
        {zwiniety && (
          <span className={styles.pasekOpis}>
            <strong>{tytul}</strong>
            {podpis}
          </span>
        )}
        <span className={styles.zwinEtykieta}>
          {zwiniety ? "Pokaż" : "Ukryj"}
          <StrzalkaIcon />
        </span>
      </button>
    </div>
  );
});

/** Jeden palec albo mysz obraca, dwa palce przybliżają; przewijanie strony w pionie działa jak zwykle. */
function podepnijGesty(el: HTMLElement, scena: Scena, naPoczatku: () => void) {
  const palce = new Map<number, { x: number; y: number }>();
  let rozstaw = 0;
  let predkosc = 0;
  let ostatnio = 0;
  const odleglosc = () => {
    const [a, b] = [...palce.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const start = (e: PointerEvent) => {
    if (e.button !== 0) return;
    palce.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture(e.pointerId);
    if (palce.size === 2) rozstaw = odleglosc();
    predkosc = 0;
    ostatnio = e.timeStamp;
    if (e.pointerType === "mouse") e.preventDefault(); // bez zaznaczania tekstu
  };
  const ruch = (e: PointerEvent) => {
    const p = palce.get(e.pointerId);
    if (!p) return;
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    p.x = e.clientX;
    p.y = e.clientY;
    if (palce.size === 2) {
      const teraz = odleglosc();
      if (rozstaw > 0) scena.przybliz(teraz / rozstaw);
      rozstaw = teraz;
    } else if (palce.size === 1 && (dx || dy)) {
      // dotyk w pionie przewija stronę, więc pochylanie zostaje dla myszy
      scena.przeciagnij(dx, e.pointerType === "touch" ? 0 : dy);
      predkosc = predkosc * 0.6 + (dx / Math.max(1, e.timeStamp - ostatnio)) * 0.4;
      ostatnio = e.timeStamp;
    }
    naPoczatku();
  };
  const koniec = (e: PointerEvent) => {
    if (!palce.delete(e.pointerId)) return;
    if (!palce.size && e.type === "pointerup" && e.timeStamp - ostatnio < 80) scena.pusc(predkosc);
    predkosc = 0;
  };
  el.addEventListener("pointerdown", start);
  el.addEventListener("pointermove", ruch);
  el.addEventListener("pointerup", koniec);
  el.addEventListener("pointercancel", koniec);
  return () => {
    el.removeEventListener("pointerdown", start);
    el.removeEventListener("pointermove", ruch);
    el.removeEventListener("pointerup", koniec);
    el.removeEventListener("pointercancel", koniec);
  };
}

const ikona = {
  viewBox: "0 0 24 24",
  "aria-hidden": true,
  focusable: false,
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.7,
  strokeLinecap: "round",
  strokeLinejoin: "round",
} as const;

const ObrotIcon = () => (
  <svg {...ikona}>
    <path d="M20 12a8 8 0 1 1-2.6-5.9" />
    <path d="M20.5 3.5v4.2h-4.2" />
  </svg>
);
const MinusIcon = () => (
  <svg {...ikona}>
    <path d="M5 12h14" />
  </svg>
);
const StrzalkaIcon = () => (
  <svg {...ikona}>
    <path d="m6 14.5 6-6 6 6" />
  </svg>
);
