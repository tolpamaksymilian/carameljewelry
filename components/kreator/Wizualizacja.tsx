"use client";

import { memo, useEffect, useRef, useState } from "react";
import { PlusIcon } from "@/components/icons";
import type { Koralik, Projekt } from "@/lib/kreator";
import styles from "./Kreator.module.css";
import { Kartka } from "./kartka";
import { podepnijGesty } from "./gesty";
import { Manekin, NA_WPROST, UJECIA } from "./manekin";
import { NASTROJE, Studio, UJECIA_STUDIA, type Nastroj, type UjecieStudia, type Wskazany } from "./studio";
import { zapiszZdjecie } from "./zdjecie";

type Widok = "studio" | "manekin" | "kartka";
const WIDOKI: Record<Widok, string> = { studio: "Studio 3D", manekin: "Na manekinie", kartka: "Na kartce" };
const KOLEJNE = Object.keys(UJECIA_STUDIA) as UjecieStudia[];

type Props = { projekt: Projekt; koraliki: Koralik[]; opis: string; tytul: string; podpis: string; demo?: boolean };

/**
 * Podgląd biżuterii: w studiu 3D (z każdej strony, w różnym świetle), na obracanym manekinie i na kartce.
 * Na telefonie jest przyklejony u góry, więc da się go zwinąć do wąskiego paska z miniaturą
 * albo otworzyć na cały ekran, żeby obejrzeć wszystko z bliska.
 */
