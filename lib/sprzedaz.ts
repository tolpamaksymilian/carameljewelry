import { type Kolumna, PODPIS, SANS, blok, dzial, esc, kwotaRazem, naglowek, oprawa, para, stopka, tabela, zakonczenie } from "./email";
import { type DlaKlienta, dataSlownie, nazwaProduktu, suma, wartoscZamowienia, zlPelne } from "./zamowienia";

/** Potwierdzenie sprzedaży: treść wspólna dla e-maila i dokumentu PDF (components/admin/dokument.ts). */

export type Platnosc = "gotowka" | "przelew" | "inny";
export const PLATNOSCI: { id: Platnosc; nazwa: string }[] = [
  { id: "gotowka", nazwa: "Gotówka" },
  { id: "przelew", nazwa: "Przelew / BLIK" },
  { id: "inny", nazwa: "Inny" },
];

export type Sprzedaz = {
  numer: string;
  data: string;
  sprzedawca: string;
  /** nieobowiązkowy */
  nabywca: string;
  platnosc: Platnosc;
  /** opis przy „Inny” */
  inny: string;
  /** „” = jeszcze bez zapłaty */
  dataZaplaty: string;
};

export const PODZIEKOWANIE = "Dziękuję za zakup i zaufanie!";
/** Podstawa prawna i limit dotyczą 2026 roku - sprawdź je przy zmianie roku. */
export const PODSTAWA =
  "Sprzedaż prowadzona w ramach działalności nierejestrowanej na podstawie art. 5 ustawy z dnia 6 marca 2018 r. - Prawo przedsiębiorców (Dz.U. z 2026 r. poz. 1484). Zgodnie z art. 5 ust. 1 przychód należny z działalności nie może przekroczyć w żadnym kwartale 225% minimalnego wynagrodzenia za pracę. Limit na 2026 rok wynosi 10 813,50 zł na kwartał. Warunkiem jest również niewykonywanie działalności gospodarczej w okresie ostatnich 60 miesięcy.";
export const POTWIERDZENIE = "Dokument stanowi potwierdzenie dokonania sprzedaży.";

export const nazwaPlatnosci = (s: Sprzedaz, id: Platnosc) => {
  const { nazwa } = PLATNOSCI.find((p) => p.id === id)!;
  return id === "inny" && s.platnosc === "inny" && s.inny.trim() ? `${nazwa}: ${s.inny.trim()}` : nazwa;
};
export const dataZaplaty = (s: Sprzedaz) => (s.dataZaplaty ? dataSlownie(s.dataZaplaty) : "-");

/** Czego brakuje, żeby wystawić dokument; null = można wysłać. */
export function brakiSprzedazy(z: DlaKlienta, s: Sprzedaz): string | null {
  if (!s.sprzedawca.trim()) return "Wpisz imię i nazwisko sprzedawcy.";
  if (!s.numer.trim()) return "Wpisz numer dokumentu.";
  if (!s.data) return "Wybierz datę sprzedaży.";
  if (s.platnosc === "inny" && !s.inny.trim()) return "Wpisz, jaki to sposób płatności.";
  if (wartoscZamowienia(z) === null) return "Uzupełnij ceny wszystkich pozycji w zamówieniu.";
  return null;
}

/** Wersja bez formatowania, dla programów pocztowych, które nie pokazują HTML. */
export function tekstSprzedazy(z: DlaKlienta, s: Sprzedaz): string {
  return [
    "CARAMEL",
    "POTWIERDZENIE SPRZEDAŻY",
    "",
    `Nr dokumentu: ${s.numer}`,
    `Data sprzedaży: ${s.data && dataSlownie(s.data)}`,
    "",
    `Sprzedawca: ${s.sprzedawca}`,
    ...(s.nabywca.trim() ? [`Nabywca: ${s.nabywca}`] : []),
    "",
    "PRZEDMIOT SPRZEDAŻY",
    ...z.pozycje.map((p) => `${nazwaProduktu(p)}: ${p.ilosc} × ${zlPelne(p.cena ?? 0)} = ${zlPelne(suma([p]))}`),
    "",
    `ŁĄCZNA KWOTA DO ZAPŁATY: ${zlPelne(suma(z.pozycje))}`,
    `Sposób płatności: ${nazwaPlatnosci(s, s.platnosc)}`,
    `Data otrzymania zapłaty: ${dataZaplaty(s)}`,
    "",
    PODZIEKOWANIE,
    PODPIS,
    "",
    PODSTAWA,
    "",
    POTWIERDZENIE,
  ].join("\n");
}

const KOLUMNY: Kolumna[] = [
  { nazwa: "Nazwa produktu", gdzie: "left" },
  { nazwa: "Ilość", gdzie: "center" },
  { nazwa: "Cena jednostkowa", gdzie: "right" },
  { nazwa: "Wartość", gdzie: "right" },
];

export const tematSprzedazy = (s: Sprzedaz) => `Potwierdzenie sprzedaży nr ${s.numer} - Caramel`;

export function htmlSprzedazy(z: DlaKlienta, s: Sprzedaz): string {
  const platnosci = PLATNOSCI.map(({ id }) => {
    const nazwa = esc(nazwaPlatnosci(s, id));
    return `<p style="margin:0 0 3px;${SANS}font-size:15px;line-height:1.5;">${id === s.platnosc ? `&#9745;&nbsp; <strong>${nazwa}</strong>` : `&#9744;&nbsp; ${nazwa}`}</p>`;
  }).join("\n");

  return oprawa(
    tematSprzedazy(s),
    `Dziękuję za zakup! Łączna kwota: ${zlPelne(suma(z.pozycje))}.`,
    [
      naglowek("POTWIERDZENIE SPRZEDAŻY", para("Nr dokumentu", s.numer) + para("Data sprzedaży", s.data ? dataSlownie(s.data) : "-")),
      blok(dzial("DANE SPRZEDAWCY") + para("Imię i&nbsp;nazwisko", s.sprzedawca)),
      s.nabywca.trim() ? blok(dzial("DANE NABYWCY") + para("Imię i&nbsp;nazwisko", s.nabywca)) : "",
      blok(
        dzial("PRZEDMIOT SPRZEDAŻY") +
          tabela(
            KOLUMNY,
            z.pozycje.map((p) => [esc(nazwaProduktu(p)), String(p.ilosc), zlPelne(p.cena ?? 0), zlPelne(suma([p]))]),
          ) +
          kwotaRazem("ŁĄCZNA KWOTA DO ZAPŁATY", zlPelne(suma(z.pozycje))),
      ),
      blok(`<p style="margin:0 0 6px;${SANS}font-size:15px;color:#704736;">Sposób płatności:</p>
${platnosci}
<div style="height:10px;line-height:10px;">&nbsp;</div>
${para("Data otrzymania zapłaty", dataZaplaty(s))}`),
      zakonczenie(PODZIEKOWANIE),
      stopka(`${PODSTAWA}<br><br><strong>${POTWIERDZENIE}</strong>`),
    ].join("\n"),
  );
}
