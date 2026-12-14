"use client";

import { useEffect, useRef, useState } from "react";
import {
  type DlaKlienta,
  POWIADOMIENIA,
  type Powiadomienie,
  type Status,
  type Wyslana,
  ileSmsow,
  kiedySlownie,
  trescEmaila,
  trescSmsa,
} from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import { zrobPdf } from "./dokument";
import { Pole, sb, usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";

const MAX_PLIK = 10 * 1024 * 1024;

const naBase64 = (plik: File) =>
  new Promise<string>((ok, blad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = () => blad(new Error("nie udało się odczytać pliku"));
    r.readAsDataURL(plik);
  });

/** Wywołuje funkcję wiadomosc-klienta; błąd z niej wraca jako zwykły komunikat. */
async function funkcja<T>(body: object): Promise<T> {
  const { data, error } = await sb().functions.invoke("wiadomosc-klienta", { body });
  if (!error) return data as T;
  const opis = "context" in error ? ((await (error.context as Response).json?.().catch(() => null)) as { blad?: string } | null)?.blad : null;
  throw new Error(opis ?? "nie udało się połączyć z funkcją wysyłającą");
}

type Kanaly = { email: boolean; sms: boolean };

/**
 * Dokument PDF, e-mail i SMS do klienta. Nic nie wysyła się samo: każda rzecz ma osobny przycisk.
 * Wysyłka z panelu działa po dodaniu kluczy (Resend, SMSAPI) w Supabase; bez nich zostaje wysyłka ręczna.
 */
export function Powiadomienia({
  dane,
  email,
  telefon,
  status,
  zapisane,
  wyslane,
  onWyslano,
}: {
  dane: DlaKlienta;
  email: string;
  telefon: string;
  status: Status;
  /** false = zamówienie ma niezapisane zmiany albo jeszcze nie istnieje */
  zapisane: boolean;
  wyslane: Wyslana[];
  onWyslano: () => void;
}) {
  const { info } = usePanel();
  const [wybrany, setWybrany] = useState<Powiadomienie | null>(null);
  const [kanaly, setKanaly] = useState<Kanaly | null>(null);
  const [adres, setAdres] = useState<string | null>(null);
  const [numer, setNumer] = useState<string | null>(null);
  const [wlasnyEmail, setWlasnyEmail] = useState<string | null>(null);
  const [wlasnySms, setWlasnySms] = useState<string | null>(null);
  const [zPdfem, setZPdfem] = useState(true);
  const [plik, setPlik] = useState<File | null>(null);
  const [zajete, setZajete] = useState(false);
  const wybor = useRef<HTMLInputElement>(null);
  const [mozeUdostepnic] = useState(() => {
    try {
      return navigator.canShare?.({ files: [new File(["x"], "x.pdf", { type: "application/pdf" })] }) ?? false;
    } catch {
      return false;
    }
  });

  useEffect(() => {
    let aktualne = true;
    funkcja<Kanaly>({ stan: true })
      .then((k) => aktualne && setKanaly(k))
      .catch(() => aktualne && setKanaly({ email: false, sms: false }));
    return () => {
      aktualne = false;
    };
  }, []);

  const rodzaj = wybrany ?? (status === "do_naprawy" ? "naprawa" : status === "wykonane" || status === "wydane" ? "wykonanie" : "przyjecie");
  const dokument = POWIADOMIENIA.find((p) => p.id === rodzaj)!.dokument;
  const temat = `${dokument} nr ${dane.id} - Caramel Jewelry`;
  const trescE = wlasnyEmail ?? trescEmaila(rodzaj, dane);
  const trescS = wlasnySms ?? trescSmsa(rodzaj, dane);
  const doKogoE = (adres ?? email).trim();
  const doKogoS = (numer ?? telefon).trim();
  const emailOk = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(doKogoE);
  const numerOk = doKogoS.replace(/\D/g, "").length >= 9;
  const ile = ileSmsow(trescS);

  async function wykonaj(co: () => Promise<void>) {
    setZajete(true);
    try {
      await co();
    } catch (e) {
      if ((e as Error).name !== "AbortError") info(`Nie udało się: ${(e as Error).message}.`, true);
    }
    setZajete(false);
  }

  const pobierz = () =>
    wykonaj(async () => {
      const pdf = await zrobPdf(rodzaj, dane);
      const a = document.createElement("a");
      a.href = URL.createObjectURL(pdf);
      a.download = pdf.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
    });
  const udostepnij = () => wykonaj(async () => navigator.share({ files: [await zrobPdf(rodzaj, dane)], title: temat }));

  const wyslijEmail = () => {
    if (!confirm(`Wysłać e-mail na adres ${doKogoE}?`)) return;
    wykonaj(async () => {
      const pliki = [...(zPdfem ? [await zrobPdf(rodzaj, dane)] : []), ...(plik ? [plik] : [])];
      const zalaczniki = await Promise.all(pliki.map(async (p) => ({ nazwa: p.name, base64: await naBase64(p) })));
      await funkcja({ kanal: "email", zamowienie_id: dane.id, rodzaj, adres: doKogoE, temat, tresc: trescE, zalaczniki });
      info(`Wysłano e-mail na ${doKogoE}.`);
      onWyslano();
    });
  };
  const wyslijSms = () => {
    if (!confirm(`Wysłać SMS na numer ${doKogoS}?`)) return;
    wykonaj(async () => {
      await funkcja({ kanal: "sms", zamowienie_id: dane.id, rodzaj, adres: doKogoS, tresc: trescS });
      info(`Wysłano SMS na ${doKogoS}.`);
      onWyslano();
    });
  };

  return (
    <section className={`${styles.form} ${z.powiadomienia}`} aria-labelledby="zam-powiadomienia">
      <h3 id="zam-powiadomienia" className={`${styles.h3} ${styles.fieldWide}`}>
        Dla klienta
      </h3>
      <p className={`${styles.muted} ${styles.fieldWide} ${z.podpowiedz}`}>
        Nic nie wysyła się samo. PDF, e-mail i&nbsp;SMS są niezależne - użyj tylko tego, czego chcesz.
        {!zapisane && " Najpierw zapisz zamówienie."}
      </p>
      <fieldset className={`${styles.checks} ${styles.fieldWide}`}>
        <legend>O czym</legend>
        {POWIADOMIENIA.map((p) => (
          <label key={p.id}>
            <input
              type="radio"
              name="powiadomienie"
              checked={rodzaj === p.id}
              onChange={() => {
                setWybrany(p.id);
                setWlasnyEmail(null);
                setWlasnySms(null);
              }}
            />
            {p.nazwa}
          </label>
        ))}
      </fieldset>

      <fieldset className={`${styles.fieldWide} ${z.kanal}`} disabled={!zapisane || zajete}>
        <legend>Dokument PDF</legend>
        <p className={styles.muted}>{dokument}. Uwagi i&nbsp;opis z&nbsp;zamówienia nie trafiają do dokumentu.</p>
        <div className={z.przyciski}>
          <button type="button" className={styles.primary} onClick={pobierz}>
            Pobierz PDF
          </button>
          {mozeUdostepnic && (
            <button type="button" className={styles.secondary} onClick={udostepnij}>
              Udostępnij
            </button>
          )}
        </div>
      </fieldset>

      <fieldset className={z.kanal} disabled={!zapisane || zajete}>
        <legend>
          E-mail {kanaly && !kanaly.email && <span className={styles.badge}>czeka na klucz</span>}
        </legend>
        <Pole etykieta="Na adres">
          <input type="email" autoComplete="off" placeholder="adres@przyklad.pl" value={adres ?? email} onChange={(e) => setAdres(e.target.value)} />
        </Pole>
        <Pole etykieta="Treść">
          <textarea rows={9} maxLength={10000} value={trescE} onChange={(e) => setWlasnyEmail(e.target.value)} />
        </Pole>
        <div className={styles.checks}>
          <label>
            <input type="checkbox" checked={zPdfem} onChange={(e) => setZPdfem(e.target.checked)} />
            Dołącz dokument PDF
          </label>
        </div>
        <div className={z.przyciski}>
          <button type="button" className={z.link} onClick={() => wybor.current?.click()}>
            {plik ? `Zmień plik: ${plik.name}` : "+ Dołącz inny plik, np. dowód sprzedaży"}
          </button>
          {plik && (
            <button type="button" className={styles.linkDanger} onClick={() => setPlik(null)}>
              Usuń plik
            </button>
          )}
          <input
            ref={wybor}
            type="file"
            hidden
            accept="application/pdf,image/*"
            onChange={(e) => {
              const p = e.target.files?.[0];
              e.target.value = "";
              if (!p) return;
              if (p.size > MAX_PLIK) return info("Plik jest za duży (maks. 10 MB).", true);
              setPlik(p);
            }}
          />
        </div>
        <div className={z.przyciski}>
          <button type="button" className={styles.primary} disabled={!kanaly?.email || !emailOk || !trescE.trim()} onClick={wyslijEmail}>
            Wyślij e-mail
          </button>
          {emailOk && zapisane && (
            <a className={z.link} href={`mailto:${doKogoE}?subject=${encodeURIComponent(temat)}&body=${encodeURIComponent(trescE)}`}>
              Otwórz w&nbsp;swojej poczcie
            </a>
          )}
        </div>
        {kanaly && !kanaly.email && (
          <small className={styles.hint}>Wysyłka z&nbsp;panelu ruszy po dodaniu klucza Resend. Do tego czasu pobierz PDF i&nbsp;dołącz go w&nbsp;swojej poczcie.</small>
        )}
      </fieldset>

      <fieldset className={z.kanal} disabled={!zapisane || zajete}>
        <legend>
          SMS {kanaly && !kanaly.sms && <span className={styles.badge}>czeka na klucz</span>}
        </legend>
        <Pole etykieta="Na numer">
          <input type="tel" autoComplete="off" value={numer ?? telefon} onChange={(e) => setNumer(e.target.value)} />
        </Pole>
        <Pole
          etykieta="Treść"
          podpowiedz={`${trescS.length} znaków, ${ile === 1 ? "1 SMS" : ile < 5 ? `${ile} SMS-y` : `${ile} SMS-ów`}. Bez polskich liter mieści się więcej tekstu w jednej wiadomości.`}
        >
          <textarea rows={5} maxLength={600} value={trescS} onChange={(e) => setWlasnySms(e.target.value)} />
        </Pole>
        <div className={z.przyciski}>
          <button type="button" className={styles.primary} disabled={!kanaly?.sms || !numerOk || !trescS.trim()} onClick={wyslijSms}>
            Wyślij SMS
          </button>
          {numerOk && zapisane && (
            <a className={z.link} href={`sms:${doKogoS.replace(/[^\d+]/g, "")}?&body=${encodeURIComponent(trescS)}`}>
              Otwórz w&nbsp;telefonie
            </a>
          )}
        </div>
        {kanaly && !kanaly.sms && (
          <small className={styles.hint}>Wysyłka z&nbsp;panelu ruszy po dodaniu tokenu SMSAPI. Na telefonie gotową treść otworzysz już teraz w&nbsp;wiadomościach.</small>
        )}
      </fieldset>

      {wyslane.length > 0 && (
        <div className={styles.fieldWide}>
          <p className={z.maly}>Wysłane z&nbsp;panelu</p>
          <ul className={z.wyslane}>
            {wyslane.map((w) => (
              <li key={w.id}>
                {kiedySlownie(w.kiedy)} - {w.kanal === "sms" ? "SMS" : "e-mail"}, {POWIADOMIENIA.find((p) => p.id === w.rodzaj)?.nazwa.toLowerCase()}, {w.adres}
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
