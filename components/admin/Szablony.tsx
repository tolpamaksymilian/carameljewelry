"use client";

import { useCallback, useEffect, useState } from "react";
import { htmlSprzedazy, tematSprzedazy } from "@/lib/sprzedaz";
import { GRUPY, type Grupa, KLUCZE_SZABLONOW, type KluczSzablonu, SZABLONY, type Szablony as Teksty, zlozSzablony } from "@/lib/szablony";
import { htmlWiadomosci, tematWiadomosci, wiadomosc } from "@/lib/wiadomosci";
import { htmlWyceny, tematWyceny, trescWyceny } from "@/lib/wycena";
import type { DlaKlienta, Zapytanie } from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import { PodgladMaila, opisBledu, sb, usePanel } from "./wspolne";

// zmyślone dane, tylko do podglądu w tej zakładce
const ZAMOWIENIE: DlaKlienta = {
  id: 123,
  nazwa: "Przykład",
  klient: "Przykładowa Osoba",
  data_przyjecia: "2026-12-01",
  termin: "2026-12-20",
  data_wykonania: "2026-12-18",
  zaplacono: 0,
  pozycje: [{ rodzaj: "naszyjnik", nazwa: "", kamienie: ["Granat", "Perły"], dlugosc: "45", ilosc: 1, cena: 100 }],
};
const PROSBA: Zapytanie = {
  id: 1,
  kiedy: "2026-12-01T12:00:00Z",
  imie: "Przykładowa Osoba",
  email: "",
  telefon: "",
  wiadomosc: "",
  projekt: "?typ=naszyjnik",
  opis: "Naszyjnik 45 cm, 9 × Granat",
  zalatwione: false,
  zamowienie_id: null,
};

function przyklad(grupa: Grupa, s: Teksty): { temat: string; html: string } {
  if (grupa === "wycena" || grupa === "wspolne") return { temat: tematWyceny(s), html: htmlWyceny(PROSBA, { cena: 100, czas: "" }, trescWyceny(PROSBA, s), s) };
  if (grupa === "sprzedaz") {
    const d = { numer: "123/2026", data: "2026-12-20", sprzedawca: "Imię i nazwisko", nabywca: "Przykładowa Osoba", platnosc: "przelew" as const, inny: "", dataZaplaty: "2026-12-20" };
    return { temat: tematSprzedazy(d, s), html: htmlSprzedazy(ZAMOWIENIE, d, s) };
  }
  return { temat: tematWiadomosci(grupa, ZAMOWIENIE, s), html: htmlWiadomosci(grupa, ZAMOWIENIE, wiadomosc(grupa, ZAMOWIENIE, s), s) };
}

/** Panel → E-maile: teksty wiadomości do klientów, z podglądem na przykładowych danych. Działają od razu po zapisaniu. */
export function Szablony() {
  const { info, ustawNiezapisane } = usePanel();
  const [zapisane, setZapisane] = useState<Teksty | null>(null);
  const [edycje, setEdycje] = useState<Partial<Teksty>>({});
  const [grupa, setGrupa] = useState<Grupa>("wycena");
  const [zapisuje, setZapisuje] = useState(false);

  const wczytaj = useCallback(async () => {
    const { data, error } = await sb().from("szablony").select("klucz, tresc");
    if (error) info(opisBledu(error), true);
    setZapisane(zlozSzablony(data ?? []));
  }, [info]);
  useEffect(() => {
    queueMicrotask(wczytaj);
  }, [wczytaj]);

  const zmienione = zapisane ? KLUCZE_SZABLONOW.filter((k) => edycje[k] !== undefined && edycje[k] !== zapisane[k]) : [];
  const saZmiany = zmienione.length > 0;
  useEffect(() => {
    ustawNiezapisane(saZmiany);
    return () => ustawNiezapisane(false);
  }, [saZmiany, ustawNiezapisane]);

  if (!zapisane) return <p className={styles.muted}>Wczytywanie szablonów…</p>;

  const teraz = zlozSzablony(KLUCZE_SZABLONOW.map((klucz) => ({ klucz, tresc: edycje[klucz] ?? zapisane[klucz] })));
  const ustaw = (k: KluczSzablonu, v: string) => setEdycje((s) => ({ ...s, [k]: v }));
  const opis = GRUPY.find((g) => g.id === grupa)!.opis;
  const podglad = przyklad(grupa, teraz);

  async function zapisz() {
    setZapisuje(true);
    const { error } = await sb()
      .from("szablony")
      .upsert(zmienione.map((klucz) => ({ klucz, tresc: teraz[klucz] })), { onConflict: "klucz" });
    setZapisuje(false);
    if (error) return info(opisBledu(error), true);
    setZapisane(teraz);
    setEdycje({});
    info("Zapisano. Nowe e-maile będą już z\u00a0tymi tekstami.");
  }

  return (
    <div className={styles.section}>
      <div className={styles.sectionHead}>
        <div>
          <h2 className={styles.h2}>E-maile do klientów</h2>
          <p className={styles.muted}>
            Gotowe teksty wiadomości. W&nbsp;treści możesz użyć <code>{"{nr}"}</code> (numer zamówienia) i&nbsp;<code>{"{imie}"}</code> (imię). Puste pole = tekst
            domyślny.
          </p>
        </div>
      </div>

      <div className={styles.tabsSmall} role="tablist" aria-label="Rodzaj e-maila">
        {GRUPY.map((g) => (
          <button key={g.id} type="button" role="tab" aria-selected={grupa === g.id} className={styles.tabSmall} onClick={() => setGrupa(g.id)}>
            {g.nazwa}
          </button>
        ))}
      </div>

      <div className={styles.dwaPanele}>
        <div className={`${styles.form} ${styles.formJeden}`}>
          <p className={styles.muted}>{opis}</p>
          {KLUCZE_SZABLONOW.filter((k) => SZABLONY[k].grupa === grupa).map((k) => {
            const wartosc = edycje[k] ?? zapisane[k];
            return (
              <div key={k} className={styles.field}>
                <label htmlFor={`szablon-${k}`}>{SZABLONY[k].etykieta}</label>
                <textarea
                  id={`szablon-${k}`}
                  rows={SZABLONY[k].tresc.length > 60 ? 4 : 1}
                  maxLength={k.endsWith("temat") ? 200 : 3000}
                  value={wartosc}
                  className={wartosc !== zapisane[k] ? styles.changed : undefined}
                  onChange={(e) => ustaw(k, k.endsWith("temat") ? e.target.value.replace(/\n/g, " ") : e.target.value)}
                />
                {wartosc.trim() !== SZABLONY[k].tresc && (
                  <button type="button" className={styles.malyLink} onClick={() => ustaw(k, SZABLONY[k].tresc)}>
                    Przywróć tekst domyślny
                  </button>
                )}
              </div>
            );
          })}
        </div>
        <PodgladMaila temat={podglad.temat} html={podglad.html} nazwa="Podgląd na przykładowych danych" />
      </div>

      <div className={styles.stickySave}>
        <span className={styles.muted}>{saZmiany ? `Niezapisane zmiany: ${zmienione.length}` : "Wszystko zapisane"}</span>
        <button type="button" className={styles.primary} disabled={!saZmiany || zapisuje} onClick={zapisz}>
          {zapisuje ? "Zapisywanie…" : "Zapisz szablony"}
        </button>
      </div>
    </div>
  );
}
