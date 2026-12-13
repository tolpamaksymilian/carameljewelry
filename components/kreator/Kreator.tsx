"use client";

import { useDeferredValue, useEffect, useMemo, useState } from "react";
import { CloseIcon } from "@/components/icons";
import ui from "@/components/site/ui.module.css";
import { KAMIENIE_KREATORA, KRYSZTAL, ZESTAWY } from "@/config/kreator-kamienie";
import {
  dodajKamien,
  doLinku,
  limit,
  METALE,
  policz,
  poRowno,
  PROJEKT_DOMYSLNY,
  ROZMIARY,
  suma,
  TYPY,
  ulozKoraliki,
  ULOZENIA,
  ustawProcent,
  usunKamien,
  zLinku,
  type Metal,
  type Procenty,
  type Projekt,
  type Typ,
  type Ulozenie,
} from "@/lib/kreator";
import { nbsp } from "@/lib/typografia";
import styles from "./Kreator.module.css";
import { Wizualizacja } from "./Wizualizacja";

const PAMIEC = "caramel-kreator";
const KAMIEN = Object.fromEntries([...KAMIENIE_KREATORA, KRYSZTAL].map((k) => [k.slug, k]));

/** „koralik / koraliki / koralików”. */
const koralikow = (n: number) => {
  const [r10, r100] = [n % 10, n % 100];
  return n === 1 ? "koralik" : r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14) ? "koraliki" : "koralików";
};

function zPamieci(): Projekt | null {
  try {
    return zLinku(localStorage.getItem(PAMIEC) ?? "");
  } catch {
    return null;
  }
}

