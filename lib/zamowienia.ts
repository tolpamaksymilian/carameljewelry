/**
 * Notes zamówień (panel → Zamówienia): typy, nazwy, kwoty, zestawienia i treść powiadomień.
 * Tabele i zasady dostępu: supabase/migrations/20261214170113_notes_zamowien.sql
 * i 20261214200000_naprawy_koszty_wyceny.sql.
 */

export type Rodzaj = "komplet" | "naszyjnik" | "bransoletka" | "inne";
/** Kolory serii na wykresie sprawdzone pod kątem rozróżniania barw; „inne” celowo neutralne. */
export const RODZAJE: { id: Rodzaj; nazwa: string; wiele: string; kolor: string }[] = [
  { id: "komplet", nazwa: "Komplet", wiele: "Komplety", kolor: "#b56a2c" },
  { id: "naszyjnik", nazwa: "Naszyjnik", wiele: "Naszyjniki", kolor: "#7a4b8c" },
  { id: "bransoletka", nazwa: "Bransoletka", wiele: "Bransoletki", kolor: "#00908a" },
  { id: "inne", nazwa: "Inne", wiele: "Inne", kolor: "#8d8378" },
];

export type Status = "nowe" | "przyjete" | "w_trakcie" | "wykonane" | "wydane" | "do_naprawy" | "anulowane";
export const STATUSY: { id: Status; nazwa: string }[] = [
  { id: "nowe", nazwa: "Nowe" },
  { id: "przyjete", nazwa: "Przyjęte" },
  { id: "w_trakcie", nazwa: "W trakcie" },
  { id: "wykonane", nazwa: "Wykonane" },
  { id: "wydane", nazwa: "Wydane" },
  { id: "do_naprawy", nazwa: "Do naprawy" },
  { id: "anulowane", nazwa: "Anulowane" },
];
export const nazwaStatusu = (s: string) => STATUSY.find((x) => x.id === s)?.nazwa ?? s;
/** Zamówienia, przy których jest jeszcze praca. */
export const W_TOKU: Status[] = ["nowe", "przyjete", "w_trakcie", "do_naprawy"];
/** Gotowe prace. W zestawieniu liczą się też te, które wróciły do naprawy - w miesiącu, w którym powstały. */
export const GOTOWE: Status[] = ["wykonane", "wydane"];

export type Pozycja = {
  id: number;
  lp: number;
  rodzaj: Rodzaj;
  nazwa: string;
  kamienie: string[];
  dlugosc: string;
  ilosc: number;
  cena: number | null;
  uwagi: string;
};

/** Wpis w historii: baza dodaje go sama przy każdej zmianie statusu, dopisać można tylko notatkę. */
export type WpisHistorii = { id: number; status: string; kiedy: string; notatka: string };
/** Wiadomość, która naprawdę wyszła z panelu. */
export type Wyslana = { id: number; kiedy: string; kanal: "email" | "sms"; rodzaj: Powiadomienie | "wycena" | "wiadomosc"; adres: string; zapytanie_id?: number | null; temat?: string; tresc?: string };

export type Zamowienie = {
  id: number;
  nazwa: string;
  status: Status;
  data_przyjecia: string;
  termin: string | null;
  data_wykonania: string | null;
  klient: string;
  klient_email: string;
  klient_telefon: string;
  klient_adres: string;
  zaplacono: number;
  uwagi: string;
  link_projektu: string;
  zmieniono: string;
  zamowienia_pozycje: Pozycja[];
  zamowienia_historia: WpisHistorii[];
  zamowienia_wyslane: Wyslana[];
};

/** Prośba o wycenę wysłana z kreatora. */
export type Zapytanie = {
  id: number;
  kiedy: string;
  imie: string;
  email: string;
  telefon: string;
  wiadomosc: string;
  /** zapis projektu z adresu kreatora: „?typ=…” */
  projekt: string;
  opis: string;
  zalatwione: boolean;
  zamowienie_id: number | null;
};

/** Zwykły link albo „” - dopisuje brakujące https:// i odrzuca wszystko, co nie jest adresem strony. */
export function adresStrony(tekst: string): string | null {
  const t = tekst.trim();
  if (!t) return "";
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(t) && !/^[\w.-]+:\d/.test(t) ? t : `https://${t}`);
    return /^https?:$/.test(u.protocol) && /^localhost$|\./.test(u.hostname) ? u.href : null;
  } catch {
    return null;
  }
}

