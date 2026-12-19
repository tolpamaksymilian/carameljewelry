"use client";

import { useCallback, useEffect, useState } from "react";
import { zlozSzablony } from "@/lib/szablony";
import { htmlWlasnej, tekstWlasnej } from "@/lib/wlasna";
import { type DaneKlienta, type Klient, type Wyslana, type Zapytanie, ileSmsow, kiedySlownie, klienci, linkSmsa } from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import { Pole, PodgladMaila, funkcja, opisBledu, sb, usePanel } from "./wspolne";
import { WyborKlienta } from "./WyborKlienta";
import { WyborPliku, naBase64 } from "./Zalacznik";
import z from "./Zamowienia.module.css";

const POCZATEK = "Dzień dobry,\n\n";

/** Panel → Wiadomość: e-mail albo SMS do dowolnej osoby, także bez zamówienia. */
export function Wiadomosc() {
  const { info, ustawNiezapisane } = usePanel();
  const [baza, setBaza] = useState<Klient[]>([]);
  const [szablony, setSzablony] = useState(() => zlozSzablony());
  const [wyslane, setWyslane] = useState<Wyslana[]>([]);
  const [kanal, setKanal] = useState<"email" | "sms">("email");
  const [adres, setAdres] = useState("");
  const [numer, setNumer] = useState("");
  const [temat, setTemat] = useState("");
  const [tresc, setTresc] = useState(POCZATEK);
  const [sms, setSms] = useState("");
  const [zIg, setZIg] = useState(true);
  const [plik, setPlik] = useState<File | null>(null);
  const [wysylam, setWysylam] = useState(false);

  const wczytajWyslane = useCallback(async () => {
    const { data } = await sb().from("zamowienia_wyslane").select("*").eq("rodzaj", "wiadomosc").order("id", { ascending: false }).limit(30);
    if (data) setWyslane(data as Wyslana[]);
  }, []);
  useEffect(() => {
    let aktualne = true;
    queueMicrotask(wczytajWyslane);
    Promise.all([
      sb().from("zamowienia").select("klient, klient_email, klient_telefon, klient_adres").order("id", { ascending: false }),
      sb().from("zapytania").select("*").order("id", { ascending: false }),
      sb().from("szablony").select("klucz, tresc"),
    ]).then(([zam, prosby, teksty]) => {
      if (!aktualne) return;
      const blad = zam.error ?? prosby.error;
      if (blad) info(opisBledu(blad), true);
      setBaza(klienci((zam.data ?? []) as DaneKlienta[], (prosby.data ?? []) as Zapytanie[]));
      if (teksty.data) setSzablony(zlozSzablony(teksty.data));
    });
    return () => {
      aktualne = false;
    };
  }, [info, wczytajWyslane]);

  const zmienione = Boolean(temat.trim() || sms.trim() || plik || tresc.trim() !== POCZATEK.trim());
  useEffect(() => {
    ustawNiezapisane(zmienione);
    return () => ustawNiezapisane(false);
  }, [zmienione, ustawNiezapisane]);

  const doKogo = adres.trim();
  const adresOk = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(doKogo);
  const numerOk = numer.replace(/\D/g, "").length >= 9;
  const gotowaTresc = tresc.trim() !== "" && tresc.trim() !== POCZATEK.trim();
  const tytul = temat.trim();
  const tekst = tekstWlasnej(tresc, zIg, szablony);
  const html = htmlWlasnej(tytul || "Tytuł wiadomości", tresc, zIg, szablony);
  const ile = ileSmsow(sms);

  async function wyslij(e: React.FormEvent) {
    e.preventDefault();
    if (!adresOk) return info("Sprawdź adres e-mail.", true);
    if (!tytul) return info("Wpisz tytuł wiadomości.", true);
    if (!gotowaTresc) return info("Wpisz treść wiadomości.", true);
    if (!confirm(`Wysłać e-mail „${tytul}” na adres ${doKogo}?`)) return;
    setWysylam(true);
    try {
      const zalaczniki = plik ? [{ nazwa: plik.name, base64: await naBase64(plik) }] : [];
      await funkcja({ kanal: "email", rodzaj: "wiadomosc", adres: doKogo, temat: tytul, tresc: tekst, wlasna: tresc.trim(), html, zalaczniki });
      info(`Wysłano e-mail na ${doKogo}.`);
      setTemat("");
      setTresc(POCZATEK);
      setPlik(null);
      await wczytajWyslane();
    } catch (b) {
      info(`Nie udało się wysłać: ${(b as Error).message}`, true);
    }
    setWysylam(false);
  }

  async function kopiuj() {
    try {
      await navigator.clipboard.writeText(sms);
      info("Skopiowano treść SMS-a.");
    } catch {
      info("Nie udało się skopiować - zaznacz tekst i\u00a0skopiuj go ręcznie.", true);
    }
  }

  return (
    <div className={styles.section}>
      <div className={styles.sectionHead}>
        <div>
          <h2 className={styles.h2}>Wyślij wiadomość</h2>
          <p className={styles.muted}>Do dowolnej osoby, także bez zamówienia.</p>
        </div>
      </div>

      <form onSubmit={wyslij} noValidate className={kanal === "email" ? styles.dwaPanele : undefined}>
        <div className={`${styles.form} ${styles.formJeden}`}>
          <fieldset className={`${styles.checks} ${styles.wybor}`}>
            <legend>Jak wysłać</legend>
            {(["email", "sms"] as const).map((k) => (
              <label key={k}>
                <input type="radio" name="kanal" checked={kanal === k} onChange={() => setKanal(k)} />
                {k === "email" ? "E-mail" : "SMS"}
              </label>
            ))}
          </fieldset>
          {baza.length > 0 && (
            <WyborKlienta
              klienci={baza}
              onWybor={(k) => {
                setAdres(k.klient_email);
                setNumer(k.klient_telefon);
                const brak = kanal === "email" ? !k.klient_email : !k.klient_telefon;
                if (brak) info(`Ta osoba nie ma w\u00a0bazie ${kanal === "email" ? "adresu e-mail" : "numeru telefonu"} - wpisz go ręcznie.`, true);
              }}
            />
          )}
          {kanal === "email" ? (
            <>
              <Pole etykieta="Na adres">
                <input type="email" inputMode="email" autoComplete="off" maxLength={200} placeholder="adres@przyklad.pl" value={adres} onChange={(e) => setAdres(e.target.value)} />
              </Pole>
              <Pole etykieta="Tytuł">
                <input type="text" maxLength={150} value={temat} onChange={(e) => setTemat(e.target.value)} />
              </Pole>
              <Pole etykieta="Treść" podpowiedz="Podpis dopisuje się sam.">
                <textarea rows={8} maxLength={5000} value={tresc} onChange={(e) => setTresc(e.target.value)} />
              </Pole>
              <div className={styles.checks}>
                <label>
                  <input type="checkbox" checked={zIg} onChange={(e) => setZIg(e.target.checked)} />
                  Dodaj prośbę o&nbsp;kontakt na Instagramie
                </label>
              </div>
              <WyborPliku plik={plik} onZmiana={setPlik} zacheta="+ Dołącz zdjęcie albo PDF" />
              <div className={z.przyciski}>
                <button type="submit" className={styles.primary} disabled={wysylam}>
                  {wysylam ? "Wysyłanie…" : "Wyślij e-mail"}
                </button>
                {adresOk && gotowaTresc && (
                  <a className={z.link} href={`mailto:${doKogo}?subject=${encodeURIComponent(tytul)}&body=${encodeURIComponent(tekst)}`}>
                    Otwórz w&nbsp;swojej poczcie
                  </a>
                )}
              </div>
            </>
          ) : (
            <>
              <Pole etykieta="Na numer">
                <input type="tel" autoComplete="off" maxLength={40} value={numer} onChange={(e) => setNumer(e.target.value)} />
              </Pole>
              <Pole
                etykieta="Treść"
                podpowiedz={`${sms.length} znaków, ${ile === 1 ? "1 SMS" : ile < 5 ? `${ile} SMS-y` : `${ile} SMS-ów`}. Bez polskich liter mieści się więcej tekstu w jednej wiadomości.`}
              >
                <textarea rows={5} maxLength={600} value={sms} onChange={(e) => setSms(e.target.value)} />
              </Pole>
              <div className={z.przyciski}>
                <button type="button" className={styles.primary} disabled={!numerOk || !sms.trim()} onClick={() => window.location.assign(linkSmsa(numer, sms.trim()))}>
                  Otwórz w&nbsp;Wiadomościach
                </button>
                <button type="button" className={styles.secondary} disabled={!sms.trim()} onClick={kopiuj}>
                  Kopiuj treść
                </button>
              </div>
              <small className={styles.hint}>SMS wysyłasz z&nbsp;telefonu, ze swojego numeru, więc nie pojawi się na liście wysłanych.</small>
            </>
          )}
        </div>
        {kanal === "email" && <PodgladMaila temat={tytul || "(wpisz tytuł)"} html={html} />}
      </form>

      {wyslane.length > 0 && (
        <section aria-labelledby="wiad-wyslane">
          <h3 id="wiad-wyslane" className={styles.h3}>
            Wysłane
          </h3>
          <ul className={z.wyslaneWlasne}>
            {wyslane.map((w) => (
              <li key={w.id}>
                <details>
                  <summary>
                    <strong>{w.temat}</strong>
                    <small>
                      {kiedySlownie(w.kiedy)}, {w.adres}
                    </small>
                  </summary>
                  <p>{w.tresc}</p>
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
