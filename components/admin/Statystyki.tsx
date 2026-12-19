"use client";

import { useCallback, useEffect, useState } from "react";
import { DaneWizyt, URZADZENIA, ZRODLA, gornaGranica, krotkaData, liczba, nazwaStrony, odmiana, pelnaData } from "@/lib/statystyki";
import styles from "./Admin.module.css";
import s from "./Statystyki.module.css";
import { opisBledu, sb, usePanel } from "./wspolne";

const OKRESY = [7, 30, 90] as const;

const WIZYTY: [string, string, string] = ["wizyta", "wizyty", "wizyt"];
const ODSLONY: [string, string, string] = ["odsłona", "odsłony", "odsłon"];

/** Panel → Statystyki: ruch na stronie (bez ciasteczek) i odbiorcy codziennego raportu e-mail. */
export function Statystyki() {
  const { info } = usePanel();
  const [dni, setDni] = useState<(typeof OKRESY)[number]>(30);
  const [dane, setDane] = useState<DaneWizyt | null>(null);

  const wczytaj = useCallback(async () => {
    const { data, error } = await sb().rpc("statystyki_wizyt", { p_dni: dni });
    if (error) return info(opisBledu(error), true);
    setDane(data as DaneWizyt);
  }, [dni, info]);

  useEffect(() => {
    queueMicrotask(wczytaj);
  }, [wczytaj]);

  const suma = (k: "wizyty" | "odslony") => dane?.dni.reduce((a, d) => a + d[k], 0) ?? 0;
  const dzis = dane?.dni.at(-1);
  const wczoraj = dane?.dni.at(-2);

  return (
    <div className={styles.section}>
      <div className={styles.sectionHead}>
        <div>
          <h2 className={styles.h2}>Statystyki</h2>
          <p className={styles.muted}>
            Wizyta to wejście na stronę z zewnątrz (z Instagrama, Google, linku albo wpisanego adresu), odsłona to każda obejrzana
            podstrona. Licznik działa bez ciasteczek i nie liczy przeglądarki, w której jesteś zalogowany w panelu.
          </p>
        </div>
        <div className={styles.tabsSmall} role="tablist" aria-label="Okres">
          {OKRESY.map((o) => (
            <button key={o} type="button" role="tab" aria-selected={dni === o} className={styles.tabSmall} onClick={() => setDni(o)}>
              {o} dni
            </button>
          ))}
        </div>
      </div>

      {!dane ? (
        <p className={styles.muted}>Wczytywanie statystyk…</p>
      ) : (
        <>
          <div className={s.kafle}>
            <Kafel
              etykieta="Dziś"
              wartosc={dzis?.wizyty ?? 0}
              opis={`${liczba(dzis?.odslony ?? 0)} ${odmiana(dzis?.odslony ?? 0, ODSLONY)}`}
            />
            <Kafel
              etykieta="Wczoraj"
              wartosc={wczoraj?.wizyty ?? 0}
              opis={`${liczba(wczoraj?.odslony ?? 0)} ${odmiana(wczoraj?.odslony ?? 0, ODSLONY)}`}
            />
            <Kafel
              etykieta={`Ostatnie ${dni} dni`}
              wartosc={suma("wizyty")}
              opis={`${liczba(suma("odslony"))} ${odmiana(suma("odslony"), ODSLONY)}`}
            />
            <Kafel etykieta="Średnio dziennie" wartosc={Math.round((suma("wizyty") / dane.dni.length) * 10) / 10} opis={`z\u00a0${dni} dni`} />
          </div>

          <Wykres dni={dane.dni} />

          <div className={s.listy}>
            <Lista
              tytul="Najczęściej oglądane"
              jednostka={ODSLONY}
              wiersze={dane.strony.map((w) => ({
                nazwa: nazwaStrony(w.sciezka),
                n: w.odslony,
              }))}
            />
            <Lista
              tytul="Skąd przychodzą"
              jednostka={WIZYTY}
              wiersze={dane.zrodla.map((w) => ({
                nazwa: ZRODLA[w.zrodlo] ?? w.zrodlo,
                n: w.wizyty,
              }))}
            />
            <Lista
              tytul="Urządzenia"
              jednostka={WIZYTY}
              wiersze={dane.urzadzenia.map((w) => ({
                nazwa: URZADZENIA[w.urzadzenie] ?? w.urzadzenie,
                n: w.wizyty,
              }))}
            />
          </div>
        </>
      )}

      <Raport />
    </div>
  );
}