// ---------- klienci ----------

export type DaneKlienta = Pick<Zamowienie, "klient" | "klient_email" | "klient_telefon" | "klient_adres">;
export type Klient = { klient: string; klient_email: string; klient_telefon: string; klient_adres: string; zamowien: number };

const cyfry = (t: string) => t.replace(/\D/g, "").slice(-9);
const czyste = (t: string) => t.trim().toLowerCase().replace(/\s+/g, " ");

/**
 * Klienci z dotychczasowych zamówień i próśb o wycenę, od najnowszych. Ta sama osoba to ten sam telefon albo e-mail,
 * a bez nich - to samo imię i nazwisko. Puste pola uzupełniają się ze starszych zamówień.
 */
export function klienci(zamowienia: DaneKlienta[], zapytania: Zapytanie[]): Klient[] {
  const lista: Klient[] = [];
  const dane = [
    ...zamowienia.map((z) => ({ ...z, zamowien: 1 })),
    ...zapytania.map((q) => ({ klient: q.imie, klient_email: q.email, klient_telefon: q.telefon, klient_adres: "", zamowien: 0 })),
  ];
  for (const d of dane) {
    if (!d.klient.trim() && !d.klient_email && !d.klient_telefon) continue;
    const jest = lista.find(
      (k) =>
        (cyfry(d.klient_telefon).length >= 7 && cyfry(k.klient_telefon) === cyfry(d.klient_telefon)) ||
        (d.klient_email && czyste(k.klient_email) === czyste(d.klient_email)) ||
        (czyste(k.klient) !== "" && czyste(k.klient) === czyste(d.klient) && (!k.klient_telefon || !d.klient_telefon) && (!k.klient_email || !d.klient_email)),
    );
    if (!jest) {
      lista.push({ klient: d.klient, klient_email: d.klient_email, klient_telefon: d.klient_telefon, klient_adres: d.klient_adres, zamowien: d.zamowien });
      continue;
    }
    jest.zamowien += d.zamowien;
    for (const k of ["klient", "klient_email", "klient_telefon", "klient_adres"] as const) jest[k] ||= d[k];
  }
  return lista;
}

// ---------- daty i kwoty ----------

/** Dzisiejsza data w czasie lokalnym, „2026-12-14”. */
export const dzis = () => new Date().toLocaleDateString("sv-SE");
export const dataSlownie = (d: string) =>
  new Date(`${d}T12:00:00`).toLocaleDateString("pl-PL", { day: "numeric", month: "long", year: "numeric" });
