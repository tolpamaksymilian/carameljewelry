/**
 * Teksty e-maili do klienta: domyślne tutaj, zmienione w panelu (zakładka E-maile) w tabeli `szablony`.
 * Nowy klucz pojawi się w panelu sam. Układ wiadomości: lib/wiadomosci.ts, lib/sprzedaz.ts i lib/wycena.ts.
 * {nr} = numer zamówienia albo dokumentu, {imie} = imię osoby (znika, gdy go nie ma).
 */

export type Grupa = "wycena" | "przyjecie" | "wykonanie" | "naprawa" | "sprzedaz" | "wspolne";
export const GRUPY: { id: Grupa; nazwa: string; opis: string }[] = [
  { id: "wycena", nazwa: "Wycena", opis: "Odpowiedź na prośbę o wycenę z kreatora. Cena i opis projektu dopisują się same." },
  { id: "przyjecie", nazwa: "Przyjęcie", opis: "Potwierdzenie przyjęcia zamówienia. Dane i tabelka dopisują się same." },
  { id: "wykonanie", nazwa: "Wykonanie", opis: "Wiadomość, że biżuteria jest gotowa. Dane i tabelka dopisują się same." },
  { id: "naprawa", nazwa: "Naprawa", opis: "Potwierdzenie przyjęcia do naprawy. Dane i tabelka dopisują się same." },
  { id: "sprzedaz", nazwa: "Sprzedaż", opis: "Potwierdzenie sprzedaży, w e-mailu i w pliku PDF." },
  { id: "wspolne", nazwa: "Wspólne", opis: "Te fragmenty są w każdym e-mailu, także ramka z Instagramem." },
];

