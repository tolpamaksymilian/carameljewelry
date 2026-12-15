"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { KAMIENIE_KREATORA } from "@/config/kreator-kamienie";
import { STONES } from "@/lib/stones";
import {
  GOTOWE,
  type Klient,
  RODZAJE,
  type Rodzaj,
  STATUSY,
  type Status,
  type WpisHistorii,
  type Zamowienie,
  adresStrony,
  dzis,
  kiedySlownie,
  kwota,
  nazwaStatusu,
  suma,
  zl,
} from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import { Pole, Strzalki, opisBledu, przesun, sb, usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";
import { Powiadomienia } from "./ZamowieniePowiadomienia";

/** Wiersz tabeli w formularzu: liczby trzymane jako tekst, dopóki nie zapiszesz. */
type Wiersz = {
  klucz: number;
  rodzaj: Rodzaj | "";
  nazwa: string;
  kamienie: string[];
  dlugosc: string;
  ilosc: string;
  cena: string;
  uwagi: string;
};

const pustyWiersz = (klucz: number): Wiersz => ({ klucz, rodzaj: "", nazwa: "", kamienie: [], dlugosc: "", ilosc: "1", cena: "", uwagi: "" });
const jestPusty = (w: Wiersz) => !w.rodzaj && !w.nazwa.trim() && !w.kamienie.length && !w.dlugosc.trim() && !w.cena.trim() && !w.uwagi.trim();
const naTekst = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));

/** Dane, którymi można wypełnić nowe zamówienie, np. z prośby o wycenę. */
export type Wzor = Partial<Pick<Zamowienie, "nazwa" | "klient" | "klient_email" | "klient_telefon" | "uwagi" | "link_projektu">>;

const formularz = (x: Zamowienie | null) => ({
  nazwa: x?.nazwa ?? "",
  status: x?.status ?? ("nowe" as Status),
  data_przyjecia: x?.data_przyjecia ?? dzis(),
  termin: x?.termin ?? "",
  data_wykonania: x?.data_wykonania ?? "",
  klient: x?.klient ?? "",
  klient_email: x?.klient_email ?? "",
  klient_telefon: x?.klient_telefon ?? "",
  klient_adres: x?.klient_adres ?? "",
  zaplacono: x?.zaplacono ? naTekst(x.zaplacono) : "",
  uwagi: x?.uwagi ?? "",
  link_projektu: x?.link_projektu ?? "",
  pozycje: x?.zamowienia_pozycje.length
    ? x.zamowienia_pozycje.map(
        (p): Wiersz => ({
          klucz: p.id,
          rodzaj: p.rodzaj,
          nazwa: p.nazwa,
          kamienie: p.kamienie,
          dlugosc: p.dlugosc,
          ilosc: String(p.ilosc),
          cena: p.cena === null ? "" : naTekst(p.cena),
          uwagi: p.uwagi,
        }),
      )
    : [pustyWiersz(0)],
});

