/** Logika kreatora biżuterii (/kreator): liczba koralików, podział na kamienie, ułożenie i zapis w linku. */
import { KAMIENIE_KREATORA, KRYSZTAL, ZESTAWY } from "@/config/kreator-kamienie";

export type Typ = "naszyjnik" | "bransoletka";
export type Ulozenie = "rownomiernie" | "symetrycznie" | "losowo";
export type Metal = "zloto" | "srebro";
/** Wybrane kamienie i ich udział; klucz z wartością 0 = kamień wybrany, ale jeszcze bez udziału. */
export type Procenty = Record<string, number>;
export type Projekt = {
  typ: Typ;
  /** cm */
  dlugosc: number;
  /** średnica koralika w mm */
  rozmiar: number;
  metal: Metal;
  procenty: Procenty;
  ulozenie: Ulozenie;
  /** ziarno losowania - to samo ziarno daje ten sam układ */
  ziarno: number;
};

export const TYPY: Record<Typ, { nazwa: string; dlugosci: number[]; domyslna: number; zapiecie: number }> = {
  // zapiecie: miejsce w mm bez koralików
  naszyjnik: { nazwa: "Naszyjnik", dlugosci: [40, 45, 50], domyslna: 45, zapiecie: 20 },
  bransoletka: { nazwa: "Bransoletka", dlugosci: [16, 17, 18, 19], domyslna: 17, zapiecie: 20 },
};
/** Na razie tylko najmniejsze koraliki; po dopisaniu kolejnych rozmiarów wybór sam wróci do panelu. */
export const ROZMIARY = [6];
export const METALE: Record<Metal, string> = { zloto: "Złoty", srebro: "Srebrny" };
export const ULOZENIA: Record<Ulozenie, string> = {
  rownomiernie: "Równomiernie",
  symetrycznie: "Symetrycznie",
  losowo: "Losowo",
};

const SLUGI = KAMIENIE_KREATORA.map((k) => k.slug);
/** Wszystkie rodzaje koralików w stałej kolejności, kryształ na końcu. */
const WSZYSTKIE = [...SLUGI, KRYSZTAL.slug];

export const PROJEKT_DOMYSLNY: Projekt = {
  typ: "naszyjnik",
  dlugosc: TYPY.naszyjnik.domyslna,
  rozmiar: ROZMIARY[0],
  metal: "zloto",
  procenty: ZESTAWY[0].procenty,
  ulozenie: "rownomiernie",
  ziarno: 1,
};

// ---------- procenty ----------

export const suma = (p: Procenty) => SLUGI.reduce((a, s) => a + (p[s] ?? 0), 0);

/** Ile najwyżej może mieć ten kamień, żeby wszystkie razem nie przekroczyły 100%. */
export const limit = (p: Procenty, slug: string) => 100 - (suma(p) - (p[slug] ?? 0));

export function ustawProcent(p: Procenty, slug: string, wartosc: number): Procenty {
  const v = Math.max(0, Math.min(limit(p, slug), Math.round(Number.isFinite(wartosc) ? wartosc : 0)));
  return { ...p, [slug]: v };
}

/**
 * Dodanie kamienia z palety: dostaje 20% (albo tyle, ile zostało). Gdy wszystko jest już rozdane,
 * robię mu miejsce - dostaje równą część, a pozostałe zmniejszają się proporcjonalnie.
 */
export function dodajKamien(p: Procenty, slug: string): Procenty {
  const wolne = 100 - suma(p);
  if (wolne > 0) return { ...p, [slug]: Math.min(20, wolne) };
  const inne = Object.keys(p).filter((s) => s !== slug);
  const czesc = Math.floor(100 / (inne.filter((s) => p[s] > 0).length + 1));
  const reszta = najwiekszaReszta(
    inne.map((s) => (p[s] * (100 - czesc)) / 100),
    100 - czesc,
  );
  return { ...Object.fromEntries(inne.map((s, i) => [s, reszta[i]])), [slug]: czesc };
}

export function usunKamien(p: Procenty, slug: string): Procenty {
  return Object.fromEntries(Object.entries(p).filter(([s]) => s !== slug));
}

/** Wszystkie wybrane kamienie po równo, razem dokładnie 100%. */
export function poRowno(p: Procenty): Procenty {
  const slugi = Object.keys(p);
  const czesci = najwiekszaReszta(
    slugi.map(() => 100 / slugi.length),
    100,
  );
  return Object.fromEntries(slugi.map((s, i) => [s, czesci[i]]));
}

// ---------- liczba koralików ----------

export const liczbaKoralikow = ({ typ, dlugosc, rozmiar }: Pick<Projekt, "typ" | "dlugosc" | "rozmiar">) =>
  Math.floor((dlugosc * 10 - TYPY[typ].zapiecie) / rozmiar);

