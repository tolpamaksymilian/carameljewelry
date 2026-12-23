"use client";

import Link from "next/link";
import { useCallback, useDeferredValue, useEffect, useMemo, useState } from "react";
import { PlusIcon } from "@/components/icons";
import ui from "@/components/site/ui.module.css";
import { KAMIENIE_KREATORA, KAMYCZKI, MAX_KOLOROW, PERLA, ZAWIESZKI, ZESTAWY } from "@/config/kreator-kamienie";
import {
  dodaj,
  doLinku,
  gladkiBok,
  limity,
  METALE,
  MIEJSCA,
  naDwaBoki,
  policz,
  poRowno,
  PROJEKT_DOMYSLNY,
  rodzajDlugosci,
  STRONY,
  suma,
  TYPY,
  ulozKoraliki,
  ULOZENIA,
  ustawSztuki,
  usun,
  WYPELNIENIA,
  zaskoczMnie,
  zLinku,
  zmienTyp,
  zmienUlozenie,
  zmienWypelnienie,
  zZestawu,
  type Gdzie,
  type Metal,
  type Projekt,
  type Strona,
  type Sztuki,
  type Typ,
  type Ulozenie,
  type Wypelnienie,
} from "@/lib/kreator";
import { nbsp } from "@/lib/typografia";
import { kamyczek } from "./kamyczki";
import styles from "./Kreator.module.css";
import { MinusIcon, Wizualizacja } from "./Wizualizacja";
import { Wycena } from "./Wycena";

const PAMIEC = "caramel-kreator";
const KAMIEN = Object.fromEntries(KAMIENIE_KREATORA.map((k) => [k.slug, k]));
const ZAWIESZKA = Object.fromEntries(ZAWIESZKI.map((z) => [z.slug, z]));
const KAMYCZEK = Object.fromEntries(KAMYCZKI.map((k) => [k.slug, k]));

/** Polska odmiana po liczbie: odmiana(5, "kamień", "kamienie", "kamieni"). */
const odmiana = (n: number, jeden: string, kilka: string, wiele: string) => {
  const [r10, r100] = [n % 10, n % 100];
  return n === 1 ? jeden : r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14) ? kilka : wiele;
};

function zPamieci(): Projekt | null {
  try {
    return zLinku(localStorage.getItem(PAMIEC) ?? "");
  } catch {
    return null;
  }
}

/** Tyle ostatnich zmian można cofnąć. */
const HISTORIA = 60;

