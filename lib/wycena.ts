import { siteConfig } from "@/config/site";
import { blok, dzial, kontaktIg, kwotaRazem, naglowek, oprawa, para, przycisk, akapit, stopkaKontaktu, tekstKontaktu, zakonczenie } from "./email";
import { type Szablony, wypelnij } from "./szablony";
import { type Zapytanie, zlPelne } from "./zamowienia";

/** Odpowiedź na prośbę o wycenę z kreatora. */

/** Puste pola nie trafiają do wiadomości. */
export type Wycena = { cena: number | null; czas: string };

export const linkProjektu = (q: Zapytanie) => (q.projekt ? `https://${siteConfig.domain}/kreator${q.projekt}` : "");
export const tematWyceny = (s: Szablony) => wypelnij(s["wycena.temat"], {}).trim();
export const trescWyceny = (q: Zapytanie, s: Szablony) => wypelnij(s["wycena.tresc"], { imie: q.imie });

export function tekstWyceny(q: Zapytanie, w: Wycena, tresc: string, s: Szablony): string {
  return [
    tresc.trim(),
    "",
    ...(w.cena !== null ? [`Cena: ${zlPelne(w.cena)}`] : []),
    ...(w.czas.trim() ? [`Czas wykonania: ${w.czas.trim()}`] : []),
    ...(w.cena !== null || w.czas.trim() ? [""] : []),
    ...(q.opis ? ["Twój projekt:", q.opis, ""] : []),
    ...(q.projekt ? [`Zobacz projekt: ${linkProjektu(q)}`, ""] : []),
    ...tekstKontaktu(s),
    "",
    s["wspolne.podziekowanie"],
    s["wspolne.podpis"],
    siteConfig.domain,
  ].join("\n");
}

export function htmlWyceny(q: Zapytanie, w: Wycena, tresc: string, s: Szablony): string {
  const czas = w.czas.trim();
  return oprawa(
    tematWyceny(s),
    w.cena !== null ? `Cena: ${zlPelne(w.cena)}` : tresc.replace(/\s+/g, " ").slice(0, 140),
    [
      naglowek(s["wycena.naglowek"], akapit(tresc)),
      w.cena !== null || czas
        ? blok(dzial("WYCENA") + (w.cena !== null ? kwotaRazem("CENA", zlPelne(w.cena), 4) : "") + (czas ? `<div style="height:6px;line-height:6px;">&nbsp;</div>${para("Czas wykonania", czas)}` : ""))
        : "",
      q.opis || q.projekt
        ? blok(dzial("TWÓJ PROJEKT") + (q.opis ? akapit(q.opis) : "") + (q.projekt ? `<div style="height:14px;line-height:14px;">&nbsp;</div>${przycisk(linkProjektu(q), "Zobacz projekt", "jasny")}` : ""))
        : "",
      kontaktIg(s),
      zakonczenie(s["wspolne.podziekowanie"], s),
      stopkaKontaktu(s),
    ].join("\n"),
  );
}
