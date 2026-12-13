/** Logika kreatora biżuterii (/kreator): wybór sztuk, ułożenie na nici, miejsca zawieszek i zapis w linku. */
import {
  KAMIENIE_KREATORA,
  KAMIEN_MM,
  KAMYCZEK_MM,
  KAMYCZKI,
  LIMITY,
  MAX_KOLOROW,
  PERLA,
  ZAWIESZKI,
  ZESTAWY,
} from "@/config/kreator-kamienie";

export type Typ = "naszyjnik" | "bransoletka";
export type Ulozenie = "srodek" | "rownomiernie" | "losowo";
export type Gdzie = "srodek" | "boki" | "roznie";
/** czym jest wypełniona nić poza wybranymi kamieniami */
export type Wypelnienie = "kamyczki" | "perly";
export type Metal = "zloto" | "srebro";
/** slug → liczba sztuk (zawsze co najmniej 1); kolejność = kolejność wybierania */
export type Sztuki = Record<string, number>;
export type Projekt = {
  typ: Typ;
  /** cm */
  dlugosc: number;
  metal: Metal;
  kamienie: Sztuki;
  ulozenie: Ulozenie;
  /** przy „perly” pereł nie ma w `kamienie` - są wszędzie tam, gdzie nie ma innego kamienia */
  wypelnienie: Wypelnienie;
  /** kolory drobnych kamyczków, co najmniej jeden */
  kamyczki: string[];
  zawieszki: Sztuki;
  gdzie: Gdzie;
  /** ziarno losowania - to samo ziarno daje ten sam układ */
  ziarno: number;
};

/** Nazwany przedział długości: od `od` cm do następnego; `typowa` ustawia się po wybraniu. */
export type Rodzaj = { nazwa: string; zakres: string; od: number; typowa: number; opis: string };

export const TYPY: Record<Typ, { nazwa: string; min: number; max: number; domyslna: number; rodzaje: Rodzaj[] }> = {
  naszyjnik: {
    nazwa: "Naszyjnik",
    min: 30,
    max: 60,
    domyslna: 45,
    rodzaje: [
      {
        nazwa: "Collar",
        zakres: "30-35 cm",
        od: 30,
        typowa: 33,
        opis: "Obroża, ściśle przy szyi, w połowie jej wysokości. Najpierw zmierz obwód szyi.",
      },
      { nazwa: "Choker", zakres: "35-40 cm", od: 35, typowa: 38, opis: "U podstawy szyi, tuż nad obojczykami." },
      {
        nazwa: "Princess",
        zakres: "42-48 cm",
        od: 42,
        typowa: 45,
        opis: "Na obojczykach albo tuż pod nimi. Klasyczna długość, dobra do drobnych zawieszek.",
      },
      { nazwa: "Matinee", zakres: "50-60 cm", od: 50, typowa: 55, opis: "Na dekolcie, między obojczykami a biustem." },
    ],
  },
  bransoletka: {
    nazwa: "Bransoletka",
    min: 15,
    max: 25,
    domyslna: 17,
    rodzaje: [
      { nazwa: "XS", zakres: "15-16 cm", od: 15, typowa: 15, opis: "Na nadgarstek 13,5-14,5 cm: bardzo drobny, także dziecięcy." },
      { nazwa: "S", zakres: "17-18 cm", od: 17, typowa: 17, opis: "Na nadgarstek 15-16 cm: szczupły damski." },
      { nazwa: "M", zakres: "19-20 cm", od: 19, typowa: 19, opis: "Na nadgarstek 17-18 cm: standardowy damski albo szczupły męski." },
      { nazwa: "L", zakres: "21-22 cm", od: 21, typowa: 21, opis: "Na nadgarstek 19-20 cm: męski albo szerszy damski." },
      { nazwa: "XL", zakres: "od 23 cm", od: 23, typowa: 23, opis: "Na nadgarstek od 21 cm: mocno zbudowana ręka." },
    ],
  },
};
export const rodzajDlugosci = (typ: Typ, dlugosc: number): Rodzaj =>
  TYPY[typ].rodzaje.findLast((r) => r.od <= dlugosc) ?? TYPY[typ].rodzaje[0];