function Kafel({ etykieta, wartosc, opis }: { etykieta: string; wartosc: number; opis: string }) {
  return (
    <div className={s.kafel}>
      <span className={s.kafelEtykieta}>{etykieta}</span>
      <strong className={s.kafelLiczba}>{liczba(wartosc)}</strong>
      <span className={s.kafelOpis}>
        {Number.isInteger(wartosc) ? odmiana(wartosc, WIZYTY) : WIZYTY[1]} · {opis}
      </span>
    </div>
  );
}

/** Wizyty dziennie: kolumny z podpowiedzią po najechaniu (lub fokusie) i tabela pod spodem. */
function Wykres({ dni }: { dni: DaneWizyt["dni"] }) {
  const [aktywny, setAktywny] = useState<number | null>(null);
  const max = gornaGranica(Math.max(...dni.map((d) => d.wizyty), 0));
  const co = dni.length <= 7 ? 1 : dni.length <= 30 ? 7 : 14;
  const d = aktywny !== null ? dni[aktywny] : null;

  return (
    <figure className={s.wykres}>
      <figcaption className={s.wykresTytul}>Wizyty dziennie</figcaption>
      <div className={s.plot} onMouseLeave={() => setAktywny(null)}>
        <div className={s.os} aria-hidden="true">
          {[max, max / 2, 0].map((v) => (
            <span key={v} className={s.osLinia} style={{ bottom: `${(v / max) * 100}%` }}>
              <span className={s.osLiczba}>{liczba(v)}</span>
            </span>
          ))}
        </div>
        <ol className={s.kolumny} style={{ "--ile": dni.length } as React.CSSProperties}>
          {dni.map((x, i) => (
            <li
              key={x.dzien}
              className={s.pasmo}
              tabIndex={0}
              aria-label={`${pelnaData(x.dzien)}: ${x.wizyty} ${odmiana(x.wizyty, WIZYTY)}, ${x.odslony} ${odmiana(x.odslony, ODSLONY)}`}
              onMouseEnter={() => setAktywny(i)}
              onFocus={() => setAktywny(i)}
              onBlur={() => setAktywny(null)}
              data-aktywny={aktywny === i || undefined}
            >
              <span className={s.slupek} style={{ height: `${(x.wizyty / max) * 100}%` }} />
              {((i % co === 0 && dni.length - 1 - i >= co / 2) || i === dni.length - 1) && (
                <span className={s.data}>{i === dni.length - 1 ? "dziś" : krotkaData(x.dzien)}</span>
              )}
            </li>
          ))}
        </ol>
        {d && aktywny !== null && (
          <div
            className={s.dymek}
            style={{
              left: `${((aktywny + 0.5) / dni.length) * 100}%`,
              transform: `translateX(${aktywny < dni.length * 0.2 ? -15 : aktywny > dni.length * 0.8 ? -85 : -50}%)`,
            }}
            role="status"
          >
            <strong>{aktywny === dni.length - 1 ? "Dziś (do teraz)" : pelnaData(d.dzien)}</strong>
            <span>
              {liczba(d.wizyty)} {odmiana(d.wizyty, WIZYTY)}
            </span>
            <span className={s.dymekDrugi}>
              {liczba(d.odslony)} {odmiana(d.odslony, ODSLONY)}
            </span>
          </div>
        )}
      </div>
      <details className={s.tabela}>
        <summary>Pokaż jako tabelę</summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Dzień</th>
              <th scope="col">Wizyty</th>
              <th scope="col">Odsłony</th>
            </tr>
          </thead>
          <tbody>
            {[...dni].reverse().map((x) => (
              <tr key={x.dzien}>
                <td>{pelnaData(x.dzien)}</td>
                <td>{liczba(x.wizyty)}</td>
                <td>{liczba(x.odslony)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function Lista({
  tytul,
  jednostka,
  wiersze,
}: {
  tytul: string;
  jednostka: [string, string, string];
  wiersze: { nazwa: string; n: number }[];
}) {
  const max = Math.max(...wiersze.map((w) => w.n), 1);
  return (
    <section className={s.lista}>
      <h3 className={s.listaTytul}>{tytul}</h3>
      {wiersze.length === 0 ? (
        <p className={s.pusto}>Jeszcze brak danych.</p>
      ) : (
        <ul>
          {wiersze.map((w) => (
            <li key={w.nazwa} className={s.wiersz} title={`${w.nazwa}: ${w.n} ${odmiana(w.n, jednostka)}`}>
              <span className={s.wierszNazwa}>{w.nazwa}</span>
              <span className={s.pasek} aria-hidden="true">
                <span style={{ width: `${(w.n / max) * 100}%` }} />
              </span>
              <span className={s.wierszLiczba}>{liczba(w.n)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

type Odbiorca = { id: number; email: string };
type Wysylka = { dzien: string; odbiorca_id: number; kiedy: string; proby: number; wyslano: boolean; resend_id: string; stan: string; blad: string };

const KONCOWE = ["delivered", "bounced", "complained", "suppressed"];
/** Co się stało z raportem: [opis, czy to kłopot]. */
function stanWysylki(w: Wysylka): [string, boolean] {
  if (!w.wyslano) return [w.proby >= 10 ? "nie udało się wysłać" : `nie wyszedł (prób: ${w.proby})`, true];
  if (w.stan === "delivered") return ["dostarczony", false];
  if (w.stan === "bounced") return ["skrzynka odrzuciła wiadomość", true];
  if (w.stan === "complained") return ["oznaczony jako spam", true];
  if (w.stan === "suppressed") return ["adres zablokowany w Resend", true];
  return ["wysłany", false];
}

/** Odbiorcy codziennego raportu (wysyłka o 7:00), dziennik ostatnich wysyłek i wysyłka na żądanie. */
function Raport() {
  const { info } = usePanel();
  const [odbiorcy, setOdbiorcy] = useState<Odbiorca[] | null>(null);
  const [wysylki, setWysylki] = useState<Wysylka[]>([]);
  const [email, setEmail] = useState("");
  const [pracuje, setPracuje] = useState(false);

  const wczytaj = useCallback(async () => {
    const { data, error } = await sb().from("raport_odbiorcy").select("id, email").order("id");
    if (error) return info(opisBledu(error), true);
    setOdbiorcy(data as Odbiorca[]);
  }, [info]);

  useEffect(() => {
    queueMicrotask(wczytaj);
  }, [wczytaj]);

  useEffect(() => {
    let aktualne = true;
    const pobierz = async () => {
      const { data } = await sb().from("raport_wysylki").select("*").order("dzien", { ascending: false }).order("odbiorca_id").limit(14);
      const lista = (data ?? []) as Wysylka[];
      if (aktualne) setWysylki(lista);
      return lista;
    };
    (async () => {
      const lista = await pobierz();
      // pytanie do Resend, czy doszło, tylko gdy jest o co pytać
      if (!lista.some((w) => w.resend_id && !KONCOWE.includes(w.stan))) return;
      await sb().functions.invoke("raport-wizyt", { body: { stan: true } });
      if (aktualne) await pobierz();
    })();
    return () => {
      aktualne = false;
    };
  }, []);

  async function dodaj(e: React.FormEvent) {
    e.preventDefault();
    const adres = email.trim().toLowerCase();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(adres)) return info("Wpisz poprawny adres e-mail.", true);
    setPracuje(true);
    const { error } = await sb().from("raport_odbiorcy").insert({ email: adres });
    setPracuje(false);
    if (error) return info(/duplicate/i.test(error.message) ? "Ten adres już jest na liście." : opisBledu(error), true);
    setEmail("");
    info("Dodano adres do raportu.");
    wczytaj();
  }

  async function usun(o: Odbiorca) {
    setPracuje(true);
    const { error } = await sb().from("raport_odbiorcy").delete().eq("id", o.id);
    setPracuje(false);
    if (error) return info(opisBledu(error), true);
    info(`Usunięto ${o.email} z\u00a0raportu.`);
    wczytaj();
  }

  async function testowy() {
    setPracuje(true);
    try {
      const { data, error } = await sb().functions.invoke("raport-wizyt", {
        body: { test: true },
      });
      const blad = (data as { blad?: string } | null)?.blad;
      if (error || blad) {
        let tekst = blad;
        if (!tekst && error && "context" in error)
          tekst = (
            (await (error.context as Response).json().catch(() => null)) as {
              blad?: string;
            } | null
          )?.blad;
        throw new Error(tekst ?? error?.message ?? "nieznany błąd");
      }
      info(
        `Wysłano raport (${(data as { wyslano?: number }).wyslano ?? 0} ${odmiana((data as { wyslano?: number }).wyslano ?? 0, ["adres", "adresy", "adresów"])}).`,
      );
    } catch (e) {
      info(`Nie udało się wysłać raportu: ${e instanceof Error ? e.message : String(e)}`, true);
    } finally {
      setPracuje(false);
    }
  }

  return (
    <section className={s.raport} aria-labelledby="raport-tytul">
      <h3 id="raport-tytul" className={s.listaTytul}>
        Codzienny raport e-mail
      </h3>
      <p className={styles.muted}>
        O 7:00 na te adresy przychodzi podsumowanie wczorajszego dnia. Jeśli wysyłka się nie uda, panel próbuje ponownie co 10 minut do 12:00.
      </p>
      {odbiorcy && odbiorcy.length > 0 && (
        <ul className={s.odbiorcy}>
          {odbiorcy.map((o) => (
            <li key={o.id}>
              <span>{o.email}</span>
              <button
                type="button"
                className={styles.linkDanger}
                disabled={pracuje}
                onClick={() => usun(o)}
                aria-label={`Usuń ${o.email} z raportu`}
              >
                Usuń
              </button>
            </li>
          ))}
        </ul>
      )}
      {odbiorcy?.length === 0 && <p className={s.pusto}>Nikt jeszcze nie dostaje raportu - dodaj adres poniżej.</p>}
      <form className={s.dodaj} onSubmit={dodaj}>
        <label className={styles.smallField}>
          <span>Nowy adres e-mail</span>
          <input
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="adres@przyklad.pl"
          />
        </label>
        <button type="submit" className={styles.primary} disabled={pracuje || !email.trim()}>
          Dodaj
        </button>
        <button type="button" className={styles.secondary} disabled={pracuje || !odbiorcy?.length} onClick={testowy}>
          Wyślij raport teraz
        </button>
      </form>
      {wysylki.length > 0 && (
        <div>
          <h4 className={s.listaTytul}>Ostatnie wysyłki</h4>
          <ul className={s.dziennik}>
            {wysylki.map((w) => {
              const [opis, klopot] = stanWysylki(w);
              return (
                <li key={`${w.dzien}-${w.odbiorca_id}`}>
                  <time dateTime={w.kiedy}>
                    {new Date(w.kiedy).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                  </time>
                  <span>{odbiorcy?.find((o) => o.id === w.odbiorca_id)?.email}</span>
                  <strong data-klopot={klopot || undefined}>{opis}</strong>
                  {w.blad && <small>{w.blad}</small>}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