/** Metoda największej reszty: dokładnie `n` sztuk, każda liczba najwyżej o ułamek od swojego udziału. */
function najwiekszaReszta(udzialy: number[], n: number): number[] {
  const sztuki = udzialy.map((u) => Math.floor(u + 1e-9));
  const brakuje = n - sztuki.reduce((a, b) => a + b, 0);
  udzialy
    .map((u, i) => ({ i, reszta: u - sztuki[i] }))
    .filter(({ i }) => udzialy[i] > 0)
    .sort((a, b) => b.reszta - a.reszta || a.i - b.i)
    .slice(0, brakuje)
    .forEach(({ i }) => sztuki[i]++);
  return sztuki;
}

/** Udziały w sztukach (ułamkowe), w kolejności WSZYSTKIE; kryształ dostaje brakujące procenty. */
const udzialy = (p: Procenty, n: number) => [...SLUGI.map((s) => p[s] ?? 0), 100 - suma(p)].map((v) => (v * n) / 100);

// ---------- ułożenie ----------

/** Płynne przeplatanie (ważony round-robin): każdy rodzaj wraca w równych odstępach, liczby sztuk zgadzają się co do jednej. */
function przeplec(sztuki: number[]): number[] {
  const n = sztuki.reduce((a, b) => a + b, 0);
  const stan = sztuki.map(() => 0);
  return Array.from({ length: n }, () => {
    sztuki.forEach((s, i) => (stan[i] += s));
    const i = stan.indexOf(Math.max(...stan));
    stan[i] -= n;
    return i;
  });
}

/**
 * Lustrzane odbicie od środka. Pary po obu stronach muszą być takie same, więc dzielę na sztuki same pary
 * (i środkowy koralik, gdy liczba jest nieparzysta), wybierając środek, przy którym udziały są najbliższe ustawionym.
 */
function symetrycznie(u: number[], n: number): number[] {
  const pary = Math.floor(n / 2);
  const bok = (srodek: number | null) => najwiekszaReszta(u.map((v, i) => (v - (i === srodek ? 1 : 0)) / 2), pary);
  const zlozone = (polowa: number[], srodek: number[]) => {
    const odSrodka = przeplec(polowa);
    return [...[...odSrodka].reverse(), ...srodek, ...odSrodka];
  };
  if (n % 2 === 0) return zlozone(bok(null), []);

  const kandydaci = u
    .map((v, i) => ({ v, i }))
    .filter(({ v }) => v >= 1)
    .map(({ i }) => {
      const polowa = bok(i);
      return { i, polowa, blad: u.reduce((a, v, j) => a + (v - 2 * polowa[j] - (j === i ? 1 : 0)) ** 2, 0) };
    })
    .sort((a, b) => a.blad - b.blad || u[b.i] - u[a.i]);
  return zlozone(kandydaci[0].polowa, [kandydaci[0].i]);
}

/** Generator liczb losowych z ziarnem (mulberry32). */
function losowe(ziarno: number) {
  let a = ziarno >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Losowa kolejność miejsc zależy tylko od ziarna i liczby koralików, więc zmiana procentów podmienia pojedyncze koraliki. */
function losowo(sztuki: number[], ziarno: number): number[] {
  const n = sztuki.reduce((a, b) => a + b, 0);
  const los = losowe(ziarno);
  const miejsca = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(los() * (i + 1));
    [miejsca[i], miejsca[j]] = [miejsca[j], miejsca[i]];
  }
  const wynik = new Array<number>(n);
  sztuki.flatMap((s, i) => new Array<number>(s).fill(i)).forEach((rodzaj, k) => (wynik[miejsca[k]] = rodzaj));
  return wynik;
}

/** Kolejne koraliki na nici (slugi), od zapięcia do zapięcia. */
export function ulozKoraliki(projekt: Projekt): string[] {
  const n = liczbaKoralikow(projekt);
  const u = udzialy(projekt.procenty, n);
  const uklad =
    projekt.ulozenie === "symetrycznie"
      ? symetrycznie(u, n)
      : projekt.ulozenie === "losowo"
        ? losowo(najwiekszaReszta(u, n), projekt.ziarno)
        : przeplec(najwiekszaReszta(u, n));
  return uklad.map((i) => WSZYSTKIE[i]);
}

/** Podsumowanie: liczba sztuk każdego użytego kamienia, od największej. */
export function policz(koraliki: string[]): { slug: string; nazwa: string; sztuk: number }[] {
  return [...KAMIENIE_KREATORA, KRYSZTAL]
    .map(({ slug, nazwa }) => ({ slug, nazwa, sztuk: koraliki.filter((k) => k === slug).length }))
    .filter((k) => k.sztuk > 0)
    .sort((a, b) => b.sztuk - a.sztuk);
}

// ---------- link do projektu ----------