/** Kreator biżuterii: ustawienia i wizualizacja na żywo. Projekt żyje w adresie strony, więc można wysłać do niego link. */
export function Kreator() {
  const [projekt, setProjekt] = useState<Projekt>(PROJEKT_DOMYSLNY);
  const [odczytany, setOdczytany] = useState(false);
  const [ogloszenie, setOgloszenie] = useState("");
  const [skopiowano, setSkopiowano] = useState<"" | "ok" | "blad">("");

  // link ma pierwszeństwo przed ostatnim projektem z pamięci przeglądarki
  useEffect(() => {
    queueMicrotask(() => {
      const zapisany = zLinku(window.location.search) ?? zPamieci();
      if (zapisany) setProjekt(zapisany);
      setOdczytany(true);
    });
  }, []);

  useEffect(() => {
    if (!odczytany) return;
    const t = window.setTimeout(() => {
      const link = doLinku(projekt);
      window.history.replaceState(null, "", `?${link}${window.location.hash}`);
      try {
        localStorage.setItem(PAMIEC, link);
      } catch {
        // tryb prywatny - projekt i tak jest w adresie
      }
    }, 350);
    return () => window.clearTimeout(t);
  }, [projekt, odczytany]);

  const koraliki = useMemo(() => ulozKoraliki(projekt), [projekt]);
  const sztuki = useMemo(() => policz(koraliki), [koraliki]);
  const wykorzystano = suma(projekt.procenty);
  const zmien = (zmiany: Partial<Projekt>) => setProjekt((p) => ({ ...p, ...zmiany }));

  const zmienProcenty = (jak: (p: Procenty) => Procenty) => setProjekt((p) => ({ ...p, procenty: jak(p.procenty) }));
  const wybrane = Object.keys(projekt.procenty).map((slug) => KAMIEN[slug]);

  const opis = `${TYPY[projekt.typ].nazwa} ${projekt.dlugosc} cm, kolor zapięcia ${METALE[projekt.metal].toLowerCase()}, ${koraliki.length} ${koralikow(koraliki.length)}: ${sztuki
    .map((s) => `${s.nazwa} ${s.sztuk} szt.`)
    .join(", ")}`;

  // czytnik ekranu dostaje podsumowanie dopiero, gdy zmiany na chwilę ustaną
  useEffect(() => {
    if (!odczytany) return;
    const t = window.setTimeout(() => setOgloszenie(opis), 900);
    return () => window.clearTimeout(t);
  }, [opis, odczytany]);

  useEffect(() => {
    if (!skopiowano) return;
    const t = window.setTimeout(() => setSkopiowano(""), 2500);
    return () => window.clearTimeout(t);
  }, [skopiowano]);

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}${window.location.pathname}?${doLinku(projekt)}`);
      setSkopiowano("ok");
    } catch {
      setSkopiowano("blad");
    }
  }

  // suwak reaguje od razu, a wizualizacja dogania go w wolnej chwili (płynność na telefonie)
  const wiz = useDeferredValue(
    useMemo(
      () => ({
        projekt,
        koraliki,
        opis,
        tytul: `${TYPY[projekt.typ].nazwa} ${projekt.dlugosc} cm`,
        podpis: `${koraliki.length} ${koralikow(koraliki.length)}`,
      }),
      [projekt, koraliki, opis],
    ),
  );

  return (
    <div className={styles.kreator}>
      <div className={styles.podglad}>
        <Wizualizacja {...wiz} />
      </div>

      <div className={styles.panel}>
        <section className={`${ui.card} ${styles.karta}`} aria-label="Rodzaj biżuterii">
          <Wybor<Typ>
            etykieta="Rodzaj"
            nazwa="typ"
            wartosc={projekt.typ}
            opcje={(Object.keys(TYPY) as Typ[]).map((t) => [t, TYPY[t].nazwa])}
            onZmiana={(typ) => zmien({ typ, dlugosc: TYPY[typ].domyslna })}
          />
          <Wybor
            etykieta="Długość"
            nazwa="dlugosc"
            wartosc={projekt.dlugosc}
            opcje={TYPY[projekt.typ].dlugosci.map((d) => [d, `${d} cm`])}
            onZmiana={(dlugosc) => zmien({ dlugosc })}
          />
          {ROZMIARY.length > 1 && (
            <Wybor
              etykieta="Rozmiar koralika"
              nazwa="rozmiar"
              wartosc={projekt.rozmiar}
              opcje={ROZMIARY.map((r) => [r, `${r} mm`])}
              onZmiana={(rozmiar) => zmien({ rozmiar })}
            />
          )}
          <Wybor<Metal>
            etykieta="Kolor zapięcia"
            nazwa="metal"
            wartosc={projekt.metal}
            opcje={(Object.keys(METALE) as Metal[]).map((m) => [m, METALE[m]])}
            klasa={(m) => styles[m]}
            onZmiana={(metal) => zmien({ metal })}
          />
        </section>

        <section className={`${ui.card} ${styles.karta}`} aria-labelledby="kr-kamienie">
          <div className={styles.naglowek}>
            <h2 id="kr-kamienie" className={ui.cardTitle}>
              Kamienie
            </h2>
            <button type="button" className={styles.tekstowy} onClick={() => zmien({ procenty: {} })} disabled={!wybrane.length}>
              Wyczyść
            </button>
          </div>

          <div className={styles.zestawy} role="group" aria-label="Gotowe zestawy">
            {ZESTAWY.map((z) => (
              <button key={z.nazwa} type="button" className={styles.zestaw} onClick={() => zmien({ procenty: z.procenty })}>
                {z.nazwa}
              </button>
            ))}
          </div>

          <ul className={styles.paleta} aria-label="Wybierz kamienie">
            {KAMIENIE_KREATORA.map((k) => {
              const v = projekt.procenty[k.slug];
              const wybrany = v !== undefined;
              return (
                <li key={k.slug}>
                  <button
                    type="button"
                    className={styles.kafel}
                    aria-pressed={wybrany}
                    onClick={() => zmienProcenty((p) => (k.slug in p ? usunKamien(p, k.slug) : dodajKamien(p, k.slug)))}
                  >
                    <span className={styles.kafelZdjecie}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={k.zdjecie} alt="" width={56} height={56} />
                      {wybrany && <span className={styles.znaczek}>{v}%</span>}
                    </span>
                    {nbsp(k.nazwa)}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className={styles.wskaznik}>
            <p>
              Wykorzystano <strong>{wykorzystano}%</strong>
              {wykorzystano < 100 ? ` - pozostałe ${100 - wykorzystano}% to kryształ` : " - komplet"}
            </p>
            <div className={styles.pasek} aria-hidden="true">
              {wybrane.map((k) => (
                <span key={k.slug} style={{ flexGrow: projekt.procenty[k.slug], background: k.kolor }} />
              ))}
              <span className={styles.pasekKrysztal} style={{ flexGrow: 100 - wykorzystano }} />
            </div>
          </div>

          {wybrane.length > 0 ? (
            <ul className={styles.kamienie}>
              {wybrane.map((k) => {
                const v = projekt.procenty[k.slug];
                const max = limit(projekt.procenty, k.slug);
                const ustaw = (w: number) => zmienProcenty((p) => ustawProcent(p, k.slug, w));
                return (
                  <li key={k.slug} className={styles.kamien}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={k.zdjecie} alt="" width={40} height={40} />
                    <label htmlFor={`kr-${k.slug}`} className={styles.kamienNazwa}>
                      {nbsp(k.nazwa)}
                    </label>
                    <span className={styles.liczba}>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={0}
                        max={max}
                        step={1}
                        value={String(v)}
                        aria-label={`${k.nazwa} - udział w procentach`}
                        onFocus={(e) => e.currentTarget.select()}
                        onChange={(e) => ustaw(e.currentTarget.valueAsNumber)}
                      />
                      <span aria-hidden="true">%</span>
                    </span>
                    <button
                      type="button"
                      className={styles.usun}
                      aria-label={`Usuń: ${k.nazwa}`}
                      onClick={() => zmienProcenty((p) => usunKamien(p, k.slug))}
                    >
                      <CloseIcon />
                    </button>
                    <input
                      id={`kr-${k.slug}`}
                      type="range"
                      className={styles.suwak}
                      min={0}
                      max={100}
                      step={1}
                      value={v}
                      aria-valuetext={`${v}%, najwyżej ${max}%`}
                      style={{ "--v": v, "--max": max, "--kolor": k.kolor } as React.CSSProperties}
                      onChange={(e) => ustaw(e.currentTarget.valueAsNumber)}
                    />
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={styles.uwaga}>Dotknij kamienia powyżej, żeby go dodać. Na razie wszystkie koraliki to{"\u00a0"}kryształ.</p>
          )}
          {wybrane.length > 1 && (
            <button type="button" className={styles.tekstowy} onClick={() => zmienProcenty(poRowno)}>
              Rozdziel po{"\u00a0"}równo
            </button>
          )}
        </section>

        <section className={`${ui.card} ${styles.karta}`} aria-label="Ułożenie">
          <Wybor<Ulozenie>
            etykieta="Ułożenie"
            nazwa="ulozenie"
            wartosc={projekt.ulozenie}
            opcje={(Object.keys(ULOZENIA) as Ulozenie[]).map((u) => [u, ULOZENIA[u]])}
            onZmiana={(ulozenie) => zmien({ ulozenie })}
          />
          {projekt.ulozenie === "losowo" && (
            <button
              type="button"
              className={`${ui.pill} ${ui.pillOutline}`}
              onClick={() => zmien({ ziarno: (projekt.ziarno + Math.ceil(Math.random() * 99998)) % 99999 || 1 })}
            >
              Wylosuj ponownie
            </button>
          )}
        </section>

        <section className={`${ui.card} ${styles.karta}`} aria-labelledby="kr-podsumowanie">
          <div className={styles.naglowek}>
            <h2 id="kr-podsumowanie" className={ui.cardTitle}>
              Twój projekt
            </h2>
            <p className={styles.razem}>
              <strong>{koraliki.length}</strong> {koralikow(koraliki.length)} po {projekt.rozmiar} mm
            </p>
          </div>
          <ul className={styles.sztuki}>
            {sztuki.map((s) => (
              <li key={s.slug}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={KAMIEN[s.slug].zdjecie} alt="" width={26} height={26} />
                {s.nazwa} - {s.sztuk} szt.
              </li>
            ))}
          </ul>
          <button type="button" className={ui.pill} onClick={kopiuj}>
            {skopiowano === "ok" ? "Skopiowano link" : skopiowano === "blad" ? "Skopiuj adres strony" : "Skopiuj link do projektu"}
          </button>
          <p className={styles.uwaga}>
            Podgląd jest orientacyjny - każdy kamień ma swój własny rysunek i{" "}odcień.
          </p>
        </section>

        <p className="visually-hidden" role="status" aria-live="polite">
          {skopiowano === "ok" ? "Skopiowano link do projektu." : ogloszenie}
        </p>
      </div>
    </div>
  );
}

/** Wybór jednej z kilku opcji: zwykłe pola radio (strzałki na klawiaturze) wyglądające jak pigułki. */
function Wybor<T extends string | number>({
  etykieta,
  nazwa,
  wartosc,
  opcje,
  klasa,
  onZmiana,
}: {
  etykieta: string;
  nazwa: string;
  wartosc: T;
  opcje: [T, string][];
  /** dodatkowa klasa opcji, np. próbka koloru */
  klasa?: (wartosc: T) => string;
  onZmiana: (wartosc: T) => void;
}) {
  return (
    <fieldset className={styles.wybor}>
      <legend>{etykieta}</legend>
      <div className={styles.opcje}>
        {opcje.map(([id, tekst]) => (
          <label key={id} className={styles.opcja}>
            <input type="radio" name={`kr-${nazwa}`} value={id} checked={wartosc === id} onChange={() => onZmiana(id)} />
            <span className={klasa?.(id)}>{tekst}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
