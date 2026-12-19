"use client";

import { useState } from "react";
import type { Szablony } from "@/lib/szablony";
import { linkProjektu } from "@/lib/wycena";
import { type Wyslana, type Zapytanie, kiedySlownie } from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import { OdpowiedzWyceny } from "./OdpowiedzWyceny";
import { opisBledu, sb, usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";
import type { Wzor } from "./ZamowienieEdytor";

/** Prośby o wycenę wysłane z kreatora: najpierw te bez odpowiedzi, od najnowszych. */
export function Zapytania({
  lista,
  odpowiedzi,
  szablony,
  onZmiana,
  onOtworz,
  onZamowienie,
}: {
  lista: Zapytanie[];
  odpowiedzi: Wyslana[];
  szablony: Szablony;
  onZmiana: () => Promise<boolean>;
  onOtworz: (zamowienie: number) => void;
  onZamowienie: (id: number, wzor: Wzor) => void;
}) {
  const { info } = usePanel();
  const [zajete, setZajete] = useState(false);
  const [pisze, setPisze] = useState<number | null>(null);

  async function wykonaj(co: PromiseLike<{ error: unknown }>, gotowe: string) {
    setZajete(true);
    const { error } = await co;
    if (error) info(opisBledu(error), true);
    else {
      await onZmiana();
      info(gotowe);
    }
    setZajete(false);
  }

  if (!lista.length) return <p className={z.pusto}>Nie ma jeszcze żadnych próśb o&nbsp;wycenę. Pojawią się tu, gdy ktoś wyśle projekt z&nbsp;kreatora.</p>;

  return (
    <ul className={z.prosby} aria-busy={zajete}>
      {[...lista]
        .sort((a, b) => Number(a.zalatwione) - Number(b.zalatwione) || b.id - a.id)
        .map((q) => {
          const projekt = linkProjektu(q);
          const wyslane = odpowiedzi.filter((o) => o.zapytanie_id === q.id);
          return (
            <li key={q.id} className={z.prosba} data-zalatwione={q.zalatwione || undefined}>
              <div className={z.prosbaGlowa}>
                <strong>{q.imie}</strong>
                <time dateTime={q.kiedy}>{kiedySlownie(q.kiedy)}</time>
                {!q.zalatwione && <span className={styles.badge}>nowa</span>}
              </div>
              <p className={z.prosbaKontakt}>
                {q.email && <a href={`mailto:${q.email}`}>{q.email}</a>}
                {q.telefon && <a href={`tel:${q.telefon.replace(/[^\d+]/g, "")}`}>{q.telefon}</a>}
              </p>
              {q.wiadomosc && <p className={z.prosbaTresc}>{q.wiadomosc}</p>}
              {q.opis && <p className={`${z.prosbaTresc} ${z.prosbaOpis}`}>{q.opis}</p>}
              {wyslane.map((o) => (
                <p key={o.id} className={z.odpisano}>
                  Odpowiedź wysłana {kiedySlownie(o.kiedy)} na {o.adres}
                </p>
              ))}
              {pisze === q.id ? (
                <OdpowiedzWyceny prosba={q} szablony={szablony} onZamknij={() => setPisze(null)} onWyslano={onZmiana} />
              ) : (
              <>
              <div className={z.glowne}>
                <button type="button" className={wyslane.length ? styles.secondary : styles.primary} disabled={zajete || pisze !== null} onClick={() => setPisze(q.id)}>
                  {wyslane.length ? "Napisz jeszcze raz" : "Odpowiedz e-mailem"}
                </button>
                {q.zamowienie_id ? (
                  <button type="button" className={styles.secondary} onClick={() => onOtworz(q.zamowienie_id!)}>
                    Zamówienie nr&nbsp;{q.zamowienie_id}
                  </button>
                ) : (
                  <button
                    type="button"
                    className={styles.secondary}
                    disabled={zajete}
                    onClick={() =>
                      onZamowienie(q.id, {
                        nazwa: `Projekt z kreatora - ${q.imie}`.slice(0, 200),
                        klient: q.imie,
                        klient_email: q.email,
                        klient_telefon: q.telefon,
                        uwagi: [q.wiadomosc, q.opis].filter(Boolean).join("\n\n"),
                        link_projektu: projekt,
                      })
                    }
                  >
                    Utwórz zamówienie
                  </button>
                )}
              </div>
              <div className={z.przyciski}>
                {projekt && (
                  <a className={z.link} href={projekt} target="_blank" rel="noopener noreferrer">
                    Zobacz projekt ↗
                  </a>
                )}
                <button
                  type="button"
                  className={z.link}
                  disabled={zajete}
                  onClick={() =>
                    wykonaj(
                      sb().from("zapytania").update({ zalatwione: !q.zalatwione }).eq("id", q.id),
                      q.zalatwione ? "Prośba znowu czeka na odpowiedź." : "Oznaczono jako załatwioną.",
                    )
                  }
                >
                  {q.zalatwione ? "Oznacz jako nową" : "Załatwione"}
                </button>
                <button
                  type="button"
                  className={styles.linkDanger}
                  disabled={zajete}
                  onClick={() =>
                    confirm(`Usunąć prośbę o wycenę od: ${q.imie}? Tej operacji nie da się cofnąć.`) &&
                    wykonaj(sb().from("zapytania").delete().eq("id", q.id), "Usunięto prośbę o wycenę.")
                  }
                >
                  Usuń
                </button>
              </div>
              </>
              )}
            </li>
          );
        })}
    </ul>
  );
}
