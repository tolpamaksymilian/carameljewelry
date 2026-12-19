"use client";

import { useEffect, useRef, useState } from "react";
import type { Klient } from "@/lib/zamowienia";
import styles from "./Admin.module.css";
import z from "./Zamowienia.module.css";

/** Szukanie osoby z dotychczasowych zamówień i próśb o wycenę; wybór przekazuje jej dane. */
export function WyborKlienta({ klienci, onWybor }: { klienci: Klient[]; onWybor: (k: Klient) => void }) {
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