/** Miejsce na zapięcie w mm (bez koralików). */
const ZAPIECIE = 20;
export const METALE: Record<Metal, string> = { zloto: "Złoty", srebro: "Srebrny" };
export const ULOZENIA: Record<Ulozenie, string> = { srodek: "Na środku", rownomiernie: "Równomiernie", losowo: "Losowo" };
export const MIEJSCA: Record<Gdzie, string> = { srodek: "Na środku", boki: "Po bokach", roznie: "Różnie" };

export const WYPELNIENIA: Record<Wypelnienie, string> = { kamyczki: "Drobne kamyczki", perly: "Duże perły naturalne" };

const KAMIENIE_SLUGI = KAMIENIE_KREATORA.map((k) => k.slug);
const KAMYCZKI_SLUGI = KAMYCZKI.map((k) => k.slug);
const ZAWIESZKI_SLUGI = ZAWIESZKI.map((z) => z.slug);

export const PROJEKT_DOMYSLNY: Projekt = {
  typ: "naszyjnik",
  dlugosc: TYPY.naszyjnik.domyslna,
  metal: "zloto",
  kamienie: ZESTAWY[0].kamienie,
  ulozenie: "srodek",
  wypelnienie: "kamyczki",
  kamyczki: ZESTAWY[0].kamyczki,
  zawieszki: ZESTAWY[0].zawieszki,
  gdzie: "srodek",
  ziarno: 1,
};

// ---------- sztuki ----------

export const suma = (s: Sztuki) => Object.values(s).reduce((a, b) => a + b, 0);

/** Zmiana liczby sztuk w granicach limitu; zero usuwa pozycję. */
export function ustawSztuki(s: Sztuki, slug: string, ile: number, max: number): Sztuki {
  const wolne = max - suma(s) + (s[slug] ?? 0);
  const n = Math.max(0, Math.min(wolne, Math.round(ile)));
  return n ? { ...s, [slug]: n } : usun(s, slug);
}

export function usun(s: Sztuki, slug: string): Sztuki {
  return Object.fromEntries(Object.entries(s).filter(([k]) => k !== slug));
}

/**
 * Dodanie z palety: `ile` sztuk albo tyle, ile zostało. Gdy limit jest pełny, robię miejsce na równą część,
 * zabierając po jednej sztuce temu, czego jest najwięcej (nic nie znika całkiem).
 */
export function dodaj(s: Sztuki, slug: string, ile: number, max: number): Sztuki {
  const wolne = max - suma(s);
  if (wolne > 0) return { ...s, [slug]: (s[slug] ?? 0) + Math.min(ile, wolne) };
  const nowe = { ...s };
  const czesc = Math.min(ile, Math.max(1, Math.floor(max / (Object.keys(s).length + 1))));
  let zabrane = 0;
  while (zabrane < czesc) {
    const najwiecej = Object.keys(nowe).reduce((a, b) => (nowe[b] > nowe[a] ? b : a));
    if (nowe[najwiecej] < 2) break;
    nowe[najwiecej]--;
    zabrane++;
  }
  return zabrane ? { ...nowe, [slug]: zabrane } : s;
}

/** Tyle samo każdego kamienia, razem dokładnie `n` sztuk. */
export function poRowno(s: Sztuki, n: number): Sztuki {
  const slugi = Object.keys(s);
  return Object.fromEntries(slugi.map((slug, i) => [slug, Math.floor(n / slugi.length) + (i < n % slugi.length ? 1 : 0)]));
}

/** Te same proporcje przy innym limicie (naszyjnik ↔ bransoletka): metoda największej reszty. */
export function przelicz(s: Sztuki, zMax: number, naMax: number): Sztuki {
  const n = Math.min(naMax, Math.round((suma(s) * naMax) / zMax));
  const razem = suma(s);
  if (!razem || !n) return {};
  const czesci = Object.entries(s).map(([slug, v], i) => ({ slug, i, dokladnie: (v * n) / razem }));
  const wynik = czesci.map((c) => Math.floor(c.dokladnie + 1e-9));
  const brakuje = n - wynik.reduce((a, b) => a + b, 0);
  [...czesci]
    .sort((a, b) => b.dokladnie - Math.floor(b.dokladnie + 1e-9) - (a.dokladnie - Math.floor(a.dokladnie + 1e-9)) || a.i - b.i)
    .slice(0, brakuje)
    .forEach(({ i }) => wynik[i]++);
  return Object.fromEntries(czesci.map(({ slug }, i) => [slug, wynik[i]] as const).filter(([, v]) => v > 0));
}