/** Formularz zamówienia: dane, osoba, tabela pozycji, historia statusów i wiadomości dla klienta. */
export function ZamowienieEdytor({
  zamowienie,
  wzor,
  uzywaneKamienie,
  klienci,
  onZamknij,
  onZapisano,
  onUsunieto,
  onOdswiez,
}: {
  zamowienie: Zamowienie | null;
  wzor?: Wzor;
  uzywaneKamienie: string[];
  klienci: Klient[];
  onZamknij: () => void;
  onZapisano: (id: number) => Promise<void>;
  onUsunieto: () => void;
  onOdswiez: () => void;
}) {
  const { info, ustawNiezapisane } = usePanel();
  const [poczatek] = useState(() => formularz(zamowienie));
  const [f, setF] = useState(() => ({ ...poczatek, ...wzor }));
  const [pracuje, setPracuje] = useState(false);
  const nastepny = useRef(-1);

  const zmieniony = JSON.stringify(f) !== JSON.stringify(poczatek);
  useEffect(() => {
    ustawNiezapisane(zmieniony);
    if (!zmieniony) return;
    const pytaj = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", pytaj);
    return () => {
      ustawNiezapisane(false);
      window.removeEventListener("beforeunload", pytaj);
    };
  }, [zmieniony, ustawNiezapisane]);

  const podpowiedzi = useMemo(
    () => [...new Set([...KAMIENIE_KREATORA.map((k) => k.nazwa), ...STONES.map((s) => s.name), ...uzywaneKamienie])].sort((a, b) => a.localeCompare(b, "pl")),
    [uzywaneKamienie],
  );

  const ustaw = <K extends keyof typeof f>(k: K, v: (typeof f)[K]) => setF((s) => ({ ...s, [k]: v }));
  const ustawPozycje = (zmien: (p: Wiersz[]) => Wiersz[]) => setF((s) => ({ ...s, pozycje: zmien(s.pozycje) }));
  const ustawWiersz = (klucz: number, dane: Partial<Wiersz>) => ustawPozycje((p) => p.map((w) => (w.klucz === klucz ? { ...w, ...dane } : w)));
  const dodajWiersz = (wzor?: Wiersz) => {
    const klucz = nastepny.current--;
    ustawPozycje((p) => {
      const i = wzor ? p.indexOf(wzor) + 1 : p.length;
      return [...p.slice(0, i), wzor ? { ...wzor, klucz } : pustyWiersz(klucz), ...p.slice(i)];
    });
  };
  const usunWiersz = (w: Wiersz) => {
    const pusty = pustyWiersz(nastepny.current--);
    ustawPozycje((p) => (p.length > 1 ? p.filter((y) => y !== w) : [pusty]));
  };

  /** Liczby z tabeli; niepoprawne wpisy liczą się jako brak ceny / 1 sztuka. */
  const policzone = f.pozycje.map((w) => {
    const cena = kwota(w.cena);
    const ilosc = Number(w.ilosc);
    return { cena: Number.isNaN(cena) ? null : cena, ilosc: Number.isInteger(ilosc) && ilosc > 0 ? ilosc : 1 };
  });
  const razem = suma(policzone);
  const zaplacono = kwota(f.zaplacono) || 0;
  const roznica = Math.round((razem - zaplacono) * 100) / 100;

  function blad(): string | null {
    if (!f.nazwa.trim()) return "Wpisz nazwę zamówienia.";
    if (!f.data_przyjecia) return "Podaj datę przyjęcia.";
    if (f.klient_email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(f.klient_email.trim())) return "Sprawdź adres e-mail w części „Dla kogo”.";
    if (adresStrony(f.link_projektu) === null) return "Sprawdź link do projektu - powinien zaczynać się od https://.";
    if (Number.isNaN(kwota(f.zaplacono))) return "Wpłaconą kwotę wpisz jako liczbę, np. 50 albo 49,90.";
    for (const [i, w] of f.pozycje.entries()) {
      if (jestPusty(w)) continue;
      const ilosc = Number(w.ilosc);
      if (!w.rodzaj) return `Pozycja ${i + 1}: wybierz rodzaj.`;
      if (!Number.isInteger(ilosc) || ilosc < 1 || ilosc > 999) return `Pozycja ${i + 1}: ilość musi być liczbą od 1 do 999.`;
      if (Number.isNaN(kwota(w.cena))) return `Pozycja ${i + 1}: cenę wpisz jako liczbę, np. 180 albo 179,90.`;
    }
    return null;
  }

  async function zapisz(e: React.FormEvent) {
    e.preventDefault();
    const b = blad();
    if (b) return info(b, true);
    setPracuje(true);
    const { data, error } = await sb().rpc("zapisz_zamowienie", {
      p_id: zamowienie?.id ?? null,
      p_dane: {
        nazwa: f.nazwa.trim(),
        status: f.status,
        data_przyjecia: f.data_przyjecia,
        termin: f.termin || null,
        data_wykonania: f.data_wykonania || null,
        klient: f.klient.trim(),
        klient_email: f.klient_email.trim(),
        klient_telefon: f.klient_telefon.trim(),
        klient_adres: f.klient_adres.trim(),
        zaplacono: kwota(f.zaplacono) ?? 0,
        uwagi: f.uwagi.trim(),
        link_projektu: adresStrony(f.link_projektu) ?? "",
      },
      p_pozycje: f.pozycje
        .filter((w) => !jestPusty(w))
        .map((w) => ({
          rodzaj: w.rodzaj,
          nazwa: w.nazwa.trim(),
          kamienie: w.kamienie,
          dlugosc: w.dlugosc.trim(),
          ilosc: Number(w.ilosc),
          cena: kwota(w.cena),
          uwagi: w.uwagi.trim(),
        })),
    });
    if (error) {
      setPracuje(false);
      return info(opisBledu(error), true);
    }
    info(zamowienie ? "Zapisano zamówienie." : `Dodano zamówienie nr\u00a0${data}.`);
    await onZapisano(data as number);
    setPracuje(false);
  }

  async function usun() {
    if (!zamowienie || !confirm(`Usunąć zamówienie nr ${zamowienie.id} „${zamowienie.nazwa}”? Tej operacji nie da się cofnąć.`)) return;
    setPracuje(true);
    const { error } = await sb().from("zamowienia").delete().eq("id", zamowienie.id);
    setPracuje(false);
    if (error) return info(opisBledu(error), true);
    info("Usunięto zamówienie.");
    onUsunieto();
  }

  const zData = GOTOWE.includes(f.status) || f.status === "do_naprawy";
  const projekt = adresStrony(f.link_projektu);

  return (
    <form className={styles.section} onSubmit={zapisz} noValidate>
      <button
        type="button"
        className={styles.back}
        onClick={() => (!zmieniony || confirm("Masz niezapisane zmiany. Wyjść bez zapisywania?")) && onZamknij()}
      >
        ← Wszystkie zamówienia
      </button>
      <h2 className={styles.h2}>{zamowienie ? `Zamówienie nr\u00a0${zamowienie.id}` : "Nowe zamówienie"}</h2>

      <fieldset className={z.calosc} disabled={pracuje}>
        <div className={z.dwie}>
          <section className={`${styles.form} ${z.karta}`} aria-labelledby="zam-dane">
            <h3 id="zam-dane" className={`${styles.h3} ${styles.fieldWide}`}>
              Zamówienie
            </h3>
            <Pole etykieta="Nazwa" szerokie>
              <input type="text" maxLength={200} placeholder="np. Komplet na prezent" value={f.nazwa} onChange={(e) => ustaw("nazwa", e.target.value)} />
            </Pole>
            <Pole etykieta="Status" szerokie={!zData}>
              <select value={f.status} onChange={(e) => ustaw("status", e.target.value as Status)}>
                {STATUSY.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nazwa}
                  </option>
                ))}
              </select>
            </Pole>
            {zData && (
              <Pole etykieta="Data wykonania" podpowiedz={
                  f.status === "do_naprawy"
                    ? "Data pierwszego wykonania - naprawiana sztuka nie liczy się drugi raz."
                    : "Puste pole = dzisiaj. Według tej daty liczy się zestawienie."
                }>
                <input type="date" max="2100-12-31" value={f.data_wykonania} onChange={(e) => ustaw("data_wykonania", e.target.value)} />
              </Pole>
            )}
            <Pole etykieta="Data przyjęcia">
              <input type="date" max="2100-12-31" value={f.data_przyjecia} onChange={(e) => ustaw("data_przyjecia", e.target.value)} />
            </Pole>
            <Pole etykieta="Termin">
              <input type="date" max="2100-12-31" value={f.termin} onChange={(e) => ustaw("termin", e.target.value)} />
            </Pole>
            <Pole etykieta="Link do projektu" szerokie>
              <input
                type="url"
                maxLength={2000}
                placeholder="np. link z kreatora"
                value={f.link_projektu}
                onChange={(e) => ustaw("link_projektu", e.target.value)}
              />
            </Pole>
            {projekt && (
              <a className={`${z.link} ${z.projekt} ${styles.fieldWide}`} href={projekt} target="_blank" rel="noopener noreferrer">
                Otwórz projekt ↗
              </a>
            )}
            <Pole etykieta="Opis i uwagi" szerokie>
              <textarea rows={3} maxLength={5000} placeholder="Ustalenia, życzenia, okazja…" value={f.uwagi} onChange={(e) => ustaw("uwagi", e.target.value)} />
            </Pole>
          </section>

          <section className={`${styles.form} ${z.karta}`} aria-labelledby="zam-osoba">
            <h3 id="zam-osoba" className={`${styles.h3} ${styles.fieldWide}`}>
              Dla kogo
            </h3>
            {klienci.length > 0 && (
              <WyborKlienta
                klienci={klienci}
                onWybor={({ klient, klient_email, klient_telefon, klient_adres }) => setF((s) => ({ ...s, klient, klient_email, klient_telefon, klient_adres }))}
              />
            )}
            <Pole etykieta="Imię i nazwisko" szerokie>
              <input type="text" autoComplete="off" maxLength={200} value={f.klient} onChange={(e) => ustaw("klient", e.target.value)} />
            </Pole>
            <Pole etykieta="Telefon">
              <input type="tel" autoComplete="off" maxLength={40} value={f.klient_telefon} onChange={(e) => ustaw("klient_telefon", e.target.value)} />
            </Pole>
            <Pole etykieta="E-mail">
              <input type="email" autoComplete="off" maxLength={200} value={f.klient_email} onChange={(e) => ustaw("klient_email", e.target.value)} />
            </Pole>
            <Pole etykieta="Adres do wysyłki" szerokie podpowiedz="Wszystkie dane osoby są nieobowiązkowe - wpisz tylko to, co potrzebne.">
              <textarea rows={3} maxLength={500} value={f.klient_adres} onChange={(e) => ustaw("klient_adres", e.target.value)} />
            </Pole>
          </section>
        </div>

        <section className={z.pozycje} aria-labelledby="zam-pozycje">
          <h3 id="zam-pozycje" className={styles.h3}>
            Pozycje
          </h3>
          <datalist id="zam-kamienie">
            {podpowiedzi.map((k) => (
              <option key={k} value={k} />
            ))}
          </datalist>
          <table className={z.tabela}>
            <thead>
              <tr>
                <th scope="col">Lp.</th>
                <th scope="col">Rodzaj</th>
                <th scope="col">Nazwa, opis</th>
                <th scope="col">Użyte kamienie</th>
                <th scope="col">Długość</th>
                <th scope="col">Ilość</th>
                <th scope="col">Cena za szt.</th>
                <th scope="col">Uwagi</th>
              </tr>
            </thead>
            {f.pozycje.map((w, i) => {
              const nr = `Pozycja ${i + 1}`;
              return (
                <tbody key={w.klucz}>
                  <tr>
                    <td className={z.lp}>{i + 1}</td>
                    <td data-nazwa="Rodzaj">
                      <select aria-label={`${nr}: rodzaj`} value={w.rodzaj} onChange={(e) => ustawWiersz(w.klucz, { rodzaj: e.target.value as Rodzaj })}>
                        <option value="" disabled>
                          wybierz
                        </option>
                        {RODZAJE.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.nazwa}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td data-nazwa="Nazwa, opis">
                      <textarea aria-label={`${nr}: nazwa, opis`} rows={2} maxLength={300} value={w.nazwa} onChange={(e) => ustawWiersz(w.klucz, { nazwa: e.target.value })} />
                    </td>
                    <td data-nazwa="Użyte kamienie">
                      <Kamienie etykieta={`${nr}: użyte kamienie`} lista={w.kamienie} znane={podpowiedzi} onZmiana={(kamienie) => ustawWiersz(w.klucz, { kamienie })} />
                    </td>
                    <td data-nazwa="Długość">
                      <input aria-label={`${nr}: długość`} maxLength={60} placeholder="cm" value={w.dlugosc} onChange={(e) => ustawWiersz(w.klucz, { dlugosc: e.target.value })} />
                    </td>
                    <td data-nazwa="Ilość">
                      <input aria-label={`${nr}: ilość`} inputMode="numeric" maxLength={3} value={w.ilosc} onChange={(e) => ustawWiersz(w.klucz, { ilosc: e.target.value })} />
                    </td>
                    <td data-nazwa="Cena za szt.">
                      <input
                        aria-label={`${nr}: cena za sztukę w złotych`}
                        inputMode="decimal"
                        maxLength={12}
                        placeholder="zł"
                        value={w.cena}
                        onChange={(e) => ustawWiersz(w.klucz, { cena: e.target.value })}
                      />
                    </td>
                    <td data-nazwa="Uwagi">
                      <textarea aria-label={`${nr}: uwagi`} rows={2} maxLength={2000} value={w.uwagi} onChange={(e) => ustawWiersz(w.klucz, { uwagi: e.target.value })} />
                    </td>
                  </tr>
                  <tr className={z.narzedzia}>
                    <td />
                    <td colSpan={7}>
                      <div>
                        <span className={z.wartosc}>{policzone[i].cena !== null && `Wartość: ${zl(suma([policzone[i]]))}`}</span>
                        <button type="button" className={z.link} onClick={() => dodajWiersz(w)} aria-label={`Powiel pozycję ${i + 1}`}>
                          Powiel
                        </button>
                        <button type="button" className={styles.linkDanger} onClick={() => usunWiersz(w)} aria-label={`Usuń pozycję ${i + 1}`}>
                          Usuń
                        </button>
                        {f.pozycje.length > 1 && (
                          <Strzalki
                            nazwa={nr}
                            gora={i > 0}
                            dol={i < f.pozycje.length - 1}
                            onGora={() => ustawPozycje((p) => przesun(p, i, -1))}
                            onDol={() => ustawPozycje((p) => przesun(p, i, 1))}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                </tbody>
              );
            })}
          </table>
          <p className={`${styles.hint} ${z.podpowiedz}`}>
            Komplet (np. naszyjnik z&nbsp;bransoletką) wpisz jako jedną pozycję - w&nbsp;zestawieniu liczy się jako komplet, a&nbsp;nie jako osobny naszyjnik i&nbsp;bransoletka.
          </p>

          <div className={z.podsumowanie}>
            <button type="button" className={styles.secondary} onClick={() => dodajWiersz()}>
              + Dodaj pozycję
            </button>
            <dl className={z.sumy}>
              <div>
                <dt>Razem</dt>
                <dd>{zl(razem)}</dd>
              </div>
              <div>
                <dt>
                  <label htmlFor="zam-zaplacono">Wpłacono</label>
                </dt>
                <dd>
                  <input id="zam-zaplacono" inputMode="decimal" maxLength={12} placeholder="0" value={f.zaplacono} onChange={(e) => ustaw("zaplacono", e.target.value)} />
                  {"\u00a0zł"}
                </dd>
              </div>
              <div>
                <dt>{roznica < 0 ? "Nadpłata" : "Zostało"}</dt>
                <dd>{zl(Math.abs(roznica))}</dd>
              </div>
            </dl>
          </div>
        </section>
      </fieldset>

      <div className={`${styles.stickySave} ${z.zapis}`}>
        <p className={styles.muted}>{zmieniony ? "Masz niezapisane zmiany." : zamowienie ? "Wszystko zapisane." : "Uzupełnij i\u00a0zapisz."}</p>
        <button type="submit" className={styles.primary} disabled={pracuje || (!zmieniony && Boolean(zamowienie))}>
          {pracuje ? "Zapisywanie…" : zamowienie ? "Zapisz zamówienie" : "Dodaj zamówienie"}
        </button>
      </div>

      {zamowienie && <Historia wpisy={zamowienie.zamowienia_historia} onZapisano={onOdswiez} />}

      <Powiadomienia
        email={f.klient_email}
        telefon={f.klient_telefon}
        status={f.status}
        zapisane={Boolean(zamowienie) && !zmieniony}
        wyslane={zamowienie?.zamowienia_wyslane ?? []}
        onWyslano={onOdswiez}
        dane={{
          id: zamowienie?.id ?? 0,
          nazwa: f.nazwa.trim(),
          klient: f.klient.trim(),
          data_przyjecia: f.data_przyjecia || dzis(),
          termin: f.termin || null,
          data_wykonania: f.data_wykonania || null,
          zaplacono,
          pozycje: f.pozycje.flatMap((w, i) =>
            w.rodzaj ? [{ rodzaj: w.rodzaj, nazwa: w.nazwa.trim(), kamienie: w.kamienie, dlugosc: w.dlugosc.trim(), ...policzone[i] }] : [],
          ),
        }}
      />

      {zamowienie && (
        <button type="button" className={`${styles.danger} ${z.usun}`} disabled={pracuje} onClick={usun}>
          Usuń zamówienie
        </button>
      )}
    </form>
  );
}

