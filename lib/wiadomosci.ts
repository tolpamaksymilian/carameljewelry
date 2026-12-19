import { siteConfig } from "@/config/site";
import { type Kolumna, akapit, blok, dzial, esc, kontaktIg, kwotaRazem, naglowek, oprawa, para, stopkaKontaktu, tabela, tekstKontaktu, zakonczenie } from "./email";
import { type Szablony, wypelnij } from "./szablony";
import { type DlaKlienta, type Powiadomienie, dataSlownie, dzis, nazwaProduktu, suma, wartoscZamowienia, zlPelne } from "./zamowienia";

/** E-maile o przyjęciu, wykonaniu i naprawie (teksty: lib/szablony.ts). Potwierdzenie sprzedaży ma własną treść: lib/sprzedaz.ts. */
type Rodzaj = Exclude<Powiadomienie, "sprzedaz">;

export const tematWiadomosci = (rodzaj: Rodzaj, z: DlaKlienta, s: Szablony) => wypelnij(s[`${rodzaj}.temat`], { nr: z.id, imie: z.klient }).trim();
/** Początek e-maila, do zmiany w panelu. Dane zamówienia i tabelka dopisują się pod nim same. */
export const wiadomosc = (rodzaj: Rodzaj, z: DlaKlienta, s: Szablony) => wypelnij(s[`${rodzaj}.tresc`], { nr: z.id, imie: z.klient });

function daneZamowienia(rodzaj: Rodzaj, z: DlaKlienta): [string, string][] {
  const dane: [string, string][] = [["Nr zamówienia", String(z.id)]];
  if (z.klient) dane.push(["Dla", z.klient]);
  if (rodzaj === "naprawa") return [...dane, ["Data przyjęcia do naprawy", dataSlownie(dzis())]];
  dane.push(["Data przyjęcia", dataSlownie(z.data_przyjecia)]);
  if (rodzaj === "przyjecie" && z.termin) dane.push(["Planowany termin", dataSlownie(z.termin)]);
  if (rodzaj === "wykonanie" && z.data_wykonania) dane.push(["Data wykonania", dataSlownie(z.data_wykonania)]);
  return dane;
}

/** Kwoty pod tabelką. Bez kompletu cen i przy naprawie nie ma żadnej. */
function kwoty(rodzaj: Rodzaj, z: DlaKlienta): { razem: number; reszta: [string, string][] } | null {
  const razem = wartoscZamowienia(z);
  if (rodzaj === "naprawa" || razem === null) return null;
  if (z.zaplacono <= 0) return { razem, reszta: [] };
  const zostalo = Math.round((razem - z.zaplacono) * 100) / 100;
  return { razem, reszta: [["Wpłacono", zlPelne(z.zaplacono)], zostalo > 0 ? ["Zostało do zapłaty", zlPelne(zostalo)] : ["Zamówienie", "opłacone w całości"]] };
}

const szczegoly = (p: DlaKlienta["pozycje"][number]) => [
  ...(p.kamienie.length ? [`Kamienie: ${p.kamienie.join(", ")}`] : []),
  ...(p.dlugosc ? [`Długość: ${p.dlugosc}${/^[\d.,\s]+$/.test(p.dlugosc) ? " cm" : ""}`] : []),
];

/** Wersja bez formatowania, dla programów pocztowych, które nie pokazują HTML. */
export function tekstWiadomosci(rodzaj: Rodzaj, z: DlaKlienta, tresc: string, s: Szablony): string {
  const k = kwoty(rodzaj, z);
  return [
    tresc.trim(),
    "",
    ...tekstKontaktu(s),
    "",
    ...daneZamowienia(rodzaj, z).map(([n, w]) => `${n}: ${w}`),
    "",
    ...z.pozycje.map((p) => {
      const cena = rodzaj !== "naprawa" && p.cena !== null ? ` = ${zlPelne(suma([p]))}` : "";
      return [`- ${nazwaProduktu(p)}, ${p.ilosc} szt.${cena}`, ...szczegoly(p).map((t) => `  ${t}`)].join("\n");
    }),
    ...(k ? ["", `Razem: ${zlPelne(k.razem)}`, ...k.reszta.map(([n, w]) => `${n}: ${w}`)] : []),
    "",
    s["wspolne.podziekowanie"],
    s["wspolne.podpis"],
    siteConfig.domain,
  ].join("\n");
}

export function htmlWiadomosci(rodzaj: Rodzaj, z: DlaKlienta, tresc: string, s: Szablony): string {
  const zCenami = rodzaj !== "naprawa" && z.pozycje.some((p) => p.cena !== null);
  const kolumny: Kolumna[] = [
    { nazwa: "Biżuteria", gdzie: "left" },
    { nazwa: "Ilość", gdzie: "center" },
    ...(zCenami ? ([{ nazwa: "Cena za\u00a0szt.", gdzie: "right" }, { nazwa: "Wartość", gdzie: "right" }] as Kolumna[]) : []),
  ];
  const wiersze = z.pozycje.map((p) => [
    `<strong>${esc(nazwaProduktu(p))}</strong>${szczegoly(p)
      .map((t) => `<br><span style="font-size:12px;color:#704736;">${esc(t)}</span>`)
      .join("")}`,
    String(p.ilosc),
    ...(zCenami ? (p.cena === null ? ["-", "-"] : [zlPelne(p.cena), zlPelne(suma([p]))]) : []),
  ]);
  const k = kwoty(rodzaj, z);

  return oprawa(
    tematWiadomosci(rodzaj, z, s),
    tresc.replace(/^\s*Dzień dobry,?\s*/i, "").replace(/\s+/g, " ").slice(0, 140),
    [
      naglowek(s[`${rodzaj}.naglowek`], akapit(tresc)),
      kontaktIg(s),
      blok(dzial("DANE ZAMÓWIENIA") + daneZamowienia(rodzaj, z).map(([n, w]) => para(n, w)).join("\n")),
      wiersze.length
        ? blok(
            dzial(rodzaj === "naprawa" ? "BIŻUTERIA Z TEGO ZAMÓWIENIA" : "TWOJA BIŻUTERIA") +
              tabela(kolumny, wiersze) +
              (k ? `${kwotaRazem("RAZEM", zlPelne(k.razem))}<div style="height:6px;line-height:6px;">&nbsp;</div>${k.reszta.map(([n, w]) => para(n, w)).join("\n")}` : ""),
          )
        : "",
      zakonczenie(s["wspolne.podziekowanie"], s),
      stopkaKontaktu(s),
    ].join("\n"),
  );
}