/** Pierwsze sztuki, które mieszczą się w limicie. */
function przytnij(s: Sztuki, max: number): Sztuki {
  let wolne = max;
  return Object.fromEntries(
    Object.entries(s)
      .map(([slug, v]) => {
        const n = Math.min(v, wolne);
        wolne -= n;
        return [slug, n] as const;
      })
      .filter(([, n]) => n > 0),
  );
}

export function zmienTyp(p: Projekt, typ: Typ): Projekt {
  if (p.typ === typ) return p;
  return {
    ...p,
    typ,
    dlugosc: TYPY[typ].domyslna,
    kamienie: przelicz(p.kamienie, LIMITY[p.typ].kamienie, LIMITY[typ].kamienie),
    zawieszki: przytnij(p.zawieszki, LIMITY[typ].zawieszki),
  };
}

export function zZestawu(p: Projekt, z: (typeof ZESTAWY)[number]): Projekt {
  return {
    ...p,
    kamienie: przelicz(z.kamienie, LIMITY.naszyjnik.kamienie, LIMITY[p.typ].kamienie),
    wypelnienie: z.perly ? "perly" : "kamyczki",
    kamyczki: z.kamyczki,
    zawieszki: przytnij(z.zawieszki, LIMITY[p.typ].zawieszki),
  };
}

/** Zmiana wypełnienia. Perły wybrane na sztuki wtapiają się w całość, a po powrocie do kamyczków nić nie zostaje bez kamieni. */
export function zmienWypelnienie(p: Projekt, wypelnienie: Wypelnienie): Projekt {
  if (p.wypelnienie === wypelnienie) return p;
  const reszta = usun(p.kamienie, PERLA);
  const kamienie = wypelnienie === "perly" || suma(reszta) ? reszta : { [PERLA]: LIMITY[p.typ].kamienie };
  return { ...p, wypelnienie, kamienie };
}

// ---------- ułożenie na nici ----------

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

/** Płynne przeplatanie (ważony round-robin): każdy rodzaj wraca w równych odstępach, liczby sztuk zgadzają się co do jednej. */
function przeplec(sztuki: Sztuki): string[] {
  const rodzaje = Object.entries(sztuki).filter(([, n]) => n > 0);
  const n = rodzaje.reduce((a, [, v]) => a + v, 0);
  const stan = rodzaje.map(() => 0);
  return Array.from({ length: n }, () => {
    rodzaje.forEach(([, v], i) => (stan[i] += v));
    const i = stan.indexOf(Math.max(...stan));
    stan[i] -= n;
    return rodzaje[i][0];
  });
}

/** Lustrzane odbicie od środka; sztuki bez pary trafiają na sam środek. */
function lustrzanie(sztuki: Sztuki): string[] {
  const pary = Object.fromEntries(Object.entries(sztuki).map(([s, n]) => [s, Math.floor(n / 2)]));
  const bezPary = Object.keys(sztuki).filter((s) => sztuki[s] % 2);
  const odSrodka = przeplec(pary);
  return [...[...odSrodka].reverse(), ...bezPary, ...odSrodka];
}

export type Koralik = { slug: string; drobny: boolean };

/** Ile kamyczków albo pereł mieści się na nici obok wybranych kamieni. */
function ileWypelnienia({ dlugosc, kamienie, wypelnienie, zawieszki, gdzie }: Projekt): number {
  const k = suma(kamienie);
  const wolne = dlugosc * 10 - ZAPIECIE - k * KAMIEN_MM;
  const n = Math.floor(wolne / (wypelnienie === "kamyczki" ? KAMYCZEK_MM.naNici : KAMIEN_MM));
  // zawieszka wisi między koralikami, więc przy parzystej liczbie trafia dokładnie w środek
  return (k + n) % 2 && gdzie === "srodek" && suma(zawieszki) % 2 ? n - 1 : n;
}