/** Lista kamieni w jednej komórce: wybór z podpowiedzi albo własny wpis (Enter lub przecinek dodaje). */
function Kamienie({ etykieta, lista, znane, onZmiana }: { etykieta: string; lista: string[]; znane: string[]; onZmiana: (l: string[]) => void }) {
  const [tekst, setTekst] = useState("");

  function dodaj(wpis: string) {
    const nowe = [...lista];
    for (const czesc of wpis.split(",")) {
      const t = czesc.trim().slice(0, 80);
      if (!t) continue;
      // „perła” → „Perła”, jeśli taki kamień jest już na liście podpowiedzi
      const nazwa = znane.find((k) => k.toLowerCase() === t.toLowerCase()) ?? t;
      if (!nowe.some((k) => k.toLowerCase() === nazwa.toLowerCase())) nowe.push(nazwa);
    }
    if (nowe.length !== lista.length) onZmiana(nowe);
    setTekst("");
  }

  return (
    <div className={z.kamienie}>
      {lista.map((k) => (
        <span key={k} className={z.kamien}>
          {k}
          <button type="button" onClick={() => onZmiana(lista.filter((y) => y !== k))} aria-label={`Usuń: ${k}`}>
            ×
          </button>
        </span>
      ))}
      <input
        list="zam-kamienie"
        autoComplete="off"
        aria-label={etykieta}
        placeholder="dodaj kamień"
        value={tekst}
        onChange={(e) => {
          const v = e.target.value;
          // wybór z listy podpowiedzi wstawia cały tekst naraz, zwykłe pisanie - po literze
          const typ = (e.nativeEvent as InputEvent).inputType;
          if (v.includes(",") || ((!typ || typ === "insertReplacementText") && znane.includes(v))) dodaj(v);
          else setTekst(v);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            dodaj(tekst);
          } else if (e.key === "Backspace" && !tekst && lista.length) onZmiana(lista.slice(0, -1));
        }}
        onBlur={() => tekst.trim() && dodaj(tekst)}
      />
    </div>
  );
}

