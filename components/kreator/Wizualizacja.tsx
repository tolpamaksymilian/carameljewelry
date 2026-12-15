"use client";

import { memo, useEffect, useRef, useState } from "react";
import { PlusIcon } from "@/components/icons";
import type { Koralik, Projekt } from "@/lib/kreator";
import styles from "./Kreator.module.css";
import { Kartka } from "./kartka";
import { Manekin, NA_WPROST, UJECIA } from "./manekin";

type Widok = "manekin" | "zblizenie" | "kartka";
const WIDOKI: Record<Widok, string> = { manekin: "Na manekinie", zblizenie: "Zbliżenie", kartka: "Na kartce" };

type Props = { projekt: Projekt; koraliki: Koralik[]; opis: string; tytul: string; podpis: string; demo?: boolean };

/**
 * Podgląd biżuterii na obracanym manekinie (całość albo zbliżenie) i na kartce, gdzie widać zapięcie.
 * Na telefonie jest przyklejony u góry, więc da się go zwinąć do wąskiego paska z miniaturą
 * albo otworzyć na cały ekran, żeby obejrzeć wszystko z bliska.
 */
export const Wizualizacja = memo(function Wizualizacja({ projekt, koraliki, opis, tytul, podpis, demo }: Props) {
  const plotnoRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const kartkaRef = useRef<HTMLDivElement>(null);
  const przyciskiRef = useRef<HTMLDivElement>(null);
  const scenaRef = useRef<Manekin | Kartka | null>(null);
  const [widok, setWidok] = useState<Widok>("manekin");
  const [zwiniety, setZwiniety] = useState(false);
  const [pelny, setPelny] = useState(false);
  const stolRef = useRef<HTMLDivElement>(null);
  const calyRef = useRef<HTMLButtonElement>(null);
  const [podpowiedz, setPodpowiedz] = useState(true);
  const [ujecie, setUjecie] = useState(NA_WPROST);
  /** bez WebGL jest tylko zdjęcie z przodu */
  const [obracalny, setObracalny] = useState(false);
  const naKartce = widok === "kartka";

  // efekty idą po kolei: najpierw scena dla widoku, potem dane, zbliżenie i zwinięcie
  useEffect(() => {
    const [box, canvas, kartka] = [plotnoRef.current, canvasRef.current, kartkaRef.current];
    if (!box || !canvas || !kartka) return;
    const scena = naKartce ? new Kartka(canvas, kartka) : new Manekin(canvas, setUjecie);
    scenaRef.current = scena;
    if (scena instanceof Manekin)
      queueMicrotask(() => {
        setObracalny(scena.obracalny);
        setUjecie(NA_WPROST);
      });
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
  }, [naKartce]);

  useEffect(() => {
    scenaRef.current?.ustawDane({ projekt, koraliki });
  }, [projekt, koraliki, naKartce]);

  useEffect(() => {
    const scena = scenaRef.current;
    if (scena instanceof Manekin) scena.ustawZblizenie(widok === "zblizenie", false);
  }, [widok]);

  useEffect(() => {
    scenaRef.current?.ustawMini(zwiniety);
  }, [zwiniety, naKartce]);

  useEffect(() => {
    const t = window.setTimeout(() => setPodpowiedz(false), 7000);
    return () => window.clearTimeout(t);
  }, []);

  // na cały ekran: strona pod spodem stoi, Esc zamyka, a klawisz Tab krąży po przyciskach podglądu
  useEffect(() => {
    const stol = stolRef.current;
    if (!pelny || !stol) return;
    const html = document.documentElement;
    const przedtem = html.style.overflow;
    html.style.overflow = "hidden";
    const klawisz = (e: KeyboardEvent) => {
      if (e.key === "Escape") setPelny(false);
      if (e.key !== "Tab") return;
      const przyciski = [...stol.querySelectorAll<HTMLElement>("button:not(:disabled)")].filter((b) => b.offsetParent);
      const i = przyciski.indexOf(document.activeElement as HTMLElement);
      if (i >= 0 && i !== (e.shiftKey ? 0 : przyciski.length - 1)) return;
      e.preventDefault();
      przyciski.at(e.shiftKey ? -1 : 0)?.focus();
    };
    const powrot = calyRef.current;
    document.addEventListener("keydown", klawisz);
    return () => {
      document.removeEventListener("keydown", klawisz);
      html.style.overflow = przedtem;
      powrot?.focus({ preventScroll: true });
    };
  }, [pelny]);

  const pokazUjecie = (i: number) => {
    setPodpowiedz(false);
    if (scenaRef.current instanceof Manekin) scenaRef.current.ustawUjecie(i);
  };

  const pokaz = (w: Widok) => {
    setWidok(w);
    if (w !== widok) return;
    // drugie kliknięcie cofa ręczne obroty i przesunięcia
    const scena = scenaRef.current;
    if (scena instanceof Manekin) scena.ustawZblizenie(w === "zblizenie");
    else scena?.wyjsciowy();
  };

  return (
    <div
      ref={stolRef}
      className={styles.stol}
      data-zwiniety={zwiniety || undefined}
      data-pelny={pelny || undefined}
      data-widok={widok}
      data-demo={demo || undefined}
      {...(pelny && { role: "dialog", "aria-modal": true, "aria-label": "Cały projekt z bliska" })}
    >
      <div className={styles.plotno} ref={plotnoRef} role="img" aria-label={opis}>
        <div className={styles.kartka} ref={kartkaRef} hidden={!naKartce} />
        <canvas ref={canvasRef} className={styles.koraliki} />
      </div>

      <p className={styles.podpowiedz} data-widac={((naKartce || obracalny) && podpowiedz) || undefined} aria-hidden="true">
        Przeciągnij, żeby obrócić
      </p>

      {!naKartce && obracalny && (
        <div className={styles.ujecia} role="group" aria-label="Strona, z której patrzysz">
          <button type="button" aria-label="Pokaż bardziej z lewej" disabled={ujecie === 0} onClick={() => pokazUjecie(ujecie - 1)}>
            <BokIcon />
          </button>
          <button type="button" className={styles.ujecie} aria-label="Wróć na wprost" onClick={() => pokazUjecie(NA_WPROST)}>
            <span aria-live="polite">{UJECIA[ujecie].nazwa}</span>
            <span className={styles.kropki} aria-hidden="true">
              {UJECIA.map((u, i) => (
                <i key={u.nazwa} data-jest={i === ujecie || undefined} />
              ))}
            </span>
          </button>
          <button
            type="button"
            aria-label="Pokaż bardziej z prawej"
            disabled={ujecie === UJECIA.length - 1}
            onClick={() => pokazUjecie(ujecie + 1)}
          >
            <BokIcon />
          </button>
        </div>
      )}

      <div className={styles.sterowanie} ref={przyciskiRef}>
        <div className={styles.widoki} role="group" aria-label="Widok">
          {(Object.keys(WIDOKI) as Widok[]).map((w) => (
            <button key={w} type="button" aria-pressed={widok === w} onClick={() => pokaz(w)}>
              {WIDOKI[w]}
            </button>
          ))}
        </div>
        <div className={styles.lupa} data-obrot={naKartce || undefined}>
          {naKartce && (
            <button
              type="button"
              aria-label="Obróć"
              title="Obróć"
              onClick={() => scenaRef.current instanceof Kartka && scenaRef.current.obroc(45)}
            >
              <ObrotIcon />
            </button>
          )}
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

      {/* tylko telefon i tablet: podgląd na cały ekran i z powrotem */}
      {!zwiniety && (
        <button ref={calyRef} type="button" className={styles.caly} onClick={() => setPelny(!pelny)}>
          <span className={styles.zwinEtykieta}>{pelny ? "Zamknij" : demo ? "Pokaż na cały ekran" : "Pokaż cały"}</span>
        </button>
      )}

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

/** Jeden palec albo mysz obraca, dwa palce przybliżają. */
function podepnijGesty(el: HTMLElement, scena: Manekin | Kartka, naPoczatku: () => void) {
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
      // tam, gdzie dotyk w pionie przewija stronę, ruch w górę i w dół zostaje dla myszy
      scena.przeciagnij(dx, e.pointerType === "touch" && getComputedStyle(el).touchAction !== "none" ? 0 : dy);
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
export const MinusIcon = () => (
  <svg {...ikona}>
    <path d="M5 12h14" />
  </svg>
);
const BokIcon = () => (
  <svg {...ikona}>
    <path d="m14.5 6-6 6 6 6" />
  </svg>
);
const StrzalkaIcon = () => (
  <svg {...ikona}>
    <path d="m6 14.5 6-6 6 6" />
  </svg>
);