/** Kolejne koraliki od zapięcia do zapięcia: kamienie naturalne, a między nimi drobne kamyczki. */
export function ulozKoraliki(projekt: Projekt): Koralik[] {
  const { kamienie, ulozenie, wypelnienie, kamyczki, ziarno } = projekt;
  const k = suma(kamienie);
  const m = ileWypelnienia(projekt);
  const los = losowe(ziarno);

  // ile kamyczków jest przed każdym kamieniem, licząc od początku nici
  let przed: number[];
  let kolejnosc: string[];
  if (ulozenie === "losowo") {
    kolejnosc = przeplec(kamienie);
    const klucze = kolejnosc.map(() => [los(), los()]);
    przed = klucze.map(([u]) => Math.floor((0.04 + 0.92 * u) * m)).sort((a, b) => a - b);
    kolejnosc = kolejnosc
      .map((slug, i) => ({ slug, klucz: klucze[i][1] }))
      .sort((a, b) => a.klucz - b.klucz)
      .map(({ slug }) => slug);
  } else {
    kolejnosc = lustrzanie(kamienie);
    przed = kolejnosc.map((_, j) =>
      ulozenie === "srodek" ? Math.floor((m - k + 1) / 2) + j : Math.round(((j + 1) * m) / (k + 1) + (j < k / 2 ? -1e-6 : 1e-6)),
    );
  }

  const wynik: Koralik[] = [];
  let polozone = 0;
  const dosyp = (ile: number) => {
    for (; polozone < ile; polozone++) {
      if (wypelnienie === "perly") {
        wynik.push({ slug: PERLA, drobny: false });
        continue;
      }
      // wzór z kolorów biegnie w obie strony od środka, a przy losowym układzie jest wymieszany
      const i = ulozenie === "losowo" ? Math.floor(los() * kamyczki.length) : Math.floor(Math.abs(polozone - (m - 1) / 2)) % kamyczki.length;
      wynik.push({ slug: kamyczki[i], drobny: true });
    }
  };
  kolejnosc.forEach((slug, j) => {
    dosyp(przed[j]);
    wynik.push({ slug, drobny: false });
  });
  dosyp(m);
  return wynik;
}

export type Pozycja = { slug: string; nazwa: string; sztuk: number };

/** Podsumowanie: kamienie od największej liczby, drobne kamyczki razem i zawieszki. */
export function policz(p: Projekt, koraliki: Koralik[]): { kamienie: Pozycja[]; kamyczki: number; zawieszki: Pozycja[] } {
  return {
    kamienie: KAMIENIE_KREATORA.map(({ slug, nazwa }) => ({
      slug,
      nazwa,
      sztuk: koraliki.filter((k) => !k.drobny && k.slug === slug).length,
    }))
      .filter((k) => k.sztuk > 0)
      .sort((a, b) => b.sztuk - a.sztuk),
    kamyczki: koraliki.filter((k) => k.drobny).length,
    zawieszki: ZAWIESZKI.filter((z) => p.zawieszki[z.slug]).map(({ slug, nazwa }) => ({ slug, nazwa, sztuk: p.zawieszki[slug] })),
  };
}

// ---------- link do projektu ----------

const doListy = (s: Sztuki) =>
  Object.entries(s)
    .map(([slug, n]) => `${slug}:${n}`)
    .join(",");

function zListy(tekst: string | null, znane: string[], max: number): Sztuki {
  let s: Sztuki = {};
  for (const wpis of (tekst ?? "").split(",")) {
    const [slug, ile] = wpis.split(":");
    const n = Number(ile);
    if (znane.includes(slug) && Number.isFinite(n) && n >= 1) s = ustawSztuki(s, slug, n, max);
  }
  return s;
}

