"use client";

import { useRef } from "react";
import styles from "./Admin.module.css";
import { usePanel } from "./wspolne";
import z from "./Zamowienia.module.css";

const MAX_PLIK = 10 * 1024 * 1024;

export const naBase64 = (plik: File) =>
  new Promise<string>((ok, blad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(",")[1]);
    r.onerror = () => blad(new Error("nie udało się odczytać pliku"));
    r.readAsDataURL(plik);
  });

/** Wybór jednego pliku (PDF albo zdjęcie do 10 MB) do dołączenia do e-maila. */
export function WyborPliku({ plik, onZmiana, zacheta }: { plik: File | null; onZmiana: (p: File | null) => void; zacheta: string }) {
  const { info } = usePanel();
  const wybor = useRef<HTMLInputElement>(null);
  return (
    <div className={z.przyciski}>
      <button type="button" className={z.link} onClick={() => wybor.current?.click()}>
        {plik ? `Zmień plik: ${plik.name}` : zacheta}
      </button>
      {plik && (
        <button type="button" className={styles.linkDanger} onClick={() => onZmiana(null)}>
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
          onZmiana(p);
        }}
      />
    </div>
  );
}