/** Projekt z cofaniem zmian. Szybkie ruchy suwakiem albo plusem liczą się jako jedna zmiana. */
function useHistoria(poczatek: Projekt) {
  const [stan, setStan] = useState({ dawne: [] as Projekt[], projekt: poczatek, cofniete: [] as Projekt[], kiedy: 0 });

  const setProjekt = useCallback((jak: Projekt | ((p: Projekt) => Projekt)) => {
    const kiedy = performance.now();
    setStan((s) => {
      const projekt = typeof jak === "function" ? jak(s.projekt) : jak;
      if (doLinku(projekt) === doLinku(s.projekt)) return s;
      const razem = kiedy - s.kiedy < 450 && s.dawne.length > 0;
      return { projekt, cofniete: [], kiedy, dawne: razem ? s.dawne : [...s.dawne, s.projekt].slice(-HISTORIA) };
    });
  }, []);
  const wczytaj = useCallback((projekt: Projekt) => setStan({ dawne: [], projekt, cofniete: [], kiedy: 0 }), []);
  const cofnij = useCallback(
    () =>
      setStan((s) =>
        s.dawne.length ? { projekt: s.dawne.at(-1)!, dawne: s.dawne.slice(0, -1), cofniete: [s.projekt, ...s.cofniete], kiedy: 0 } : s,
      ),
    [],
  );
  const ponow = useCallback(
    () =>
      setStan((s) =>
        s.cofniete.length ? { projekt: s.cofniete[0], dawne: [...s.dawne, s.projekt], cofniete: s.cofniete.slice(1), kiedy: 0 } : s,
      ),
    [],
  );

  useEffect(() => {
    const klawisz = (e: KeyboardEvent) => {
      if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
      // w polach formularza Ctrl+Z cofa pisanie
      if (e.target instanceof HTMLElement && e.target.matches("textarea, input:not([type=radio], [type=range])")) return;
      const z = e.key.toLowerCase();
      if (z === "z" && !e.shiftKey) cofnij();
      else if (z === "y" || z === "z") ponow();
      else return;
      e.preventDefault();
    };
    document.addEventListener("keydown", klawisz);
    return () => document.removeEventListener("keydown", klawisz);
  }, [cofnij, ponow]);

  return { projekt: stan.projekt, setProjekt, wczytaj, cofnij, ponow, mozeCofnac: stan.dawne.length > 0, mozePonowic: stan.cofniete.length > 0 };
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
const CofnijIcon = () => (
  <svg {...ikona}>
    <path d="M9 7 4.5 11.5 9 16" />
    <path d="M5 11.5h9a5.5 5.5 0 0 1 0 11h-2" transform="translate(0 -3.2)" />
  </svg>
);
const IskraIcon = () => (
  <svg {...ikona}>
    <path d="M11 4c.7 4.4 2.6 6.300 7 7-4.400.7-6.300 2.600-7 7-.7-4.400-2.600-6.300-7-7 4.400-.7 6.300-2.600 7-7z" />
    <path d="M19 16.500v4M17 18.500h4" />
  </svg>
);

/** Kreator biżuterii: ustawienia i wizualizacja na żywo. Projekt żyje w adresie strony, więc można wysłać do niego link. */
export function Kreator() {
  const { projekt, setProjekt, wczytaj, cofnij, ponow, mozeCofnac, mozePonowic } = useHistoria(PROJEKT_DOMYSLNY);
  const [odczytany, setOdczytany] = useState(false);
  const [ogloszenie, setOgloszenie] = useState("");
  const [skopiowano, setSkopiowano] = useState<"" | "ok" | "blad">("");

  // link ma pierwszeństwo przed ostatnim projektem z pamięci przeglądarki
  useEffect(() => {
    queueMicrotask(() => {
      const zapisany = zLinku(window.location.search) ?? zPamieci();
      if (zapisany) wczytaj(zapisany);
      setOdczytany(true);
    });
  }, [wczytaj]);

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
  const podsumowanie = useMemo(() => policz(projekt, koraliki), [projekt, koraliki]);
  const limit = limity(projekt.typ, projekt.ulozenie);
  const dwaBoki = naDwaBoki(projekt.ulozenie);
  const bok = gladkiBok(projekt);
  const zPrzodu = projekt.ulozenie === "przod";
  const [metalZnakow, setMetalZnakow] = useState<Metal>("zloto");
  const kamieni = suma(projekt.kamienie);
  const zawieszek = suma(projekt.zawieszki);
  const zPerel = projekt.wypelnienie === "perly";
  // pereł, które wypełniają nić albo jeden bok, nie liczę do limitu kamieni
  const perel = koraliki.filter((k) => !k.drobny && k.slug === PERLA).length - (projekt.kamienie[PERLA] ?? 0);
  const zPerlami = `${perel} ${odmiana(perel, "duża perła naturalna", "duże perły naturalne", "dużych pereł naturalnych")}`;

  const zmien = (zmiany: Partial<Projekt>) => setProjekt((p) => ({ ...p, ...zmiany }));
  const zmienKamienie = (jak: (s: Sztuki) => Sztuki) => setProjekt((p) => ({ ...p, kamienie: jak(p.kamienie) }));
  const zmienZawieszki = (jak: (s: Sztuki) => Sztuki) => setProjekt((p) => ({ ...p, zawieszki: jak(p.zawieszki) }));
  const przelaczZawieszke = (slug: string) =>
    zmienZawieszki((s) => (slug in s ? usun(s, slug) : dodaj(s, slug, 1, limit.zawieszki)));
  const wypelnij = (wypelnienie: Wypelnienie) => setProjekt((p) => zmienWypelnienie(p, wypelnienie));
  const losujPonownie = () => setProjekt((p) => ({ ...p, ziarno: ((p.ziarno + Math.ceil(Math.random() * 99998)) % 99999) || 1 }));

  const przelaczKolor = (slug: string) =>
    setProjekt((p) => {
      if (!p.kamyczki.includes(slug)) return p.kamyczki.length < MAX_KOLOROW ? { ...p, kamyczki: [...p.kamyczki, slug] } : p;
      return p.kamyczki.length > 1 ? { ...p, kamyczki: p.kamyczki.filter((k) => k !== slug) } : p;
    });

  const tytul = `${TYPY[projekt.typ].nazwa} ${projekt.dlugosc} cm`;
  const uzyte = [...(zPerel ? [] : projekt.kamyczki), ...(dwaBoki && bok !== PERLA && (zPerel || !projekt.kamyczki.includes(bok)) ? [bok] : [])];
  const kolory = uzyte.map((k) => KAMYCZEK[k].nazwa.toLowerCase()).join(", ");
  const nazwaBoku = bok === PERLA ? "duże perły naturalne" : `kamyczki ${KAMYCZEK[bok].nazwa.toLowerCase()}`;
  const opis = [
    `${tytul}, kolor zapięcia ${METALE[projekt.metal].toLowerCase()}`,
    ...(dwaBoki
      ? [
          `${zPrzodu ? "zapięcie z przodu, każdy bok inny" : "pół na pół"}: ${projekt.strona === "prawa" ? "z lewej" : "z prawej"} ${nazwaBoku}, z drugiej strony kamienie`,
        ]
      : []),
    kamieni
      ? `${kamieni} ${odmiana(kamieni, "kamień naturalny", "kamienie naturalne", "kamieni naturalnych")}: ${Object.entries(projekt.kamienie).map(([slug, n]) => `${KAMIEN[slug].nazwa} ${n}`).join(", ")}`
      : zPerel
        ? "całość z pereł"
        : "bez kamieni naturalnych",
    perel ? `${kamieni && zPerel ? "reszta nici: " : ""}${zPerlami}` : "",
    uzyte.length ? `drobne kamyczki: ${kolory}` : "",
    zawieszek ? `zawieszki: ${podsumowanie.zawieszki.map((z) => `${z.nazwa} ${z.sztuk}`).join(", ")}` : "bez zawieszek",
  ]
    .filter(Boolean)
    .join("; ");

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

  const podpis =
    [
      (kamieni || !perel) && `${kamieni} ${odmiana(kamieni, "kamień", "kamienie", "kamieni")}`,
      perel > 0 && `${perel} ${odmiana(perel, "perła", "perły", "pereł")}`,
    ]
      .filter(Boolean)
      .join(", ") +
    (zawieszek ? `, ${zawieszek} ${odmiana(zawieszek, "zawieszka", "zawieszki", "zawieszek")}` : "");

  // przyciski reagują od razu, a wizualizacja dogania je w wolnej chwili (płynność na telefonie)
  const wiz = useDeferredValue(useMemo(() => ({ projekt, koraliki, opis, tytul, podpis }), [projekt, koraliki, opis, tytul, podpis]));

  return (
    <div className={styles.kreator}>
      <div className={styles.podglad}>
        <Wizualizacja {...wiz} />
        <div className={styles.szybkie}>
          <button type="button" className={styles.zaskocz} onClick={() => setProjekt(zaskoczMnie(projekt))}>
            <IskraIcon />
            Zaskocz mnie
          </button>
          <span className={styles.historia} role="group" aria-label="Historia zmian">
            <button type="button" aria-label="Cofnij zmianę" title="Cofnij (Ctrl+Z)" aria-disabled={!mozeCofnac} onClick={cofnij}>
              <CofnijIcon />
            </button>
            <button type="button" aria-label="Przywróć zmianę" title="Przywróć (Ctrl+Y)" aria-disabled={!mozePonowic} onClick={ponow}>
              <CofnijIcon />
            </button>
          </span>
        </div>
      </div>

      <div className={styles.panel}>
        <section className={`${ui.card} ${styles.karta}`} aria-label="Rodzaj biżuterii">
          <Wybor<Typ>
            etykieta="Rodzaj"
            nazwa="typ"
            wartosc={projekt.typ}
            opcje={(Object.keys(TYPY) as Typ[]).map((t) => [t, TYPY[t].nazwa])}
            onZmiana={(typ) => setProjekt((p) => zmienTyp(p, typ))}
          />
          <Dlugosc typ={projekt.typ} wartosc={projekt.dlugosc} onZmiana={(dlugosc) => zmien({ dlugosc })} />
          <Wybor<Metal>
            etykieta="Kolor zapięcia"
            nazwa="metal"
            wartosc={projekt.metal}
            opcje={(Object.keys(METALE) as Metal[]).map((m) => [m, METALE[m]])}
            klasa={(m) => styles[m]}
            onZmiana={(metal) => zmien({ metal })}
          />
          <p className={styles.uwaga}>
            {nbsp(
              zPrzodu
                ? "Zapięcie wisi z przodu: przez kółko przekłada się poprzeczkę."
                : "Zapięcie jest z tyłu. Z bliska pokaże je ujęcie „Zapięcie” w Studiu 3D.",
            )}
          </p>
          <div className={styles.wybor} role="group" aria-labelledby="kr-zestawy">
            <p id="kr-zestawy" className={styles.etykieta}>
              Zacznij od gotowego zestawu
            </p>
            <div className={styles.opcje}>
              {ZESTAWY.map((z) => (
                <button key={z.nazwa} type="button" className={styles.zestaw} onClick={() => setProjekt((p) => zZestawu(p, z))}>
                  {nbsp(z.nazwa)}
                </button>
              ))}
            </div>
          </div>
        </section>

        <section className={`${ui.card} ${styles.karta}`} aria-labelledby="kr-kamienie">
          <Naglowek id="kr-kamienie" tytul="Kamienie naturalne" pusty={!kamieni && !zPerel} onWyczysc={() => zmien({ kamienie: {}, wypelnienie: "kamyczki" })} />
          <Paleta
            etykieta="Wybierz kamienie"
            pozycje={KAMIENIE_KREATORA}
            sztuki={zPerel ? { ...projekt.kamienie, [PERLA]: perel } : projekt.kamienie}
            onKlik={(slug) =>
              zPerel && slug === PERLA
                ? zmien({ wypelnienie: "kamyczki" })
                : zmienKamienie((s) => (slug in s ? usun(s, slug) : dodaj(s, slug, Math.ceil(limit.kamienie / 4), limit.kamienie)))
            }
          />
          <div className={styles.wskaznik}>
            <p>
              Wybrane kamienie: <strong>{kamieni}</strong> z{"\u00a0"}
              {limit.kamienie}
            </p>
            <div className={styles.pasek} aria-hidden="true">
              {Object.entries(projekt.kamienie).map(([slug, n]) => (
                <span key={slug} style={{ flexGrow: n, background: KAMIEN[slug].kolor }} />
              ))}
              <span style={{ flexGrow: limit.kamienie - kamieni }} />
            </div>
          </div>
          <ListaSztuk
            sztuki={projekt.kamienie}
            pozycja={KAMIEN}
            pelno={kamieni >= limit.kamienie}
            onZmiana={(slug, n) => zmienKamienie((s) => ustawSztuki(s, slug, n, limit.kamienie))}
          />
          {PERLA in projekt.kamienie && (
            <button
              type="button"
              className={`${ui.pill} ${ui.pillOutline}`}
              onClick={() => setProjekt((p) => ({ ...p, wypelnienie: "perly", kamienie: {}, ulozenie: dwaBoki ? "srodek" : p.ulozenie }))}
            >
              {projekt.typ === "naszyjnik" ? "Cały naszyjnik z pereł" : "Cała bransoletka z pereł"}
            </button>
          )}
          {Object.keys(projekt.kamienie).length > 1 && (
            <button type="button" className={styles.tekstowy} onClick={() => zmienKamienie((s) => poRowno(s, limit.kamienie))}>
              Rozdziel po{"\u00a0"}równo
            </button>
          )}
          <Wybor<Ulozenie>
            etykieta="Ułożenie kamieni"
            nazwa="ulozenie"
            wartosc={projekt.ulozenie}
            opcje={(Object.keys(ULOZENIA) as Ulozenie[]).map((u) => [u, ULOZENIA[u]])}
            onZmiana={(ulozenie) => setProjekt((p) => zmienUlozenie(p, ulozenie))}
          />
          {dwaBoki && (
            <>
              <p className={styles.uwaga}>
                {nbsp(
                  zPrzodu
                    ? "Zapięcie jest na środku, od strony klatki piersiowej. Po jednej jego stronie są kamienie, a druga jest gładka."
                    : "Jeden bok jest gładki, a na środku drugiego są kamienie.",
                )}
              </p>
              <Wybor<Strona>
                etykieta="Z której strony kamienie (patrząc na podgląd)"
                nazwa="strona"
                wartosc={projekt.strona}
                opcje={(Object.keys(STRONY) as Strona[]).map((s) => [s, STRONY[s]])}
                onZmiana={(strona) => zmien({ strona })}
              />
              <div className={styles.wybor} role="group" aria-labelledby="kr-bok">
                <p id="kr-bok" className={styles.etykieta}>
                  Z czego gładki bok
                </p>
                <ul className={styles.kolory}>
                  {!zPerel && (
                    <li>
                      <button type="button" className={styles.kolor} aria-pressed={bok === PERLA} onClick={() => zmien({ bok: PERLA })}>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={KAMIEN[PERLA].zdjecie} alt="" width={22} height={22} />
                        Duże perły
                      </button>
                    </li>
                  )}
                  {KAMYCZKI.map((k) => (
                    <li key={k.slug}>
                      <button type="button" className={styles.kolor} aria-pressed={bok === k.slug} onClick={() => zmien({ bok: k.slug })}>
                        <Kamyczki slugi={[k.slug, k.slug, k.slug]} />
                        {k.nazwa}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
          {(kamieni > 0 || perel > 0) && (
            <button type="button" className={`${ui.pill} ${ui.pillOutline}`} onClick={losujPonownie}>
              {projekt.ulozenie === "losowo" ? "Wylosuj ponownie" : "Wylosuj inne egzemplarze"}
            </button>
          )}
          <p className={styles.uwaga}>
            {nbsp("To zdjęcia prawdziwych kamieni, a ich wymiary są przybliżone. Egzemplarze dobierają się losowo, bo każdy ma inny kształt i rysunek.")}
          </p>
          <p className={styles.uwaga}>
            {zPerel
              ? nbsp(`Reszta nici: ${zPerlami}. `)
              : nbsp(`Resztę ${dwaBoki ? "boku z kamieniami" : "nici"} wypełniają drobne kamyczki. Tylko z pereł można zrobić całość. `)}
            {nbsp("Chcesz całość z innych kamieni naturalnych? ")}
            <Link href="/kontakt">Napisz do{"\u00a0"}mnie</Link>
            {nbsp(", wycenię ją osobno.")}
          </p>
        </section>

        <section className={`${ui.card} ${styles.karta}`} aria-labelledby="kr-kamyczki">
          <div className={styles.naglowek}>
            <h2 id="kr-kamyczki" className={ui.cardTitle}>
              {dwaBoki ? "Reszta boku z\u00a0kamieniami" : "Reszta nici"}
            </h2>
            {!zPerel && (
              <p className={styles.razem}>
                <strong>{projekt.kamyczki.length}</strong> z{"\u00a0"}
                {MAX_KOLOROW} kolorów
              </p>
            )}
          </div>
          <Wybor<Wypelnienie>
            etykieta="Czym ją wypełnić"
            nazwa="wypelnienie"
            wartosc={projekt.wypelnienie}
            opcje={(Object.keys(WYPELNIENIA) as Wypelnienie[]).map((w) => [w, nbsp(WYPELNIENIA[w])])}
            onZmiana={wypelnij}
          />
          <ul hidden={zPerel} className={styles.kolory} aria-label={`Wybierz od 1 do ${MAX_KOLOROW} kolorów`}>
            {KAMYCZKI.map((k) => {
              const wybrany = projekt.kamyczki.includes(k.slug);
              const zablokowany = wybrany ? projekt.kamyczki.length === 1 : projekt.kamyczki.length >= MAX_KOLOROW;
              return (
                <li key={k.slug}>
                  <button
                    type="button"
                    className={styles.kolor}
                    aria-pressed={wybrany}
                    aria-disabled={zablokowany}
                    onClick={() => przelaczKolor(k.slug)}
                  >
                    <Kamyczki slugi={[k.slug, k.slug, k.slug]} />
                    {k.nazwa}
                  </button>
                </li>
              );
            })}
          </ul>
        </section>

        <section className={`${ui.card} ${styles.karta}`} aria-labelledby="kr-zawieszki">
          <Naglowek id="kr-zawieszki" tytul="Zawieszki" pusty={!zawieszek} onWyczysc={() => zmien({ zawieszki: {} })} />
          <Paleta
            etykieta="Wybierz zawieszki"
            pozycje={ZAWIESZKI.filter((z) => !z.litera && !z.znak)}
            sztuki={projekt.zawieszki}
            duze
            onKlik={przelaczZawieszke}
          />
          <div className={styles.znaki}>
            <h3 id="kr-znaki">Znaki zodiaku</h3>
            <Wybor<Metal>
              etykieta="Kolor znaków"
              nazwa="znaki"
              wartosc={metalZnakow}
              opcje={[
                ["zloto", "Złote"],
                ["srebro", "Srebrne"],
              ]}
              klasa={(m) => styles[m]}
              onZmiana={setMetalZnakow}
            />
            <Paleta
              etykieta={`Znaki zodiaku, ${metalZnakow === "zloto" ? "złote" : "srebrne"}`}
              pozycje={ZAWIESZKI.filter((z) => z.znak && z.metal === metalZnakow).map((z) => ({ ...z, nazwa: z.znak! }))}
              sztuki={projekt.zawieszki}
              onKlik={przelaczZawieszke}
            />
          </div>
          <div className={styles.litery} role="group" aria-labelledby="kr-litery">
            <h3 id="kr-litery">Złote literki</h3>
            {ZAWIESZKI.map(
              ({ slug, nazwa, litera }) =>
                litera && (
                  <button
                    key={slug}
                    type="button"
                    aria-label={nazwa}
                    aria-pressed={slug in projekt.zawieszki}
                    onClick={() => przelaczZawieszke(slug)}
                  >
                    {litera}
                  </button>
                ),
            )}
          </div>
          <ListaSztuk
            sztuki={projekt.zawieszki}
            pozycja={ZAWIESZKA}
            pelno={zawieszek >= limit.zawieszki}
            onZmiana={(slug, n) => zmienZawieszki((s) => ustawSztuki(s, slug, n, limit.zawieszki))}
          />
          {zawieszek > 0 && (
            <Wybor<Gdzie>
              etykieta="Gdzie mają wisieć"
              nazwa="gdzie"
              wartosc={projekt.gdzie}
              opcje={(Object.keys(MIEJSCA) as Gdzie[]).map((g) => [g, MIEJSCA[g]])}
              onZmiana={(gdzie) => zmien({ gdzie })}
            />
          )}
          {zawieszek > 0 && projekt.gdzie === "roznie" && (
            <button type="button" className={`${ui.pill} ${ui.pillOutline}`} onClick={losujPonownie}>
              Inne miejsca
            </button>
          )}
          <p className={styles.uwaga} role="status">
            {zawieszek >= limit.zawieszki
              ? nbsp(`Masz już komplet: ${zawieszek} z ${limit.zawieszki}. Usuń jedną, żeby dodać inną.`)
              : `Najwyżej ${limit.zawieszki} ${odmiana(limit.zawieszki, "zawieszka", "zawieszki", "zawieszek")}.`}
          </p>
        </section>

        <section className={`${ui.card} ${styles.karta}`} aria-labelledby="kr-podsumowanie">
          <div className={styles.naglowek}>
            <h2 id="kr-podsumowanie" className={ui.cardTitle}>
              Twój projekt
            </h2>
            <p className={styles.razem}>{tytul}</p>
          </div>
          <ul className={styles.sztuki}>
            {podsumowanie.kamienie.map((s) => (
              <li key={s.slug}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={KAMIEN[s.slug].zdjecie} alt="" width={26} height={26} />
                {s.nazwa} - {s.sztuk} szt.
              </li>
            ))}
            {podsumowanie.zawieszki.map((s) => (
              <li key={s.slug}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={ZAWIESZKA[s.slug].zdjecie} alt="" width={26} height={26} />
                {s.nazwa} - {s.sztuk} szt.
              </li>
            ))}
            {uzyte.length > 0 && (
              <li className={styles.drobne}>
                <Kamyczki slugi={uzyte} />
                Drobne kamyczki - ok. {Math.round(podsumowanie.kamyczki / 5) * 5} szt. ({kolory})
              </li>
            )}
          </ul>
          <button type="button" className={ui.pill} onClick={kopiuj}>
            {skopiowano === "ok" ? "Skopiowano link" : skopiowano === "blad" ? "Skopiuj adres strony" : "Skopiuj link do projektu"}
          </button>
          <p className={styles.uwaga}>{nbsp("Podgląd jest orientacyjny - każdy kamień ma swój własny rysunek i odcień.")}</p>
        </section>

        <Wycena link={doLinku(projekt)} opis={opis} />

        <p className="visually-hidden" role="status" aria-live="polite">
          {skopiowano === "ok" ? "Skopiowano link do projektu." : ogloszenie}
        </p>
      </div>
    </div>
  );
}

/** Długość: najpierw rodzaj (jak układa się na szyi albo do jakiego nadgarstka pasuje), potem suwak co do centymetra. */
function Dlugosc({ typ, wartosc, onZmiana }: { typ: Typ; wartosc: number; onZmiana: (cm: number) => void }) {
  const { min, max, rodzaje } = TYPY[typ];
  const wybrany = rodzajDlugosci(typ, wartosc);
  const ustaw = (cm: number) => onZmiana(Math.min(max, Math.max(min, cm)));
  return (
    <div className={styles.wybor} role="group" aria-labelledby="kr-dlugosc">
      <p id="kr-dlugosc" className={styles.etykieta}>
        Długość
      </p>
      <div className={styles.rodzaje} data-typ={typ}>
        {rodzaje.map((r) => (
          <button key={r.nazwa} type="button" aria-pressed={r === wybrany} onClick={() => ustaw(r.typowa)}>
            <strong>{r.nazwa}</strong>
            {r.zakres}
          </button>
        ))}
      </div>
      <div className={styles.miara}>
        <button type="button" aria-label="Krócej o 1 cm" aria-disabled={wartosc <= min} onClick={() => ustaw(wartosc - 1)}>
          <MinusIcon />
        </button>
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={wartosc}
          aria-label="Długość w centymetrach"
          aria-valuetext={`${wartosc} cm, ${wybrany.nazwa}`}
          style={{ "--ile": `${((wartosc - min) / (max - min)) * 100}%` } as React.CSSProperties}
          onChange={(e) => ustaw(Number(e.target.value))}
        />
        <button type="button" aria-label="Dłużej o 1 cm" aria-disabled={wartosc >= max} onClick={() => ustaw(wartosc + 1)}>
          <PlusIcon />
        </button>
        <output>{wartosc} cm</output>
      </div>
      <p className={styles.uwaga}>
        {nbsp(
          typ === "naszyjnik"
            ? `${wybrany.opis} Manekin ma przeciętne wymiary, więc na Tobie naszyjnik może leżeć trochę inaczej.`
            : `${wybrany.opis} Zmierz nadgarstek na styk, zapas jest już wliczony.`,
        )}
      </p>
    </div>
  );
}

type Pozycja = { slug: string; nazwa: string; zdjecie: string; rozmiar?: string };

/** Próbka drobnych kamyczków: kilka obok siebie na nici, takich samych jak na podglądzie. */
function Kamyczki({ slugi }: { slugi: string[] }) {
  const [srednica, naNici] = [17 * 3, 13.5 * 3];
  const lista = slugi.join();
  const rysuj = useCallback(
    (c: HTMLCanvasElement | null) => {
      const g = c?.getContext("2d");
      if (!g) return;
      g.clearRect(0, 0, c!.width, c!.height);
      g.imageSmoothingQuality = "high";
      lista.split(",").forEach((slug, i) => g.drawImage(kamyczek(slug, 0, 1), i * naNici, 0, srednica, srednica));
    },
    [lista, naNici, srednica],
  );
  const w = naNici * (slugi.length - 1) + srednica;
  return <canvas ref={rysuj} className={styles.probka} width={w} height={srednica} style={{ width: w / 3 }} aria-hidden="true" />;
}

function Naglowek({ id, tytul, pusty, onWyczysc }: { id: string; tytul: string; pusty: boolean; onWyczysc: () => void }) {
  return (
    <div className={styles.naglowek}>
      <h2 id={id} className={ui.cardTitle}>
        {tytul}
      </h2>
      <button type="button" className={styles.tekstowy} onClick={onWyczysc} disabled={pusty}>
        Wyczyść<span className="visually-hidden">: {tytul.toLowerCase()}</span>
      </button>
    </div>
  );
}

/** Wszystko do wyboru naraz: dotknięcie dodaje, drugie usuwa; wybrane mają liczbę sztuk. */
function Paleta({
  etykieta,
  pozycje,
  sztuki,
  duze,
  onKlik,
}: {
  etykieta: string;
  pozycje: Pozycja[];
  sztuki: Sztuki;
  duze?: boolean;
  onKlik: (slug: string) => void;
}) {
  return (
    <ul className={styles.paleta} data-duze={duze || undefined} aria-label={etykieta}>
      {pozycje.map((k) => (
        <li key={k.slug}>
          <button type="button" className={styles.kafel} aria-pressed={k.slug in sztuki} onClick={() => onKlik(k.slug)}>
            <span className={styles.kafelZdjecie}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={k.zdjecie} alt="" width={56} height={56} loading="lazy" />
              {k.slug in sztuki && <span className={styles.znaczek}>{sztuki[k.slug]}</span>}
            </span>
            {nbsp(k.nazwa)}
            {k.rozmiar && <span className={styles.rozmiar}>{nbsp(k.rozmiar)}</span>}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Wybrane pozycje z przyciskami minus i plus; minus przy jednej sztuce usuwa. */
function ListaSztuk({
  sztuki,
  pozycja,
  pelno,
  onZmiana,
}: {
  sztuki: Sztuki;
  pozycja: Record<string, Pozycja>;
  pelno: boolean;
  onZmiana: (slug: string, ile: number) => void;
}) {
  const wpisy = Object.entries(sztuki);
  if (!wpisy.length) return null;
  return (
    <ul className={styles.lista}>
      {wpisy.map(([slug, n]) => {
        const { nazwa, zdjecie } = pozycja[slug];
        return (
          <li key={slug}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zdjecie} alt="" width={36} height={36} />
            <span className={styles.nazwa}>{nbsp(nazwa)}</span>
            <span className={styles.licznik}>
              <button type="button" aria-label={n === 1 ? `Usuń: ${nazwa}` : `Mniej: ${nazwa}`} onClick={() => onZmiana(slug, n - 1)}>
                <MinusIcon />
              </button>
              <output aria-label={`${nazwa}: liczba sztuk`}>{n}</output>
              <button type="button" aria-label={`Więcej: ${nazwa}`} aria-disabled={pelno} onClick={() => onZmiana(slug, n + 1)}>
                <PlusIcon />
              </button>
            </span>
          </li>
        );
      })}
    </ul>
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