/** Np. „typ=naszyjnik&dl=45&m=zloto&s=granat:9,perla:8&u=srodek&d=zlote,perlowe&w=truskawka:1&g=boki&z=7”. */
export function doLinku(p: Projekt): string {
  return (
    `typ=${p.typ}&dl=${p.dlugosc}&m=${p.metal}&s=${doListy(p.kamienie)}&u=${p.ulozenie}` +
    `${p.wypelnienie === "perly" ? "&f=perly" : ""}&d=${p.kamyczki.join(",")}&w=${doListy(p.zawieszki)}&g=${p.gdzie}&z=${p.ziarno}`
  );
}

/** Odczyt z linku; nieznane i błędne wartości zamienia na domyślne. Null, gdy w linku nie ma projektu. */
export function zLinku(tekst: string): Projekt | null {
  const q = new URLSearchParams(tekst);
  if (!["typ", "dl", "s", "w", "d"].some((klucz) => q.has(klucz))) return null;
  const typ: Typ = q.get("typ") === "bransoletka" ? "bransoletka" : "naszyjnik";
  const limit = LIMITY[typ];
  const dlugosc = Number(q.get("dl"));
  const ulozenie = q.get("u") as Ulozenie;
  const gdzie = q.get("g") as Gdzie;
  const ziarno = Number(q.get("z"));
  const kamyczki = [...new Set((q.get("d") ?? "").split(","))].filter((s) => KAMYCZKI_SLUGI.includes(s)).slice(0, MAX_KOLOROW);
  // pierwsza wersja kreatora zapisywała udziały w procentach („k=granat:40”)
  const kamienie = q.has("s")
    ? zListy(q.get("s"), KAMIENIE_SLUGI, limit.kamienie)
    : przelicz(zListy(q.get("k"), KAMIENIE_SLUGI, 100), 100, limit.kamienie);
  const perly = q.get("f") === "perly";
  return {
    typ,
    dlugosc: Number.isInteger(dlugosc) && dlugosc >= TYPY[typ].min && dlugosc <= TYPY[typ].max ? dlugosc : TYPY[typ].domyslna,
    metal: q.get("m") === "srebro" ? "srebro" : "zloto",
    kamienie: perly ? usun(kamienie, PERLA) : kamienie,
    ulozenie: Object.hasOwn(ULOZENIA, ulozenie) ? ulozenie : PROJEKT_DOMYSLNY.ulozenie,
    wypelnienie: perly ? "perly" : "kamyczki",
    kamyczki: kamyczki.length ? kamyczki : PROJEKT_DOMYSLNY.kamyczki,
    zawieszki: zListy(q.get("w"), ZAWIESZKI_SLUGI, limit.zawieszki),
    gdzie: Object.hasOwn(MIEJSCA, gdzie) ? gdzie : PROJEKT_DOMYSLNY.gdzie,
    ziarno: Number.isInteger(ziarno) && ziarno > 0 && ziarno < 1e6 ? ziarno : PROJEKT_DOMYSLNY.ziarno,
  };
}

// ---------- kształt na kartce ----------

export type Miejsce = { x: number; y: number; kat: number };
/** Zawieszka: punkt na nici (kat jak w Miejsce) i kierunek (wektor jednostkowy), w którym zwisa. */
export type MiejsceZawieszki = Miejsce & { slug: string; dx: number; dy: number };
export type Ksztalt = {
  miejsca: Miejsce[];
  nic: Miejsce[];
  zapiecie: { lewy: Miejsce; prawy: Miejsce };
  zawieszki: MiejsceZawieszki[];
};

/**
 * Krzywa biżuterii w milimetrach (środek = 0,0), o długości dokładnie takiej jak wybrana.
 * Naszyjnik: miękka łezka, węższa przy zapięciu. Bransoletka: lekki owal. Start u góry, w lewo i w dół.
 */
