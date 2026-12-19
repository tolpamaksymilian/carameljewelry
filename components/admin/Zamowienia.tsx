"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { liczba, odmiana } from "@/lib/statystyki";
import { zlozSzablony } from "@/lib/szablony";
import {
  GOTOWE,
  STATUSY,
  type Status,
  W_TOKU,
  type Wyslana,
  type Zamowienie,
  type Zapytanie,
  dataKrotko,
  dzis,
  klienci,
  nazwaStatusu,
  skrotPozycji,
  suma,
  zl,
} from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import { opisBledu, sb, usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";
import { Zestawienie } from "./ZamowieniaZestawienie";
import { type Wzor, ZamowienieEdytor } from "./ZamowienieEdytor";
import { Zapytania } from "./Zapytania";

type Filtr = "w_toku" | "wykonane" | "wydane" | "do_naprawy" | "anulowane" | "wszystkie";
const FILTRY: { id: Filtr; nazwa: string; pasuje: (s: Status) => boolean }[] = [
  { id: "w_toku", nazwa: "W toku", pasuje: (s) => W_TOKU.includes(s) },
  { id: "wykonane", nazwa: "Wykonane", pasuje: (s) => s === "wykonane" },
  { id: "wydane", nazwa: "Wydane", pasuje: (s) => s === "wydane" },
  { id: "do_naprawy", nazwa: "Do naprawy", pasuje: (s) => s === "do_naprawy" },
  { id: "anulowane", nazwa: "Anulowane", pasuje: (s) => s === "anulowane" },
  { id: "wszystkie", nazwa: "Wszystkie", pasuje: () => true },
];

/** Czy zamówienie pasuje do szukanego tekstu (numer, nazwa, klient, kamienie). */
const zawiera = (x: Zamowienie, szukane: string) =>
  [`nr ${x.id}`, x.nazwa, x.klient, x.klient_email, x.klient_telefon, x.uwagi, ...x.zamowienia_pozycje.flatMap((p) => [p.nazwa, ...p.kamienie])]
    .join(" ")
    .toLowerCase()
    .includes(szukane);

/** Panel → Zamówienia: notes zamówień ze statusami i zestawienie wykonanych sztuk. */
export function Zamowienia() {
  const { info } = usePanel();
  const [widok, setWidok] = useState<"lista" | "zapytania" | "zestawienie">(() =>
    // link z e-maila o nowej prośbie
    window.location.hash === "#wyceny" ? "zapytania" : "lista",
  );
  const [zamowienia, setZamowienia] = useState<Zamowienie[] | null>(null);
  const [zapytania, setZapytania] = useState<Zapytanie[]>([]);
  const [odpowiedzi, setOdpowiedzi] = useState<Wyslana[]>([]);
  const [szablony, setSzablony] = useState(() => zlozSzablony());
  const [otwarte, setOtwarte] = useState<number | "nowe" | null>(null);
  /** prośba o wycenę, z której powstaje otwarte nowe zamówienie */
  const [zProsby, setZProsby] = useState<{ id: number; wzor: Wzor } | null>(null);
  const [filtr, setFiltr] = useState<Filtr>("w_toku");
  const [szukane, setSzukane] = useState("");
  const [zajete, setZajete] = useState(false);

  /** Zwraca false, gdy nie udało się wczytać. */
  const wczytaj = useCallback(async () => {
    const [{ data, error }, prosby, odp, teksty] = await Promise.all([
      sb().from("zamowienia").select("*, zamowienia_pozycje(*), zamowienia_historia(*), zamowienia_wyslane(*)").order("id", { ascending: false }),
      sb().from("zapytania").select("*").order("id", { ascending: false }),
      sb().from("zamowienia_wyslane").select("*").eq("rodzaj", "wycena").order("id"),
      sb().from("szablony").select("klucz, tresc"),
    ]);
    if (odp.data) setOdpowiedzi(odp.data as Wyslana[]);
    if (teksty.data) setSzablony(zlozSzablony(teksty.data));
    if (prosby.error) info(opisBledu(prosby.error), true);
    else setZapytania(prosby.data as Zapytanie[]);
    if (error) {
      info(opisBledu(error), true);
      return false;
    }
    const lista = data as Zamowienie[];
    for (const x of lista) {
      x.zamowienia_pozycje.sort((a, b) => a.lp - b.lp);
      x.zamowienia_historia.sort((a, b) => a.id - b.id);
      x.zamowienia_wyslane.sort((a, b) => a.id - b.id);
    }
    setZamowienia(lista);
    return true;
  }, [info]);

  useEffect(() => {
    queueMicrotask(wczytaj);
  }, [wczytaj]);

  const uzywaneKamienie = useMemo(() => [...new Set(zamowienia?.flatMap((x) => x.zamowienia_pozycje.flatMap((p) => p.kamienie)))], [zamowienia]);

  const bazaKlientow = useMemo(() => klienci(zamowienia ?? [], zapytania), [zamowienia, zapytania]);
  const nowych = zapytania.filter((q) => !q.zalatwione).length;

  async function zmienStatus(x: Zamowienie, status: Status) {
    setZajete(true);
    const { error } = await sb().from("zamowienia").update({ status }).eq("id", x.id);
    if (error) info(opisBledu(error), true);
    else {
      await wczytaj();
      info(`Zamówienie nr\u00a0${x.id}: ${nazwaStatusu(status).toLowerCase()}.`);
    }
    setZajete(false);
  }

  if (otwarte !== null) {
    const x = otwarte === "nowe" ? null : (zamowienia?.find((y) => y.id === otwarte) ?? null);
    return (
      <ZamowienieEdytor
        key={x ? `${x.id}-${x.zmieniono}` : "nowe"}
        zamowienie={x}
        wzor={zProsby?.wzor}
        uzywaneKamienie={uzywaneKamienie}
        klienci={bazaKlientow}
        szablony={szablony}
        onZamknij={() => {
          setZProsby(null);
          setOtwarte(null);
        }}
        onOdswiez={wczytaj}
        onZapisano={async (id) => {
          if (zProsby) {
            const { error } = await sb().from("zapytania").update({ zalatwione: true, zamowienie_id: id }).eq("id", zProsby.id);
            if (error) info(opisBledu(error), true);
            setZProsby(null);
          }
          setOtwarte((await wczytaj()) ? id : null);
        }}
        onUsunieto={async () => {
          setOtwarte(null);
          await wczytaj();
        }}
      />
    );
  }

  const tekst = szukane.trim().toLowerCase();
  const znalezione = zamowienia?.filter((x) => !tekst || zawiera(x, tekst)) ?? [];
  const widoczne = znalezione.filter((x) => FILTRY.find((f) => f.id === filtr)!.pasuje(x.status));
  // w toku: najpierw najbliższy termin, bez terminu na końcu
  if (filtr === "w_toku") widoczne.sort((a, b) => (a.termin ?? "9999").localeCompare(b.termin ?? "9999") || b.id - a.id);

  return (
    <div className={styles.section}>
      <div className={styles.sectionHead}>
        <div>
          <h2 className={styles.h2}>Zamówienia</h2>
          <p className={styles.muted}>Notes widoczny tylko w&nbsp;panelu - nic stąd nie trafia na stronę.</p>
        </div>
        <button type="button" className={styles.primary} onClick={() => setOtwarte("nowe")}>
          + Nowe zamówienie
        </button>
      </div>

      <div className={styles.tabsSmall} role="tablist" aria-label="Widok">
        <button type="button" role="tab" aria-selected={widok === "lista"} className={styles.tabSmall} onClick={() => setWidok("lista")}>
          Lista
        </button>
        <button type="button" role="tab" aria-selected={widok === "zapytania"} className={styles.tabSmall} onClick={() => setWidok("zapytania")}>
          Wyceny{nowych > 0 && <span className={styles.licznik} aria-label={`nowe: ${nowych}`}>{nowych}</span>}
        </button>
        <button type="button" role="tab" aria-selected={widok === "zestawienie"} className={styles.tabSmall} onClick={() => setWidok("zestawienie")}>
          Zestawienie
        </button>
      </div>

      {widok === "zestawienie" ? (
        <Zestawienie />
      ) : widok === "zapytania" ? (
        <Zapytania
          lista={zapytania}
          odpowiedzi={odpowiedzi}
          szablony={szablony}
          onZmiana={wczytaj}
          onOtworz={setOtwarte}
          onZamowienie={(id, wzor) => {
            setZProsby({ id, wzor });
            setOtwarte("nowe");
          }}
        />
      ) : !zamowienia ? (
        <p className={styles.muted}>Wczytywanie zamówień…</p>
      ) : (
        <>
          <div className={z.filtry}>
            <div className={z.chipy} role="group" aria-label="Pokaż zamówienia">
              {FILTRY.map((f) => (
                <button key={f.id} type="button" className={z.chip} aria-pressed={filtr === f.id} onClick={() => setFiltr(f.id)}>
                  {f.nazwa} <span>{znalezione.filter((x) => f.pasuje(x.status)).length}</span>
                </button>
              ))}
            </div>
            <input
              type="search"
              className={z.szukaj}
              placeholder="Szukaj: osoba, kamień, numer…"
              aria-label="Szukaj zamówienia"
              value={szukane}
              onChange={(e) => setSzukane(e.target.value)}
            />
          </div>

          {widoczne.length === 0 ? (
            <p className={z.pusto}>
              {zamowienia.length === 0
                ? "Nie ma jeszcze żadnych zamówień. Dodaj pierwsze przyciskiem „Nowe zamówienie”."
                : "Tu nic nie ma - zmień filtr albo szukany tekst."}
            </p>
          ) : (
            <ul className={styles.list} aria-busy={zajete}>
              {widoczne.map((x) => (
                <Wiersz key={x.id} x={x} zajete={zajete} onOtworz={() => setOtwarte(x.id)} onStatus={(s) => zmienStatus(x, s)} />
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}

function Wiersz({ x, zajete, onOtworz, onStatus }: { x: Zamowienie; zajete: boolean; onOtworz: () => void; onStatus: (s: Status) => void }) {
  const razem = suma(x.zamowienia_pozycje);
  const bezCeny = x.zamowienia_pozycje.filter((p) => p.cena === null).length;
  const doZaplaty = razem - x.zaplacono;
  const poTerminie = W_TOKU.includes(x.status) && x.status !== "do_naprawy" && x.termin !== null && x.termin < dzis();

  return (
    <li className={`${styles.row} ${z.wiersz}`}>
      <button type="button" className={styles.rowMain} onClick={onOtworz}>
        <span className={z.numer}>
          <small>nr</small>
          {x.id}
        </span>
        <span className={styles.rowText}>
          <strong>{x.nazwa}</strong>
          <span className={styles.rowMeta}>{[x.klient, skrotPozycji(x.zamowienia_pozycje)].filter(Boolean).join(" · ") || "bez pozycji"}</span>
          <span className={`${z.termin} ${poTerminie ? z.poTerminie : ""}`}>
            {(GOTOWE.includes(x.status) || x.status === "do_naprawy") && x.data_wykonania
              ? `Wykonano ${dataKrotko(x.data_wykonania)}`
              : x.termin
                ? `${poTerminie ? "Po terminie: " : "Termin: "}${dataKrotko(x.termin)}`
                : `Przyjęto ${dataKrotko(x.data_przyjecia)}`}
          </span>
        </span>
      </button>
      <span className={z.kwota}>
        <strong>{razem > 0 ? zl(razem) : "-"}</strong>
        <small>
          {bezCeny > 0
            ? `${liczba(bezCeny)} ${odmiana(bezCeny, ["pozycja", "pozycje", "pozycji"])} bez ceny`
            : razem === 0 || x.status === "anulowane"
              ? ""
              : doZaplaty > 0
                ? `zostało ${zl(doZaplaty)}`
                : "opłacone"}
        </small>
      </span>
      <select
        className={z.status}
        data-status={x.status}
        aria-label={`Status zamówienia nr ${x.id}`}
        value={x.status}
        disabled={zajete}
        onChange={(e) => onStatus(e.target.value as Status)}
      >
        {STATUSY.map((s) => (
          <option key={s.id} value={s.id}>
            {s.nazwa}
          </option>
        ))}
      </select>
    </li>
  );
}