type Szablon = { grupa: Grupa; etykieta: string; tresc: string };
const DOMYSLNE = {
  "wycena.temat": { grupa: "wycena", etykieta: "Tytuł e-maila", tresc: "Wycena Twojej biżuterii - Caramel" },
  "wycena.naglowek": { grupa: "wycena", etykieta: "Nagłówek w wiadomości", tresc: "WYCENA TWOJEGO PROJEKTU" },
  "wycena.tresc": {
    grupa: "wycena",
    etykieta: "Początek wiadomości",
    tresc: "Dzień dobry,\n\ndziękuję za przesłanie projektu z kreatora! Poniżej są wszystkie szczegóły.",
  },
  "przyjecie.temat": { grupa: "przyjecie", etykieta: "Tytuł e-maila", tresc: "Twoje zamówienie nr {nr} jest przyjęte - Caramel" },
  "przyjecie.naglowek": { grupa: "przyjecie", etykieta: "Nagłówek w wiadomości", tresc: "ZAMÓWIENIE PRZYJĘTE" },
  "przyjecie.tresc": {
    grupa: "przyjecie",
    etykieta: "Początek wiadomości",
    tresc: "Dzień dobry,\n\ndziękuję za zamówienie! Potwierdzam jego przyjęcie, a poniżej są wszystkie szczegóły.",
  },
  "wykonanie.temat": { grupa: "wykonanie", etykieta: "Tytuł e-maila", tresc: "Twoja biżuteria jest gotowa - zamówienie nr {nr} - Caramel" },
  "wykonanie.naglowek": { grupa: "wykonanie", etykieta: "Nagłówek w wiadomości", tresc: "TWOJA BIŻUTERIA JEST GOTOWA" },
  "wykonanie.tresc": {
    grupa: "wykonanie",
    etykieta: "Początek wiadomości",
    tresc: "Dzień dobry,\n\nTwoje zamówienie jest już gotowe! Poniżej jest jego podsumowanie.",
  },
  "naprawa.temat": { grupa: "naprawa", etykieta: "Tytuł e-maila", tresc: "Twoja biżuteria jest przyjęta do naprawy - zamówienie nr {nr} - Caramel" },
  "naprawa.naglowek": { grupa: "naprawa", etykieta: "Nagłówek w wiadomości", tresc: "BIŻUTERIA PRZYJĘTA DO NAPRAWY" },
  "naprawa.tresc": {
    grupa: "naprawa",
    etykieta: "Początek wiadomości",
    tresc: "Dzień dobry,\n\npotwierdzam przyjęcie Twojej biżuterii do naprawy. Napiszę, gdy będzie gotowa.",
  },
  "sprzedaz.temat": { grupa: "sprzedaz", etykieta: "Tytuł e-maila", tresc: "Potwierdzenie sprzedaży nr {nr} - Caramel" },
  "sprzedaz.podziekowanie": { grupa: "sprzedaz", etykieta: "Podziękowanie", tresc: "Dziękuję za zakup i zaufanie!" },
  "sprzedaz.podstawa": {
    grupa: "sprzedaz",
    etykieta: "Podstawa prawna i limit (sprawdź na początku każdego roku)",
    tresc:
      "Sprzedaż prowadzona w ramach działalności nierejestrowanej na podstawie art. 5 ustawy z dnia 6 marca 2018 r. - Prawo przedsiębiorców (Dz.U. z 2026 r. poz. 1484). Zgodnie z art. 5 ust. 1 przychód należny z działalności nie może przekroczyć w żadnym kwartale 225% minimalnego wynagrodzenia za pracę. Limit na 2026 rok wynosi 10 813,50 zł na kwartał. Warunkiem jest również niewykonywanie działalności gospodarczej w okresie ostatnich 60 miesięcy.",
  },
  "wspolne.ig_tytul": { grupa: "wspolne", etykieta: "Ramka z Instagramem - nagłówek", tresc: "Napisz do mnie na Instagramie" },
  "wspolne.ig_tekst": {
    grupa: "wspolne",
    etykieta: "Ramka z Instagramem - tekst",
    tresc: "Bardzo proszę o kontakt w wiadomości prywatnej. Tam najwygodniej ustalimy wszystkie szczegóły.",
  },
  "wspolne.ig_przycisk": { grupa: "wspolne", etykieta: "Ramka z Instagramem - przycisk", tresc: "Napisz na Instagramie" },
  "wspolne.podziekowanie": { grupa: "wspolne", etykieta: "Podziękowanie (poza potwierdzeniem sprzedaży)", tresc: "Dziękuję za zaufanie!" },
  "wspolne.podpis": { grupa: "wspolne", etykieta: "Podpis", tresc: "Caramel - biżuteria tworzona ręcznie." },
  "wspolne.pytania": { grupa: "wspolne", etykieta: "Na dole wiadomości", tresc: "Nie masz Instagrama? Po prostu odpisz na tę wiadomość." },
} satisfies Record<string, Szablon>;

export type KluczSzablonu = keyof typeof DOMYSLNE;
export const SZABLONY: Record<KluczSzablonu, Szablon> = DOMYSLNE;
export const KLUCZE_SZABLONOW = Object.keys(DOMYSLNE) as KluczSzablonu[];
export type Szablony = Record<KluczSzablonu, string>;

/** Teksty domyślne z nałożonymi zmianami z panelu; puste pole = tekst domyślny. */
export const zlozSzablony = (zmienione: { klucz: string; tresc: string }[] = []): Szablony =>
  Object.fromEntries(
    KLUCZE_SZABLONOW.map((k) => [k, zmienione.find((z) => z.klucz === k)?.tresc.trim() || SZABLONY[k].tresc]),
  ) as Szablony;

export const wypelnij = (tekst: string, dane: { nr?: string | number; imie?: string }) => {
  const imie = dane.imie?.trim().split(/\s+/)[0];
  return tekst.replace(/\{nr\}/g, String(dane.nr ?? "")).replace(/\s*\{imi[eę]\}/g, (m) => (imie ? m.replace(/\{.*\}/, () => imie) : ""));
};