export function ksztalt(projekt: Projekt, koraliki: Koralik[]): Ksztalt {
  const { typ, dlugosc } = projekt;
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
      x: (p[0] + (q[0] - p[0]) * f) * skala,
      y: (p[1] + (q[1] - p[1]) * f) * skala,
      kat: (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI,
    };
  };

  const { srodki, zawieszki } = rozmiesc(projekt, koraliki);
  const start = ZAPIECIE / 2;
  const dostepne = L - ZAPIECIE;
  const linia = Array.from({ length: 181 }, (_, i) => naDrodze(start + (dostepne * i) / 180));
  return {
    miejsca: srodki.map(naDrodze),
    nic: linia,
    zapiecie: { lewy: linia[0], prawy: linia[180] },
    zawieszki: zawieszki.map(({ slug, s: gdzie }) => {
      const { x, y, kat } = naDrodze(gdzie);
      // na zewnątrz od nici, ale trochę w dół - tak układa się na stole
      const rad = (kat * Math.PI) / 180;
      const [dx, dy] = [-Math.sin(rad), Math.cos(rad) + 0.5];
      const d = Math.hypot(dx, dy) || 1;
      return { slug, x, y, kat, dx: dx / d, dy: dy / d };
    }),
  };
}

/** Położenie na nici w mm od zapięcia: środki kolejnych koralików i zawieszki. */
export function rozmiesc(projekt: Projekt, koraliki: Koralik[]) {
  const dostepne = projekt.dlugosc * 10 - ZAPIECIE;
  const rozmiary = koraliki.map((k) => (k.drobny ? KAMYCZEK_MM.naNici : KAMIEN_MM));
  // resztka krótsza niż jeden koralik rozkłada się niewidocznie po całej nici
  const luz = dostepne / rozmiary.reduce((a, b) => a + b, 0);
  const srodki: number[] = [];
  let s = ZAPIECIE / 2;
  for (const mm of rozmiary) {
    srodki.push(s + (mm * luz) / 2);
    s += mm * luz;
  }
  return { srodki, zawieszki: rozwies(projekt, koraliki, srodki) };
}

/** Na której długości nici (mm) wisi każda zawieszka. Kółko trafia między koraliki. */
function rozwies({ typ, dlugosc, zawieszki, gdzie, ziarno }: Projekt, koraliki: Koralik[], srodki: number[]) {
  const lista = przeplec(zawieszki);
  const n = lista.length;
  const L = dlugosc * 10;
  const krok = typ === "naszyjnik" ? 19 : 17;
  // tylko przód: to, co za szyją i pod nadgarstkiem, i tak byłoby niewidoczne
  const przod = typ === "naszyjnik" ? 0.52 : 0.42;
  // po bokach: kilka zawieszek z jednej strony zaczyna się bliżej środka, żeby ostatnia nie zaszła za krawędź
  const bok = Math.min(L * (typ === "naszyjnik" ? 0.16 : 0.13), (L * przod) / 2.3 - (Math.ceil(n / 2) - 1) * krok);
  const los = losowe(ziarno + 977);
  const cele = lista.map((_, j) => {
    if (gdzie === "srodek") return L / 2 + (j - (n - 1) / 2) * krok;
    if (gdzie === "boki") return L / 2 + (j % 2 ? -1 : 1) * (bok + Math.floor(j / 2) * krok);
    // różnie: każda w swoim przedziale, więc się nie zderzają
    return L * (0.5 - przod / 2 + (przod * (j + 0.2 + 0.6 * los())) / n);
  });
  // kółko obejmuje nić między dwoma koralikami
  const punkty = srodki.slice(1).map((s, i) => {
    const [a, b] = [koraliki[i], koraliki[i + 1]].map((k) => (k.drobny ? KAMYCZEK_MM.naNici : KAMIEN_MM));
    return srodki[i] + ((s - srodki[i]) * a) / (a + b);
  });
  const zajete: number[] = [];
  return lista.map((slug, j) => {
    const najblizszy = (odstep: number) => {
      const wolne = punkty.filter((s) => zajete.every((z) => Math.abs(z - s) >= odstep));
      return wolne.length ? wolne.reduce((a, b) => (Math.abs(b - cele[j]) < Math.abs(a - cele[j]) ? b : a)) : undefined;
    };
    // najpierw z odstępem, żeby sąsiednie zawieszki na siebie nie zachodziły
    const s = najblizszy(krok * 0.8) ?? najblizszy(1) ?? cele[j];
    zajete.push(s);
    return { slug, s };
  });
}