export const dataKrotko = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.${d.slice(0, 4)}`;

/** „2026-12-14T20:36:00Z” → „14.12.2026, 21:36”. */
export const kiedySlownie = (t: string) =>
  new Date(t).toLocaleString("pl-PL", { day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" });

export const zl = (n: number) =>
  `${n.toLocaleString("pl-PL", { minimumFractionDigits: Number.isInteger(n) ? 0 : 2, maximumFractionDigits: 2 })}\u00a0zł`;

/** „1 250,50 zł” → 1250.5, puste → null, niepoprawne → NaN. */
export function kwota(tekst: string): number | null {
  const t = tekst.replace(/zł|\s/gi, "").replace(",", ".");
  if (!t) return null;
  return /^\d{1,7}(\.\d{1,2})?$/.test(t) ? Number(t) : NaN;
}

/** Suma pozycji liczona w groszach, żeby nie zbierały się błędy zaokrągleń. */
export const suma = (pozycje: { ilosc: number; cena: number | null }[]) =>
  pozycje.reduce((a, p) => a + Math.round((p.cena ?? 0) * 100) * p.ilosc, 0) / 100;

/** „Komplet, 2 × Bransoletka”. */
export const skrotPozycji = (pozycje: Pick<Pozycja, "rodzaj" | "ilosc">[]) =>
  RODZAJE.map((r) => ({ r, n: pozycje.filter((p) => p.rodzaj === r.id).reduce((a, p) => a + p.ilosc, 0) }))
    .filter((x) => x.n > 0)
    .map(({ r, n }) => (n === 1 ? r.nazwa : `${n} × ${r.nazwa}`))
    .join(", ");

// ---------- zestawienie ----------

export type Liczby = Record<Rodzaj, number> & { zamowien: number; wartosc: number };
/** Wiersz z bazy: jeden miesiąc („2026-12”), w którym coś zostało wykonane. */
export type MiesiacZBazy = Liczby & { miesiac: string };
export type Okres = Liczby & { klucz: string; nazwa: string; krotko: string };
export type Podzial = "miesiace" | "kwartaly" | "lata";

const PUSTE: Liczby = { komplet: 0, naszyjnik: 0, bransoletka: 0, inne: 0, zamowien: 0, wartosc: 0 };
const MIESIACE = ["styczeń", "luty", "marzec", "kwiecień", "maj", "czerwiec", "lipiec", "sierpień", "wrzesień", "październik", "listopad", "grudzień"];
const SKROTY = ["sty", "lut", "mar", "kwi", "maj", "cze", "lip", "sie", "wrz", "paź", "lis", "gru"];
const RZYMSKIE = ["I", "II", "III", "IV"];

export const sztuk = (l: Liczby) => l.komplet + l.naszyjnik + l.bransoletka + l.inne;

export function zsumuj(wiersze: Liczby[]): Liczby {
  const s = { ...PUSTE };
  for (const w of wiersze) for (const k of Object.keys(PUSTE) as (keyof Liczby)[]) s[k] += Number(w[k]);
  s.wartosc = Math.round(s.wartosc * 100) / 100;
  return s;
}

const kwartal = (miesiac: string) => Math.ceil(Number(miesiac.slice(5, 7)) / 3);
const zRoku = (dane: MiesiacZBazy[], rok: number) => dane.filter((d) => d.miesiac.startsWith(`${rok}-`));
export const sumaRoku = (dane: MiesiacZBazy[], rok: number) => zsumuj(zRoku(dane, rok));

/** Wszystkie lata od pierwszego wykonanego zamówienia do bieżącego, bez dziur. */
export function lataZDanych(dane: MiesiacZBazy[], biezacy: number): number[] {
  const lata = dane.map((d) => Number(d.miesiac.slice(0, 4)));
  const od = Math.min(biezacy, ...lata);
  const ile = Math.max(biezacy, ...lata) - od + 1;
  return Array.from({ length: ile }, (_, i) => od + i);
}

/** Okresy wykresu i tabeli: 12 miesięcy albo 4 kwartały wybranego roku, albo kolejne lata. */
export function okresy(dane: MiesiacZBazy[], podzial: Podzial, rok: number, biezacyRok: number): Okres[] {
  if (podzial === "lata")
    return lataZDanych(dane, biezacyRok).map((r) => ({ klucz: String(r), nazwa: `${r} rok`, krotko: String(r), ...sumaRoku(dane, r) }));
  const wRoku = zRoku(dane, rok);
  if (podzial === "kwartaly")
    return RZYMSKIE.map((k, i) => ({
      klucz: `${rok}-${k}`,
      nazwa: `${k} kwartał ${rok}`,
      krotko: `${k} kw.`,
      ...zsumuj(wRoku.filter((d) => kwartal(d.miesiac) === i + 1)),
    }));
  return MIESIACE.map((m, i) => {
    const klucz = `${rok}-${String(i + 1).padStart(2, "0")}`;
    return { klucz, nazwa: `${m} ${rok}`, krotko: SKROTY[i], ...zsumuj(wRoku.filter((d) => d.miesiac === klucz)) };
  });
}

// ---------- koszty ----------

/** Wydatek na koraliki i inne zakupy - osobno od zamówień. */
export type Koszt = { id: number; data: string; opis: string; kwota: number };
/** Koszty w tych samych miesiącach, kwartałach i latach co zamówienia: „zamowien” to liczba wpisów, „wartosc” - kwota. */
export const kosztyJakoMiesiace = (dane: { miesiac: string; wpisow: number; kwota: number }[]): MiesiacZBazy[] =>
  dane.map((d) => ({ ...PUSTE, miesiac: d.miesiac, zamowien: d.wpisow, wartosc: d.kwota }));

// ---------- powiadomienia dla klienta ----------

/** Treść i wygląd e-maili: lib/wiadomosci.ts i lib/sprzedaz.ts. */
export type Powiadomienie = "przyjecie" | "wykonanie" | "naprawa" | "sprzedaz";
export const POWIADOMIENIA: { id: Powiadomienie; nazwa: string; dokument: string }[] = [
  { id: "przyjecie", nazwa: "Przyjęcie zamówienia", dokument: "Potwierdzenie przyjęcia zamówienia" },
  { id: "wykonanie", nazwa: "Wykonanie", dokument: "Potwierdzenie wykonania zamówienia" },
  { id: "sprzedaz", nazwa: "Potwierdzenie sprzedaży", dokument: "Potwierdzenie sprzedaży" },
  { id: "naprawa", nazwa: "Przyjęcie do naprawy", dokument: "Potwierdzenie przyjęcia do naprawy" },
];

/** To, co z zamówienia trafia do klienta. Uwag i opisu nie ma tu celowo - to notatki do użytku własnego. */
export type DlaKlienta = {
  id: number;
  nazwa: string;
  klient: string;
  data_przyjecia: string;
  termin: string | null;
  data_wykonania: string | null;
  zaplacono: number;
  pozycje: Pick<Pozycja, "rodzaj" | "nazwa" | "kamienie" | "dlugosc" | "ilosc" | "cena">[];
};

/** Kwota na dokumencie, zawsze z groszami: „200,00 zł”. */
export const zlPelne = (n: number) => `${n.toLocaleString("pl-PL", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} zł`;

export const nazwaProduktu = (p: DlaKlienta["pozycje"][number]) => {
  const rodzaj = RODZAJE.find((r) => r.id === p.rodzaj)!.nazwa;
  if (!p.nazwa) return rodzaj;
  return p.rodzaj === "inne" ? p.nazwa : `${rodzaj} - ${p.nazwa}`;
};

/** Wartość tylko wtedy, gdy każda pozycja ma cenę - inaczej suma wprowadzałaby w błąd. */
export const wartoscZamowienia = (z: DlaKlienta) => (z.pozycje.length > 0 && z.pozycje.every((p) => p.cena !== null) ? suma(z.pozycje) : null);

/** SMS bez polskich znaków: z nimi jedna wiadomość mieści 70 znaków zamiast 160. */
export function trescSmsa(rodzaj: Exclude<Powiadomienie, "sprzedaz">, z: DlaKlienta): string {
  const wartosc = wartoscZamowienia(z);
  const zostalo = wartosc === null ? 0 : Math.round((wartosc - z.zaplacono) * 100) / 100;
  const tekst =
    rodzaj === "przyjecie"
      ? `zamówienie nr ${z.id} przyjęte.${z.termin ? ` Planowany termin: ${dataKrotko(z.termin)}.` : ""}`
      : rodzaj === "wykonanie"
        ? `zamówienie nr ${z.id} jest gotowe.${zostalo > 0 ? ` Do zapłaty: ${zl(zostalo)}.` : ""}`
        : `biżuteria z zamówienia nr ${z.id} przyjęta do naprawy. Napiszę, gdy będzie gotowa.`;
  return bezOgonkow(`Caramel Jewelry: ${tekst}`);
}
/** Otwiera Wiadomości w telefonie z wpisanym numerem i treścią; „?&body” rozumieją i iPhone, i Android. */
export function linkSmsa(numer: string, tresc: string): string {
  const n = numer.replace(/[^\d+]/g, "").replace(/^00/, "+");
  return `sms:${/^\d{9}$/.test(n) ? `+48${n}` : n.replace(/^48(?=\d{9}$)/, "+48")}?&body=${encodeURIComponent(tresc)}`;
}
export const bezOgonkow = (t: string) =>
  t
    .replace(/[łŁ]/g, (z) => (z === "ł" ? "l" : "L"))
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\u00a0/g, " ");
/** Na ile wiadomości operator podzieli SMS-a. */
export const ileSmsow = (t: string) => {
  const [jeden, kolejny] = /[^\x00-\x7f]/.test(t) ? [70, 67] : [160, 153];
  return t.length <= jeden ? 1 : Math.ceil(t.length / kolejny);
};
