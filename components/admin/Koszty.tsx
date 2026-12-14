"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { gornaGranica, liczba } from "@/lib/statystyki";
import {
  type Koszt,
  type MiesiacZBazy,
  type Okres,
  type Podzial,
  dataKrotko,
  dzis,
  kosztyJakoMiesiace,
  kwota,
  lataZDanych,
  okresy,
  suma,
  sumaRoku,
  zl,
  zsumuj,
} from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import s from "./Statystyki.module.css";
import { Pole, opisBledu, sb, usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";
import { Kafel, WyborOkresu } from "./ZamowieniaZestawienie";

type Wiersz = { klucz: number; opis: string; kwota: string };
const puste = (od: number): Wiersz[] => [0, 1, 2].map((i) => ({ klucz: od + i, opis: "", kwota: "" }));
const naTekst = (n: number) => (Number.isInteger(n) ? String(n) : n.toFixed(2).replace(".", ","));

/** Kwota wydatku albo null, gdy wpis jest pusty lub błędny. */
const wydatek = (tekst: string) => {
  const k = kwota(tekst);
  return k !== null && k > 0 ? k : null;
};

/** Panel → Koszty: wydatki na koraliki i inne zakupy, całkiem osobno od zamówień. */
export function Koszty() {
  const { info, ustawNiezapisane } = usePanel();
  const biezacyRok = Number(dzis().slice(0, 4));
  const [miesiace, setMiesiace] = useState<MiesiacZBazy[] | null>(null);
  const [wpisy, setWpisy] = useState<Koszt[] | null>(null);
  const [podzial, setPodzial] = useState<Podzial>("miesiace");
  const [rok, setRok] = useState(biezacyRok);
  const [data, setData] = useState(dzis);
  const [wiersze, setWiersze] = useState(() => puste(0));
  const [edytowany, setEdytowany] = useState<number | null>(null);
  const [zajete, setZajete] = useState(false);
  const nastepny = useRef(3);

  const wczytaj = useCallback(async () => {
    const [m, w] = await Promise.all([
      sb().rpc("koszty_miesiace"),
      sb()
        .from("koszty")
        .select("id, data, opis, kwota")
        .gte("data", `${rok}-01-01`)
        .lte("data", `${rok}-12-31`)
        .order("data", { ascending: false })
        .order("id", { ascending: false }),
    ]);
    const error = m.error ?? w.error;
    if (error) return info(opisBledu(error), true);
    setMiesiace(kosztyJakoMiesiace(m.data as { miesiac: string; wpisow: number; kwota: number }[]));
    setWpisy(w.data as Koszt[]);
  }, [info, rok]);
  useEffect(() => {
    queueMicrotask(wczytaj);
  }, [wczytaj]);

  const wypelnione = wiersze.filter((w) => w.opis.trim() || w.kwota.trim());
  const zmienione = wypelnione.length > 0;
  useEffect(() => {
    ustawNiezapisane(zmienione);
    return () => ustawNiezapisane(false);
  }, [zmienione, ustawNiezapisane]);

  const doDodania = suma(wypelnione.map((w) => ({ ilosc: 1, cena: wydatek(w.kwota) })));
  const ustaw = (klucz: number, dane: Partial<Wiersz>) => setWiersze((l) => l.map((w) => (w.klucz === klucz ? { ...w, ...dane } : w)));

  async function wykonaj(co: PromiseLike<{ error: unknown }>, gotowe: string) {
    setZajete(true);
    const { error } = await co;
    if (error) info(opisBledu(error), true);
    else {
      await wczytaj();
      info(gotowe);
    }
    setZajete(false);
    return !error;
  }

  async function dodaj(e: React.FormEvent) {
    e.preventDefault();
    if (!data) return info("Podaj datę.", true);
    if (!zmienione) return info("Wpisz opis i kwotę.", true);
    for (const w of wypelnione) {
      if (!w.opis.trim()) return info(`Dopisz, na co poszło ${w.kwota.trim()}.`, true);
      if (wydatek(w.kwota) === null) return info(`„${w.opis.trim()}”: kwotę wpisz jako liczbę, np. 35 albo 34,90.`, true);
    }
    const nowe = wypelnione.map((w) => ({ data, opis: w.opis.trim(), kwota: wydatek(w.kwota) }));
    if (!(await wykonaj(sb().from("koszty").insert(nowe), `Zapisano: ${zl(doDodania)}.`))) return;
    setWiersze(puste(nastepny.current));
    nastepny.current += 3;
    // wpis z innego roku od razu widać na liście
    setRok(Number(data.slice(0, 4)));
  }

  const lata = lataZDanych(miesiace ?? [], biezacyRok);
  const okres = okresy(miesiace ?? [], podzial, rok, biezacyRok);
  const razem = zsumuj(okres);
  const miesiac = Number(dzis().slice(5, 7));
  const tenRok = okresy(miesiace ?? [], "miesiace", biezacyRok, biezacyRok);

  return (
    <div className={styles.section}>
      <div>
        <h2 className={styles.h2}>Koszty</h2>
        <p className={styles.muted}>Wydatki na koraliki i&nbsp;inne zakupy. Nie łączą się z&nbsp;zamówieniami i&nbsp;nie trafiają na stronę.</p>
      </div>

      <form className={z.pozycje} onSubmit={dodaj} noValidate>
        <div className={z.kosztyGlowa}>
          <h3 className={styles.h3}>Dodaj koszty</h3>
          <Pole etykieta="Data">
            <input type="date" max="2100-12-31" value={data} onChange={(e) => setData(e.target.value)} />
          </Pole>
        </div>
        <ul className={z.kosztyPola}>
          {wiersze.map((w, i) => (
            <li key={w.klucz}>
              <input
                aria-label={`Koszt ${i + 1}: opis`}
                placeholder={i === 0 ? "np. koraliki, nici, pudełka" : "opis"}
                maxLength={300}
                value={w.opis}
                onChange={(e) => ustaw(w.klucz, { opis: e.target.value })}
              />
              <input
                aria-label={`Koszt ${i + 1}: kwota w złotych`}
                inputMode="decimal"
                placeholder="kwota, zł"
                maxLength={12}
                value={w.kwota}
                onChange={(e) => ustaw(w.klucz, { kwota: e.target.value })}
              />
            </li>
          ))}
        </ul>
        <div className={z.kosztyDol}>
          <button
            type="button"
            className={z.link}
            onClick={() => {
              const klucz = nastepny.current++;
              setWiersze((l) => [...l, { klucz, opis: "", kwota: "" }]);
            }}
          >
            + Kolejne pole
          </button>
          <span className={z.kosztyRazem}>{doDodania > 0 && `Razem: ${zl(doDodania)}`}</span>
          <button type="submit" className={styles.primary} disabled={zajete}>
            {zajete ? "Zapisywanie…" : "Zapisz koszty"}
          </button>
        </div>
      </form>

      {!miesiace || !wpisy ? (
        <p className={styles.muted}>Wczytywanie kosztów…</p>
      ) : (
        <>
          <WyborOkresu podzial={podzial} rok={rok} lata={lata} onPodzial={setPodzial} onRok={setRok} />
          <div className={s.kafle}>
            <Kafel etykieta="Ten miesiąc" wartosc={zl(tenRok[miesiac - 1].wartosc)} opis={miesiac > 1 ? `poprzedni: ${zl(tenRok[miesiac - 2].wartosc)}` : null} />
            <Kafel
              etykieta="Ten rok"
              wartosc={zl(zsumuj(tenRok).wartosc)}
              opis={lata.includes(biezacyRok - 1) ? `poprzedni: ${zl(sumaRoku(miesiace, biezacyRok - 1).wartosc)}` : null}
            />
            <Kafel etykieta="Od początku" wartosc={zl(zsumuj(miesiace).wartosc)} opis={`wpisy: ${liczba(zsumuj(miesiace).zamowien)}`} />
          </div>
          <WykresKosztow tytul={`Koszty, ${podzial === "lata" ? "wszystkie lata" : rok}`} okresy={okres} />

          <div className={z.zestawienie}>
            <table className={z.kosztyTabela}>
              <caption className={s.wykresTytul}>Podsumowanie, {podzial === "lata" ? "wszystkie lata" : rok}</caption>
              <tbody>
                {okres
                  .filter((w) => w.wartosc > 0)
                  .map((w) => (
                    <tr key={w.klucz}>
                      <th scope="row">{w.nazwa}</th>
                      <td />
                      <td>{zl(w.wartosc)}</td>
                    </tr>
                  ))}
              </tbody>
              <tfoot>
                <tr>
                  <th scope="row">Razem</th>
                  <td />
                  <td>{zl(razem.wartosc)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className={z.zestawienie}>
            <table className={z.kosztyTabela}>
              <caption className={s.wykresTytul}>Wpisy, {rok}</caption>
              <tbody>
                {wpisy.map((k) =>
                  edytowany === k.id ? (
                    <WierszEdycji
                      key={k.id}
                      koszt={k}
                      zajete={zajete}
                      onAnuluj={() => setEdytowany(null)}
                      onZapisz={async (dane) => {
                        if (await wykonaj(sb().from("koszty").update(dane).eq("id", k.id), "Poprawiono koszt.")) setEdytowany(null);
                      }}
                    />
                  ) : (
                    <tr key={k.id}>
                      <th scope="row">{dataKrotko(k.data)}</th>
                      <td>{k.opis}</td>
                      <td>{zl(k.kwota)}</td>
                      <td>
                        <button type="button" className={z.link} disabled={zajete} onClick={() => setEdytowany(k.id)} aria-label={`Zmień: ${k.opis}`}>
                          Zmień
                        </button>
                        <button
                          type="button"
                          className={styles.linkDanger}
                          disabled={zajete}
                          aria-label={`Usuń: ${k.opis}`}
                          onClick={() => confirm(`Usunąć „${k.opis}” (${zl(k.kwota)})?`) && wykonaj(sb().from("koszty").delete().eq("id", k.id), "Usunięto koszt.")}
                        >
                          Usuń
                        </button>
                      </td>
                    </tr>
                  ),
                )}
                {!wpisy.length && (
                  <tr>
                    <td colSpan={4} className={z.kosztyBrak}>
                      W&nbsp;tym roku nie ma jeszcze żadnych wpisów.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}

function WierszEdycji({
  koszt,
  zajete,
  onAnuluj,
  onZapisz,
}: {
  koszt: Koszt;
  zajete: boolean;
  onAnuluj: () => void;
  onZapisz: (d: Omit<Koszt, "id">) => void;
}) {
  const { info } = usePanel();
  const [d, setD] = useState({ data: koszt.data, opis: koszt.opis, kwota: naTekst(koszt.kwota) });
  const zapisz = () => {
    const k = wydatek(d.kwota);
    if (!d.data || !d.opis.trim() || k === null) return info("Uzupełnij datę, opis i kwotę, np. 34,90.", true);
    onZapisz({ data: d.data, opis: d.opis.trim(), kwota: k });
  };
  const klawisze = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && (e.target as HTMLElement).tagName === "INPUT") zapisz();
    if (e.key === "Escape") onAnuluj();
  };
  return (
    <tr className={z.kosztyEdycja} onKeyDown={klawisze}>
      <th scope="row">
        <input type="date" aria-label="Data" max="2100-12-31" value={d.data} onChange={(e) => setD({ ...d, data: e.target.value })} />
      </th>
      <td>
        <input aria-label="Opis" maxLength={300} autoFocus value={d.opis} onChange={(e) => setD({ ...d, opis: e.target.value })} />
      </td>
      <td>
        <input aria-label="Kwota w złotych" inputMode="decimal" maxLength={12} value={d.kwota} onChange={(e) => setD({ ...d, kwota: e.target.value })} />
      </td>
      <td>
        <button type="button" className={z.link} disabled={zajete} onClick={zapisz}>
          Zapisz
        </button>
        <button type="button" className={z.link} disabled={zajete} onClick={onAnuluj}>
          Anuluj
        </button>
      </td>
    </tr>
  );
}

/** Jedna seria, więc bez legendy; dokładne kwoty po najechaniu, fokusie i w tabeli pod spodem. */
function WykresKosztow({ tytul, okresy: wiersze }: { tytul: string; okresy: Okres[] }) {
  const [aktywny, setAktywny] = useState<string | null>(null);
  const max = gornaGranica(Math.max(...wiersze.map((w) => w.wartosc), 0));
  const i = wiersze.findIndex((w) => w.klucz === aktywny);
  return (
    <figure className={s.wykres}>
      <figcaption className={s.wykresTytul}>{tytul}</figcaption>
      <div className={s.plot} onMouseLeave={() => setAktywny(null)}>
        <div className={s.os} aria-hidden="true">
          {[max, max / 2, 0].map((v) => (
            <span key={v} className={s.osLinia} style={{ bottom: `${(v / max) * 100}%` }}>
              <span className={s.osLiczba}>{liczba(v)}</span>
            </span>
          ))}
        </div>
        <ol className={s.kolumny} style={{ "--ile": wiersze.length } as React.CSSProperties}>
          {wiersze.map((w) => (
            <li
              key={w.klucz}
              className={s.pasmo}
              tabIndex={0}
              aria-label={`${w.nazwa}: ${zl(w.wartosc)}`}
              onMouseEnter={() => setAktywny(w.klucz)}
              onFocus={() => setAktywny(w.klucz)}
              onBlur={() => setAktywny(null)}
              data-aktywny={w.klucz === aktywny || undefined}
            >
              <span className={s.slupek} style={{ height: `${(w.wartosc / max) * 100}%` }} />
              <span className={s.data}>{w.krotko}</span>
            </li>
          ))}
        </ol>
        {i >= 0 && (
          <div
            className={s.dymek}
            style={{
              left: `${((i + 0.5) / wiersze.length) * 100}%`,
              transform: `translateX(${i < wiersze.length * 0.2 ? -15 : i >= wiersze.length * 0.8 ? -85 : -50}%)`,
            }}
            role="status"
          >
            <strong>{wiersze[i].nazwa}</strong>
            {zl(wiersze[i].wartosc)}
            <span className={s.dymekDrugi}>Wpisy: {liczba(wiersze[i].zamowien)}</span>
          </div>
        )}
      </div>
    </figure>
  );
}