/** Np. „typ=naszyjnik&dl=45&mm=6&m=zloto&k=lawa-wulkaniczna:60,perla:15&u=losowo&z=7”. */
export function doLinku(p: Projekt): string {
  const k = Object.entries(p.procenty)
    .map(([slug, ile]) => `${slug}:${ile}`)
    .join(",");
  return `typ=${p.typ}&dl=${p.dlugosc}&mm=${p.rozmiar}&m=${p.metal}&k=${k}&u=${p.ulozenie}${p.ulozenie === "losowo" ? `&z=${p.ziarno}` : ""}`;
}

/** Odczyt z linku; nieznane i błędne wartości zamienia na domyślne. Null, gdy w linku nie ma projektu. */
export function zLinku(tekst: string): Projekt | null {
  const q = new URLSearchParams(tekst);
  if (!["typ", "dl", "mm", "k", "u"].some((klucz) => q.has(klucz))) return null;
  const typ: Typ = q.get("typ") === "bransoletka" ? "bransoletka" : "naszyjnik";
  const dlugosc = Number(q.get("dl"));
  const rozmiar = Number(q.get("mm"));
  const ulozenie = q.get("u") as Ulozenie;
  const ziarno = Number(q.get("z"));
  let procenty: Procenty = {};
  for (const wpis of (q.get("k") ?? "").split(",")) {
    const [slug, ile] = wpis.split(":");
    if (SLUGI.includes(slug)) procenty = ustawProcent(procenty, slug, Number(ile));
  }
  return {
    typ,
    dlugosc: TYPY[typ].dlugosci.includes(dlugosc) ? dlugosc : TYPY[typ].domyslna,
    rozmiar: ROZMIARY.includes(rozmiar) ? rozmiar : PROJEKT_DOMYSLNY.rozmiar,
    metal: q.get("m") === "srebro" ? "srebro" : "zloto",
    procenty,
    ulozenie: Object.hasOwn(ULOZENIA, ulozenie) ? ulozenie : PROJEKT_DOMYSLNY.ulozenie,
    ziarno: Number.isInteger(ziarno) && ziarno > 0 && ziarno < 1e6 ? ziarno : PROJEKT_DOMYSLNY.ziarno,
  };
}

// ---------- kształt na kartce ----------

export type Miejsce = { x: number; y: number; kat: number };
export type Ksztalt = { miejsca: Miejsce[]; nic: Miejsce[]; zapiecie: { lewy: Miejsce; prawy: Miejsce } | null };

const zaokr = (v: number) => Math.round(v * 100) / 100;

/**
 * Krzywa biżuterii w milimetrach (środek ramki = 0,0), o długości dokładnie takiej jak wybrana.
 * Naszyjnik: miękka łezka, węższa przy zapięciu. Bransoletka: lekki owal. Start u góry, w lewo i w dół.
 */
export function ksztalt({ typ, dlugosc, rozmiar }: Pick<Projekt, "typ" | "dlugosc" | "rozmiar">): Ksztalt {
  const PROBEK = 1440;
  const punkt = (t: number): [number, number] =>
    typ === "naszyjnik" ? [-0.84 * Math.sin(t) * (1 - 0.24 * Math.cos(t)), -Math.cos(t)] : [-Math.sin(t), -0.95 * Math.cos(t)];
  const surowe = Array.from({ length: PROBEK + 1 }, (_, i) => punkt((i / PROBEK) * 2 * Math.PI));
  const droga = [0];
  for (let i = 1; i <= PROBEK; i++)
    droga.push(droga[i - 1] + Math.hypot(surowe[i][0] - surowe[i - 1][0], surowe[i][1] - surowe[i - 1][1]));
  const L = dlugosc * 10;
  const skala = L / droga[PROBEK];

  const naDrodze = (s: number): Miejsce => {
    const cel = s / skala;
    let [a, b] = [0, PROBEK];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if (droga[m] <= cel) a = m;
      else b = m;
    }
    const f = (cel - droga[a]) / (droga[b] - droga[a]);
    const [p, q] = [surowe[a], surowe[b]];
    return {
      x: zaokr((p[0] + (q[0] - p[0]) * f) * skala),
      y: zaokr((p[1] + (q[1] - p[1]) * f) * skala),
      kat: zaokr((Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI),
    };
  };

  const n = liczbaKoralikow({ typ, dlugosc, rozmiar });
  const start = TYPY[typ].zapiecie / 2;
  const odstep = (L - 2 * start) / n;
  const linia = Array.from({ length: 181 }, (_, i) => naDrodze(start + ((L - 2 * start) * i) / 180));
  return {
    miejsca: Array.from({ length: n }, (_, i) => naDrodze(start + (i + 0.5) * odstep)),
    nic: linia,
    zapiecie: start ? { lewy: linia[0], prawy: linia[180] } : null,
  };
}