/** Szukanie osoby z dotychczasowych zamówień i próśb o wycenę; wybór wypełnia cztery pola „Dla kogo”. */
function WyborKlienta({ klienci, onWybor }: { klienci: Klient[]; onWybor: (k: Klient) => void }) {
  const [tekst, setTekst] = useState("");
  const [otwarte, setOtwarte] = useState(false);
  const poleRef = useRef<HTMLDivElement>(null);

  // Telefon może zabrać fokus z wyszukiwarki przed kliknięciem wyniku.
  // Zamykamy listę dopiero przy interakcji poza całym polem.
  useEffect(() => {
    if (!otwarte) return;
    function zamknijPozaPolem(e: Event) {
      if (e.target instanceof Node && !poleRef.current?.contains(e.target)) setOtwarte(false);
    }
    document.addEventListener("pointerdown", zamknijPozaPolem, true);
    document.addEventListener("focusin", zamknijPozaPolem, true);
    return () => {
      document.removeEventListener("pointerdown", zamknijPozaPolem, true);
      document.removeEventListener("focusin", zamknijPozaPolem, true);
    };
  }, [otwarte]);
  const szukane = tekst.trim().toLowerCase();
  const cyfry = szukane.replace(/\D/g, "");
  const pasujace = klienci.filter(
    (k) =>
      !szukane ||
      `${k.klient} ${k.klient_email}`.toLowerCase().includes(szukane) ||
      (cyfry.length >= 3 && k.klient_telefon.replace(/\D/g, "").includes(cyfry)),
  );

  return (
    <div
      className={`${styles.field} ${styles.fieldWide} ${z.klienci}`}
      ref={poleRef}
      onKeyDown={(e) => e.key === "Escape" && setOtwarte(false)}
    >
      <label htmlFor="zam-klienci">
        <span>Wybierz z&nbsp;bazy klientów</span>
      </label>
      <input
        id="zam-klienci"
        type="search"
        autoComplete="off"
        placeholder="Szukaj: imię, telefon, e-mail…"
        value={tekst}
        onFocus={() => setOtwarte(true)}
        onClick={() => setOtwarte(true)}
        onChange={(e) => {
          setTekst(e.target.value);
          setOtwarte(true);
        }}
        onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      />
      {otwarte && (
        <ul className={z.klienciLista}>
          {pasujace.slice(0, 8).map((k, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => {
                  onWybor(k);
                  setTekst("");
                  setOtwarte(false);
                }}
              >
                <strong>{k.klient || k.klient_email || k.klient_telefon}</strong>
                <small>
                  {[k.klient && k.klient_telefon, k.klient && k.klient_email, k.zamowien ? `zamówienia: ${k.zamowien}` : "prośba o wycenę"].filter(Boolean).join(" · ")}
                </small>
              </button>
            </li>
          ))}
          {pasujace.length === 0 && <li className={z.klienciBrak}>Nie ma takiej osoby w&nbsp;bazie - wpisz dane niżej.</li>}
        </ul>
      )}
    </div>
  );
}