export const Wizualizacja = memo(function Wizualizacja({ projekt, koraliki, opis, tytul, podpis, demo }: Props) {
  const plotnoRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const kartkaRef = useRef<HTMLDivElement>(null);
  const przyciskiRef = useRef<HTMLDivElement>(null);
  const scenaRef = useRef<Studio | Manekin | Kartka | null>(null);
  const [widok, setWidok] = useState<Widok>("studio");
  const [zwiniety, setZwiniety] = useState(false);
  const [pelny, setPelny] = useState(false);
  const stolRef = useRef<HTMLDivElement>(null);
  const calyRef = useRef<HTMLButtonElement>(null);
  const [podpowiedz, setPodpowiedz] = useState(true);
  const [ujecie, setUjecie] = useState(NA_WPROST);
  const [bezStudia, setBezStudia] = useState(false);
  /** bez WebGL jest tylko zdjęcie z przodu */
  const [obracalny, setObracalny] = useState(false);
  /** manekin z bliska */
  const [blisko, setBlisko] = useState(false);
  const [ujecieStudia, setUjecieStudia] = useState<UjecieStudia>("calosc");
  const [nastroj, setNastroj] = useState<Nastroj>("dzien");
  const [leci, setLeci] = useState(false);
  const [wskazany, setWskazany] = useState<Wskazany>(null);
  const [zapis, setZapis] = useState<"" | "trwa" | "blad">("");
  /** ustawienia, z którymi studio wraca po obejrzeniu innego widoku */
  const pamiec = useRef({ ujecie: ujecieStudia, nastroj });
  const naKartce = widok === "kartka";
  const wStudiu = widok === "studio";

  // efekty idą po kolei: najpierw scena dla widoku, potem dane, zbliżenie i zwinięcie
  useEffect(() => {
    const [box, canvas, kartka] = [plotnoRef.current, canvasRef.current, kartkaRef.current];
    if (!box || !canvas || !kartka) return;
    const zostajeManekin = () =>
      queueMicrotask(() => {
        setBezStudia(true);
        setWidok("manekin");
      });
    const scena =
      widok === "kartka"
        ? new Kartka(canvas, kartka)
        : widok === "studio"
          ? new Studio(canvas, { ujecie: setUjecieStudia, lot: setLeci, padl: zostajeManekin }, pamiec.current)
          : new Manekin(canvas, setUjecie);
    scenaRef.current = scena;
    if (scena instanceof Studio && !scena.dziala) {
      // starsza przeglądarka: zostają manekin i kartka
      zostajeManekin();
      return () => scena.zniszcz();
    }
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
    const odczep = podepnijGesty(box, scena, () => setPodpowiedz(false), setWskazany);
    const wKadrze = new IntersectionObserver(([e]) => scena instanceof Studio && scena.ustawWidoczna(e.isIntersecting));
    wKadrze.observe(box);
    return () => {
      wKadrze.disconnect();
      obserwator.disconnect();
      odczep();
      scena.zniszcz();
      scenaRef.current = null;
      setWskazany(null);
      setLeci(false);
    };
  }, [widok]);

  useEffect(() => {
    scenaRef.current?.ustawDane({ projekt, koraliki });
  }, [projekt, koraliki, widok]);

  useEffect(() => {
    const scena = scenaRef.current;
    if (scena instanceof Manekin) scena.ustawZblizenie(blisko, false);
  }, [widok, blisko]);

  useEffect(() => {
    scenaRef.current?.ustawMini(zwiniety);
  }, [zwiniety, widok]);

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
    if (scena instanceof Manekin) {
      scena.ustawZblizenie(false);
      setBlisko(false);
    } else if (scena instanceof Studio) pokazUjecieStudia("calosc");
    else scena?.wyjsciowy();
  };

  const pokazUjecieStudia = (u: UjecieStudia) => {
    setPodpowiedz(false);
    setWskazany(null);
    setUjecieStudia(u);
    pamiec.current.ujecie = u;
    if (scenaRef.current instanceof Studio) scenaRef.current.ustawUjecie(u);
  };
  const pokazNastroj = (n: Nastroj) => {
    setNastroj(n);
    pamiec.current.nastroj = n;
    if (scenaRef.current instanceof Studio) scenaRef.current.ustawNastroj(n);
  };
  const lec = () => {
    const scena = scenaRef.current;
    if (!(scena instanceof Studio)) return;
    setPodpowiedz(false);
    setWskazany(null);
    if (leci) scena.ustawUjecie(ujecieStudia);
    else scena.lec();
  };
  const zapisz = async () => {
    const scena = scenaRef.current;
    if (!(scena instanceof Studio) || zapis === "trwa") return;
    setZapis("trwa");
    const dobrze = await zapiszZdjecie(scena, tytul);
    setZapis(dobrze ? "" : "blad");
  };

  /** Strzałki obracają, plus i minus przybliżają. */
  const klawisze = (e: React.KeyboardEvent) => {
    const scena = scenaRef.current;
    if (!scena || e.target !== e.currentTarget) return;
    const obrot = { ArrowLeft: -15, ArrowRight: 15 }[e.key];
    const pochylenie = { ArrowUp: 8, ArrowDown: -8 }[e.key];
    if (obrot !== undefined) {
      if (scena instanceof Manekin) pokazUjecie(Math.min(UJECIA.length - 1, Math.max(0, ujecie + Math.sign(obrot))));
      else scena.obroc(obrot);
    } else if (pochylenie !== undefined && scena instanceof Studio) scena.pochyl(pochylenie);
    else if (e.key === "+" || e.key === "=") scena.przybliz(1.35);
    else if (e.key === "-") scena.przybliz(1 / 1.35);
    else return;
    e.preventDefault();
    setPodpowiedz(false);
  };

  return (
    <div
      ref={stolRef}
      className={styles.stol}
      data-zwiniety={zwiniety || undefined}
      data-pelny={pelny || undefined}
      data-widok={widok}
      data-demo={demo || undefined}
      data-nastroj={wStudiu ? nastroj : undefined}
      data-leci={leci || undefined}
      {...(pelny && { role: "dialog", "aria-modal": true, "aria-label": "Cały projekt z bliska" })}
    >
      <div className={styles.plotno} ref={plotnoRef} role="img" aria-label={opis} tabIndex={zwiniety ? -1 : 0} onKeyDown={klawisze}>
        <div className={styles.kartka} ref={kartkaRef} hidden={!naKartce} />
        <canvas ref={canvasRef} className={styles.koraliki} />
      </div>

      <p className={styles.podpowiedz} data-widac={((widok !== "manekin" || obracalny) && podpowiedz && !leci) || undefined} aria-hidden="true">
        {wStudiu && ujecieStudia === "makro" ? "Przeciągnij, żeby przejechać wzdłuż koralików" : "Przeciągnij, żeby obrócić"}
      </p>

      {wskazany && (
        <p className={styles.dymek} style={{ left: wskazany.x, top: wskazany.y }} aria-hidden="true">
          {wskazany.nazwa}
        </p>
      )}
      <p className={styles.tytulLotu} aria-hidden="true">
        {tytul}
      </p>

      {wStudiu && (
        <>
          <div className={styles.kadry} role="group" aria-label="Ujęcie">
            {KOLEJNE.map((u) => (
              <button key={u} type="button" aria-pressed={!leci && ujecieStudia === u} onClick={() => pokazUjecieStudia(u)}>
                {UJECIA_STUDIA[u]}
              </button>
            ))}
          </div>
          <div className={`${styles.ujecia} ${styles.kolejneKadry}`} role="group" aria-label="Zmień ujęcie">
            <button type="button" aria-label="Poprzednie ujęcie" onClick={() => pokazUjecieStudia(KOLEJNE.at(KOLEJNE.indexOf(ujecieStudia) - 1)!)}>
              <BokIcon />
            </button>
            <button type="button" aria-label="Następne ujęcie" onClick={() => pokazUjecieStudia(KOLEJNE[(KOLEJNE.indexOf(ujecieStudia) + 1) % KOLEJNE.length])}>
              <BokIcon />
            </button>
          </div>
          <div className={styles.narzedzia}>
            <button type="button" className={styles.lec} aria-pressed={leci} onClick={lec}>
              {leci ? <StopIcon /> : <GrajIcon />}
              <span>{leci ? "Zatrzymaj" : "Lot kamery"}</span>
            </button>
            <div className={styles.nastroje} role="group" aria-label="Światło">
              {(Object.keys(NASTROJE) as Nastroj[]).map((n) => (
                <button key={n} type="button" aria-label={NASTROJE[n]} title={NASTROJE[n]} aria-pressed={nastroj === n} onClick={() => pokazNastroj(n)}>
                  <i data-nastroj={n} />
                </button>
              ))}
            </div>
            {!demo && (
              <button
                type="button"
                className={styles.zapisz}
                aria-label="Zapisz zdjęcie"
                title={zapis === "blad" ? "Nie udało się zapisać zdjęcia" : "Zapisz zdjęcie"}
                aria-disabled={zapis === "trwa"}
                onClick={zapisz}
              >
                <AparatIcon />
              </button>
            )}
            {!pelny && (
              <button type="button" className={styles.naEkran} aria-label="Na cały ekran" title="Na cały ekran" onClick={() => setPelny(true)}>
                <EkranIcon />
              </button>
            )}
          </div>
        </>
      )}

      {widok === "manekin" && obracalny && (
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
          {(Object.keys(WIDOKI) as Widok[]).filter((w) => w !== "studio" || !bezStudia).map((w) => (
            <button key={w} type="button" aria-pressed={widok === w} onClick={() => pokaz(w)}>
              {WIDOKI[w]}
            </button>
          ))}
        </div>
        <div className={styles.lupa} data-obrot={!wStudiu || undefined}>
          {widok === "manekin" && (
            <button type="button" className={styles.blizej} aria-pressed={blisko} onClick={() => setBlisko(!blisko)}>
              Z{"\u00a0"}bliska
            </button>
          )}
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

      {/* podgląd na cały ekran i z powrotem */}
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
const GrajIcon = () => (
  <svg {...ikona}>
    <path d="M8 5.5v13l10.5-6.5z" fill="currentColor" />
  </svg>
);
const StopIcon = () => (
  <svg {...ikona}>
    <path d="M7.5 7.5h9v9h-9z" fill="currentColor" />
  </svg>
);
const AparatIcon = () => (
  <svg {...ikona}>
    <path d="M4 8.5h3.5L9 6h6l1.5 2.5H20v10H4z" />
    <circle cx="12" cy="13.2" r="3.2" />
  </svg>
);
const EkranIcon = () => (
  <svg {...ikona}>
    <path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" />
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
