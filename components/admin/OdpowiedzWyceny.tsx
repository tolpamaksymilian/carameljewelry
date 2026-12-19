"use client";

import { useEffect, useState } from "react";
import type { Szablony } from "@/lib/szablony";
import { htmlWyceny, tekstWyceny, tematWyceny, trescWyceny } from "@/lib/wycena";
import { type Zapytanie, kwota } from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import { Pole, PodgladMaila, funkcja, sb, usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";

/** E-mail w odpowiedzi na prośbę o wycenę. Wysyła się dopiero po kliknięciu i potwierdzeniu. */
export function OdpowiedzWyceny({ prosba: q, szablony, onWyslano, onZamknij }: { prosba: Zapytanie; szablony: Szablony; onWyslano: () => Promise<unknown>; onZamknij: () => void }) {
  const { info, ustawNiezapisane } = usePanel();
  const [adres, setAdres] = useState(q.email);
  const [cena, setCena] = useState("");
  const [czas, setCzas] = useState("");
  const [wlasna, setWlasna] = useState<string | null>(null);
  const [zalatwione, setZalatwione] = useState(true);
  const [wysylam, setWysylam] = useState(false);

  const zmienione = Boolean(cena || czas || wlasna !== null);
  useEffect(() => {
    ustawNiezapisane(zmienione);
    return () => ustawNiezapisane(false);
  }, [zmienione, ustawNiezapisane]);

  const tresc = wlasna ?? trescWyceny(q, szablony);
  const ile = kwota(cena);
  const zlaCena = Number.isNaN(ile);
  const wycena = { cena: zlaCena ? null : ile, czas };
  const temat = tematWyceny(szablony);
  const tekst = tekstWyceny(q, wycena, tresc, szablony);
  const html = htmlWyceny(q, wycena, tresc, szablony);
  const doKogo = adres.trim();
  const adresOk = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(doKogo);

  async function wyslij(e: React.FormEvent) {
    e.preventDefault();
    if (!adresOk) return info("Sprawdź adres e-mail.", true);
    if (zlaCena) return info("Cenę wpisz jako liczbę, np. 180 albo 179,90.", true);
    if (!confirm(`Wysłać ${ile === null ? "odpowiedź bez ceny" : "wycenę"} na adres ${doKogo}?`)) return;
    setWysylam(true);
    try {
      await funkcja({ kanal: "email", rodzaj: "wycena", zapytanie_id: q.id, adres: doKogo, temat, tresc: tekst, html });
    } catch (b) {
      setWysylam(false);
      return info(`Nie udało się wysłać: ${(b as Error).message}`, true);
    }
    const { error } = zalatwione && !q.zalatwione ? await sb().from("zapytania").update({ zalatwione: true }).eq("id", q.id) : { error: null };
    info(error ? `Wysłano e-mail na ${doKogo}, ale nie udało się oznaczyć prośby jako załatwionej.` : `Wysłano e-mail na ${doKogo}.`, Boolean(error));
    onZamknij();
    await onWyslano();
  }

  return (
    <form className={z.odpowiedz} onSubmit={wyslij} noValidate>
      <h3 className={styles.h3}>Odpowiedź e-mailem</h3>
      <Pole etykieta="Na adres">
        <input type="email" inputMode="email" autoComplete="off" placeholder="adres@przyklad.pl" value={adres} onChange={(e) => setAdres(e.target.value)} />
      </Pole>
      <div className={z.paraPol}>
        <Pole etykieta="Cena w złotych">
          <input inputMode="decimal" maxLength={12} placeholder="np. 180" value={cena} onChange={(e) => setCena(e.target.value)} aria-invalid={zlaCena || undefined} />
        </Pole>
        <Pole etykieta="Czas wykonania">
          <input type="text" maxLength={80} placeholder="nieobowiązkowo" value={czas} onChange={(e) => setCzas(e.target.value)} />
        </Pole>
      </div>
      <Pole etykieta="Początek wiadomości" podpowiedz="Cena, opis projektu i prośba o kontakt na Instagramie dopisują się pod nim same. Stały tekst zmienisz w zakładce E-maile.">
        <textarea rows={5} maxLength={4000} value={tresc} onChange={(e) => setWlasna(e.target.value)} />
      </Pole>
      <PodgladMaila temat={temat} html={html} />
      <div className={styles.checks}>
        <label>
          <input type="checkbox" checked={zalatwione} onChange={(e) => setZalatwione(e.target.checked)} />
          Po wysłaniu oznacz jako załatwioną
        </label>
      </div>
      <div className={z.przyciski}>
        <button type="submit" className={styles.primary} disabled={wysylam || !adresOk || !tresc.trim()}>
          {wysylam ? "Wysyłanie…" : "Wyślij e-mail"}
        </button>
        <button type="button" className={styles.secondary} disabled={wysylam} onClick={() => (!zmienione || confirm("Zamknąć bez wysyłania?")) && onZamknij()}>
          Anuluj
        </button>
        {adresOk && (
          <a className={z.link} href={`mailto:${doKogo}?subject=${encodeURIComponent(temat)}&body=${encodeURIComponent(tekst)}`}>
            Otwórz w&nbsp;swojej poczcie
          </a>
        )}
      </div>
    </form>
  );
}