/** Kolejne statusy zamówienia. Wpisy dodaje baza, tu można dopisać notatkę, np. co było do naprawy. */
function Historia({ wpisy, onZapisano }: { wpisy: WpisHistorii[]; onZapisano: () => void }) {
  const { info } = usePanel();

  async function zapisz(w: WpisHistorii, notatka: string) {
    if (notatka.trim() === w.notatka) return;
    const { error } = await sb().from("zamowienia_historia").update({ notatka: notatka.trim() }).eq("id", w.id);
    if (error) return info(opisBledu(error), true);
    info("Zapisano notatkę w\u00a0historii.");
    onZapisano();
  }

  return (
    <section className={z.pozycje} aria-labelledby="zam-historia">
      <h3 id="zam-historia" className={styles.h3}>
        Historia
      </h3>
      <ol className={z.historia}>
        {wpisy.map((w) => (
          <li key={w.id}>
            <span className={z.znacznik} data-status={w.status}>
              {nazwaStatusu(w.status)}
            </span>
            <time dateTime={w.kiedy}>{kiedySlownie(w.kiedy)}</time>
            <input
              maxLength={500}
              aria-label={`Notatka: ${nazwaStatusu(w.status)}, ${kiedySlownie(w.kiedy)}`}
              placeholder="dopisz notatkę"
              defaultValue={w.notatka}
              onBlur={(e) => zapisz(w, e.target.value)}
              onKeyDown={(e) => {
                if (e.key !== "Enter") return;
                e.preventDefault();
                e.currentTarget.blur();
              }}
            />
          </li>
        ))}
      </ol>
      <p className={`${styles.hint} ${z.podpowiedz}`}>Każda zmiana statusu dopisuje się tu sama. Notatka zapisuje się po wyjściu z&nbsp;pola.</p>
    </section>
  );
}
