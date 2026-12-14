"use client";

import { useEffect, useState } from "react";
import { gornaGranica, liczba } from "@/lib/statystyki";
import { type Liczby, type MiesiacZBazy, type Okres, type Podzial, RODZAJE, dzis, lataZDanych, okresy, sumaRoku, sztuk, zl, zsumuj } from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import s from "./Statystyki.module.css";
import { opisBledu, sb, usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";

const PODZIALY: { id: Podzial; nazwa: string }[] = [
  { id: "miesiace", nazwa: "Miesiące" },
  { id: "kwartaly", nazwa: "Kwartały" },
  { id: "lata", nazwa: "Lata" },
];

/** Miesiące, kwartały albo lata i strzałki do zmiany roku; wspólne dla zestawienia prac i kosztów. */
export function WyborOkresu({
  podzial,
  rok,
  lata,
  onPodzial,
  onRok,
}: {
  podzial: Podzial;
  rok: number;
  lata: number[];
  onPodzial: (p: Podzial) => void;
  onRok: (r: number) => void;
}) {
  return (
    <div className={z.okres}>
      <div className={styles.tabsSmall} role="tablist" aria-label="Podział">
        {PODZIALY.map((p) => (
          <button key={p.id} type="button" role="tab" aria-selected={podzial === p.id} className={styles.tabSmall} onClick={() => onPodzial(p.id)}>
            {p.nazwa}
          </button>
        ))}
      </div>
      {podzial !== "lata" && (
        <div className={z.rok} role="group" aria-label="Rok">
          <button type="button" className={styles.iconBtn} disabled={rok <= lata[0]} onClick={() => onRok(rok - 1)} aria-label="Poprzedni rok">
            ‹
          </button>
          <strong aria-live="polite">{rok}</strong>
          <button type="button" className={styles.iconBtn} disabled={rok >= lata[lata.length - 1]} onClick={() => onRok(rok + 1)} aria-label="Następny rok">
            ›
          </button>
        </div>
      )}
    </div>
  );
}

/** Wykonane komplety, naszyjniki i bransoletki w miesiącach, kwartałach i latach (według daty wykonania). */
export function Zestawienie() {
  const { info } = usePanel();
  const dzisiaj = dzis();
  const biezacyRok = Number(dzisiaj.slice(0, 4));
  const [dane, setDane] = useState<MiesiacZBazy[] | null>(null);
  const [podzial, setPodzial] = useState<Podzial>("miesiace");
  const [rok, setRok] = useState(biezacyRok);

  useEffect(() => {
    let aktualne = true;
    sb()
      .rpc("zamowienia_zestawienie")
      .then(({ data, error }) => {
        if (!aktualne) return;
        if (error) info(opisBledu(error), true);
        else setDane(data as MiesiacZBazy[]);
      });
    return () => {
      aktualne = false;
    };
  }, [info]);

  if (!dane) return <p className={styles.muted}>Wczytywanie zestawienia…</p>;

  const lata = lataZDanych(dane, biezacyRok);
  const wiersze = okresy(dane, podzial, rok, biezacyRok);
  const razem = zsumuj(wiersze);

  // pod liczbą: bieżący miesiąc / kwartał / rok, a przy innych latach - porównanie z rokiem wcześniej
  const miesiac = Number(dzisiaj.slice(5, 7));
  let obok: { nazwa: string; l: Liczby } | null = null;
  if (podzial === "lata") obok = { nazwa: "w\u00a0tym roku", l: sumaRoku(dane, biezacyRok) };
  else if (rok !== biezacyRok) obok = lata.includes(rok - 1) ? { nazwa: `w\u00a0${rok - 1}\u00a0roku`, l: sumaRoku(dane, rok - 1) } : null;
  else if (podzial === "miesiace") obok = { nazwa: "w\u00a0tym miesiącu", l: wiersze[miesiac - 1] };
  else obok = { nazwa: "w\u00a0tym kwartale", l: wiersze[Math.ceil(miesiac / 3) - 1] };

  const opisOkresu = podzial === "lata" ? "wszystkie lata" : String(rok);

  return (
    <>
      <WyborOkresu podzial={podzial} rok={rok} lata={lata} onPodzial={setPodzial} onRok={setRok} />

      <div className={s.kafle}>
        {RODZAJE.filter((r) => r.id !== "inne").map((r) => (
          <Kafel key={r.id} etykieta={r.wiele} wartosc={liczba(razem[r.id])} opis={obok && `${obok.nazwa}: ${liczba(obok.l[r.id])}`} />
        ))}
        <Kafel etykieta="Wartość prac" wartosc={zl(razem.wartosc)} opis={obok && `${obok.nazwa}: ${zl(obok.l.wartosc)}`} />
      </div>

      <Wykres tytul={`Wykonane sztuki, ${opisOkresu}`} wiersze={wiersze} />

      <div className={z.zestawienie}>
        <table>
          <caption className={s.wykresTytul}>Zestawienie, {opisOkresu}</caption>
          <thead>
            <tr>
              <th scope="col">Okres</th>
              {RODZAJE.map((r) => (
                <th key={r.id} scope="col">
                  {r.wiele}
                </th>
              ))}
              <th scope="col">Razem sztuk</th>
              <th scope="col">Zamówienia</th>
              <th scope="col">Wartość</th>
            </tr>
          </thead>
          <tbody>
            {wiersze.map((w) => (
              <WierszTabeli key={w.klucz} nazwa={w.nazwa} l={w} />
            ))}
          </tbody>
          <tfoot>
            <WierszTabeli nazwa="Razem" l={razem} />
          </tfoot>
        </table>
      </div>
      <p className={`${styles.hint} ${z.podpowiedz}`}>
        Liczą się zamówienia ze statusem „Wykonane” i&nbsp;„Wydane”, według daty wykonania. Sztuka, która wróciła do naprawy, liczy się raz. Wartość to suma cen pozycji; pozycje bez ceny liczą się jako 0&nbsp;zł.
      </p>
    </>
  );
}

export function Kafel({ etykieta, wartosc, opis }: { etykieta: string; wartosc: string; opis: string | null }) {
  return (
    <div className={s.kafel}>
      <span className={s.kafelEtykieta}>{etykieta}</span>
      <strong className={`${s.kafelLiczba} ${z.kafelLiczba}`}>{wartosc}</strong>
      {opis && <span className={s.kafelOpis}>{opis}</span>}
    </div>
  );
}

function WierszTabeli({ nazwa, l }: { nazwa: string; l: Liczby }) {
  const liczby = [...RODZAJE.map((r) => l[r.id]), sztuk(l), l.zamowien];
  return (
    <tr>
      <th scope="row">{nazwa}</th>
      {liczby.map((n, i) => (
        <td key={i} className={n === 0 ? z.zero : undefined}>
          {liczba(n)}
        </td>
      ))}
      <td className={l.wartosc === 0 ? z.zero : undefined}>{zl(l.wartosc)}</td>
    </tr>
  );
}

/** Kolumny dzielone na rodzaje, z legendą i podpowiedzią po najechaniu lub fokusie. */
function Wykres({ tytul, wiersze }: { tytul: string; wiersze: Okres[] }) {
  const [aktywny, setAktywny] = useState<string | null>(null);
  const max = gornaGranica(Math.max(...wiersze.map(sztuk), 0));
  const serie = RODZAJE.filter((r) => r.id !== "inne" || wiersze.some((w) => w.inne > 0));
  const i = wiersze.findIndex((w) => w.klucz === aktywny);
  const w = i >= 0 ? wiersze[i] : null;

  return (
    <figure className={s.wykres}>
      <figcaption className={z.legenda}>
        <span className={s.wykresTytul}>{tytul}</span>
        <ul>
          {serie.map((r) => (
            <li key={r.id}>
              <span className={z.probka} style={{ background: r.kolor }} aria-hidden="true" />
              {r.wiele}
            </li>
          ))}
        </ul>
      </figcaption>
      <div className={s.plot} onMouseLeave={() => setAktywny(null)}>
        <div className={s.os} aria-hidden="true">
          {[max, max / 2, 0].map((v) => (
            <span key={v} className={s.osLinia} style={{ bottom: `${(v / max) * 100}%` }}>
              <span className={s.osLiczba}>{liczba(v)}</span>
            </span>
          ))}
        </div>
        <ol className={s.kolumny} style={{ "--ile": wiersze.length } as React.CSSProperties}>
          {wiersze.map((x) => (
            <li
              key={x.klucz}
              className={s.pasmo}
              tabIndex={0}
              aria-label={`${x.nazwa}: ${serie.map((r) => `${r.wiele.toLowerCase()} ${x[r.id]}`).join(", ")}`}
              onMouseEnter={() => setAktywny(x.klucz)}
              onFocus={() => setAktywny(x.klucz)}
              onBlur={() => setAktywny(null)}
              data-aktywny={x.klucz === aktywny || undefined}
            >
              <span className={z.stos} style={{ height: `${(sztuk(x) / max) * 100}%` }}>
                {serie.map((r) => x[r.id] > 0 && <span key={r.id} style={{ flexGrow: x[r.id], background: r.kolor }} />)}
              </span>
              <span className={s.data}>{x.krotko}</span>
            </li>
          ))}
        </ol>
        {w && (
          <div
            className={s.dymek}
            style={{
              left: `${((i + 0.5) / wiersze.length) * 100}%`,
              transform: `translateX(${i < wiersze.length * 0.2 ? -15 : i >= wiersze.length * 0.8 ? -85 : -50}%)`,
            }}
            role="status"
          >
            <strong>{w.nazwa}</strong>
            {serie.map((r) => (
              <span key={r.id} className={z.dymekWiersz}>
                <span className={z.probka} style={{ background: r.kolor }} aria-hidden="true" />
                {r.wiele}
                <b>{liczba(w[r.id])}</b>
              </span>
            ))}
            <span className={s.dymekDrugi}>Wartość: {zl(w.wartosc)}</span>
          </div>
        )}
      </div>
    </figure>
  );
}
