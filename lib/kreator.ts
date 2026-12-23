/** Logika kreatora biżuterii (/kreator): wybór sztuk, ułożenie na nici, miejsca zawieszek i zapis w linku. */
import {
  DAWNE_SLUGI,
  KAMIENIE_KREATORA,
  KAMYCZEK_MM,
  KAMYCZKI,
  LIMITY,
  MAX_KOLOROW,
  NOCNY_POLKSIEZYC,
  PERLA,
  ZAWIESZKI,
  ZESTAWY,
  type KsztaltKamienia,
} from "@/config/kreator-kamienie";

export type Typ = "naszyjnik" | "bransoletka";
/** polowa: jeden bok gładki, drugi z kamieniami; przod: tak samo, ale zapięcie wisi na środku z przodu */
export type Ulozenie = "srodek" | "rownomiernie" | "losowo" | "polowa" | "przod";
export type Strona = "prawa" | "lewa";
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
  /** przy dwóch różnych bokach: z czego jest gładki bok (perła albo slug drobnego kamyczka) */
  bok: string;
  /** i po której stronie, patrząc na podgląd, są kamienie */
  strona: Strona;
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

/** Miejsce na zapięcie w mm (bez koralików): z tyłu i z przodu. */
const ZAPIECIE = 20;
export const ZAPIECIE_Z_PRZODU = 18;
/** Zapięcie z przodu: promień kółka (do środka drutu) i o ile mm jego środek wisi poniżej nici. */
export const TOGGLE = { r: 5.9, nizej: 3 };
export const METALE: Record<Metal, string> = { zloto: "Złoty", srebro: "Srebrny" };
export const ULOZENIA: Record<Ulozenie, string> = {
  srodek: "Na środku",
  rownomiernie: "Równomiernie",
  losowo: "Losowo",
  polowa: "Pół na pół",
  przod: "Zapięcie z przodu",
};
export const STRONY: Record<Strona, string> = { lewa: "Z lewej", prawa: "Z prawej" };
export const MIEJSCA: Record<Gdzie, string> = { srodek: "Na środku", boki: "Po bokach", roznie: "Różnie" };

export const WYPELNIENIA: Record<Wypelnienie, string> = { kamyczki: "Drobne kamyczki", perly: "Duże perły naturalne" };

const KAMIENIE_SLUGI = KAMIENIE_KREATORA.map((k) => k.slug);
const KAMYCZKI_SLUGI = KAMYCZKI.map((k) => k.slug);
const ZAWIESZKI_SLUGI = ZAWIESZKI.map((z) => z.slug);

/** Układy, w których każdy bok jest inny. */
export const naDwaBoki = (ulozenie: Ulozenie) => ulozenie === "polowa" || ulozenie === "przod";
/** Kamienie leżą wtedy tylko z jednej strony, więc mieści się ich połowa. */
export const limity = (typ: Typ, ulozenie: Ulozenie) => ({
  kamienie: LIMITY[typ].kamienie / (naDwaBoki(ulozenie) ? 2 : 1),
  zawieszki: LIMITY[typ].zawieszki,
});
/** Z czego jest gładki bok: gdy drugi wypełniają perły, sam nie może być z pereł, bo nie byłoby różnicy. */
export const gladkiBok = ({ bok, wypelnienie }: Projekt) => (bok === PERLA && wypelnienie === "perly" ? KAMYCZKI[0].slug : bok);

export const PROJEKT_DOMYSLNY: Projekt = {
  typ: "naszyjnik",
  dlugosc: 49,
  metal: "srebro",
  kamienie: NOCNY_POLKSIEZYC.kamienie,
  ulozenie: "srodek",
  bok: PERLA,
  strona: "prawa",
  wypelnienie: "kamyczki",
  kamyczki: NOCNY_POLKSIEZYC.kamyczki,
  zawieszki: NOCNY_POLKSIEZYC.zawieszki,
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
    kamienie: przelicz(p.kamienie, limity(p.typ, p.ulozenie).kamienie, limity(typ, p.ulozenie).kamienie),
    zawieszki: przytnij(p.zawieszki, LIMITY[typ].zawieszki),
  };
}

export function zmienUlozenie(p: Projekt, ulozenie: Ulozenie): Projekt {
  return { ...p, ulozenie, kamienie: przelicz(p.kamienie, limity(p.typ, p.ulozenie).kamienie, limity(p.typ, ulozenie).kamienie) };
}

export function zZestawu(p: Projekt, z: (typeof ZESTAWY)[number]): Projekt {
  const ulozenie = z.bok ? "polowa" : naDwaBoki(p.ulozenie) ? "srodek" : p.ulozenie;
  return {
    ...p,
    ulozenie,
    bok: z.bok ?? p.bok,
    kamienie: przelicz(z.kamienie, LIMITY.naszyjnik.kamienie, limity(p.typ, ulozenie).kamienie),
    wypelnienie: z.perly ? "perly" : "kamyczki",
    kamyczki: z.kamyczki,
    zawieszki: przytnij(z.zawieszki, LIMITY[p.typ].zawieszki),
  };
}

/** Palety do losowania: kamienie, drobne kamyczki i zawieszki, które do siebie pasują. */
const PALETY: { kamienie: string[]; kamyczki: string[]; zawieszki: string[]; metal: Metal }[] = [
  { kamienie: ["lapis-lazuli", "apatyt", "perla"], kamyczki: ["granatowe", "srebrne", "perlowe"], zawieszki: ["czarny-polksiezyc", "perelka"], metal: "srebro" },
  { kamienie: ["granat", "jaspis-czerwony-kulka", "perla"], kamyczki: ["czerwone", "zlote", "perlowe"], zawieszki: ["wisienki", "serduszko", "wisienki-cyrkonie"], metal: "zloto" },
  { kamienie: ["jadeit-opal-pink", "rodolit-tuba", "perla", "jaspis-opal-pink"], kamyczki: ["rozowe", "zlote", "perlowe"], zawieszki: ["truskawka", "serce-dlugie", "tulipan"], metal: "zloto" },
  { kamienie: ["cytryn", "tygrysie-oko", "jaspis-krajobrazowy", "cytryn-fasetowany"], kamyczki: ["miodowe", "zlote", "brazowe"], zawieszki: ["cytrynka", "slonce", "pomarancza"], metal: "zloto" },
  { kamienie: ["ametyst", "perly-ryz-male", "turmalin"], kamyczki: ["przezroczyste", "srebrne", "perlowe"], zawieszki: ["ksiezyc-cienki", "perelka"], metal: "srebro" },
  { kamienie: ["serpentynit-antygoryt", "serpentynit-antygoryt-4mm", "perla", "turmalin-arbuzowy"], kamyczki: ["zielone", "zlote", "perlowe"], zawieszki: ["arbuz", "kwiat"], metal: "zloto" },
  { kamienie: ["jaspis-dalmatynski", "onyks-rurka", "perly-ryz-niedoskonale", "jaspis-dalmatynski-tuba"], kamyczki: ["czarne", "zlote", "perlowe"], zawieszki: ["gwiazda", "medalik", "ksiezyc"], metal: "zloto" },
  { kamienie: ["jaspis-cesarski", "jaspis-cesarski-kolorowy", "perla"], kamyczki: ["przezroczyste", "zlote", "perlowe"], zawieszki: ["slonce", "serce-rodonit"], metal: "zloto" },
  { kamienie: ["lawa-wulkaniczna", "hematyt-serce-grafitowy", "lapis-lazuli", "onyks-rurka"], kamyczki: ["czarne", "srebrne"], zawieszki: ["czarny-polksiezyc"], metal: "srebro" },
];

/** Pierwszy naszyjnik z wybranego kamienia: do niego perełki i pasujące drobne kamyczki. */
export function odKamienia(slug: string): Projekt {
  const p = PALETY.find((q) => q.kamienie.includes(slug)) ?? PALETY[0];
  return {
    ...PROJEKT_DOMYSLNY,
    dlugosc: 44,
    metal: p.metal,
    kamienie: slug === PERLA ? { [PERLA]: 15 } : { [slug]: 8, [PERLA]: 6 },
    wypelnienie: "kamyczki",
    kamyczki: p.kamyczki.slice(0, 2),
    zawieszki: { [p.zawieszki[0]]: 1 },
  };
}

/** „Zaskocz mnie”: nowa, ale zawsze dobrana kompozycja w tym samym rodzaju i długości biżuterii. */
export function zaskoczMnie(p: Projekt): Projekt {
  const ziarno = Math.floor(Math.random() * 99998) + 1;
  const los = losowe(ziarno);
  const z = <T,>(lista: readonly T[]) => lista[Math.floor(los() * lista.length)];
  const potasuj = <T,>(lista: readonly T[]) => lista.map((v) => [los(), v] as const).sort((a, b) => a[0] - b[0]).map(([, v]) => v);
  // ta sama paleta dwa razy z rzędu nie byłaby niespodzianką
  const inne = PALETY.filter((q) => !q.kamienie.some((k) => (p.kamienie[k] ?? 0) > 2 && k !== PERLA));
  const paleta = z(inne.length ? inne : PALETY);
  const ulozenie = z(["srodek", "srodek", "rownomiernie", "losowo", "polowa", "przod"] as const);
  const limit = limity(p.typ, ulozenie);
  const wybrane = potasuj(paleta.kamienie).slice(0, 2 + Math.floor(los() * 2));
  const ile = Math.max(wybrane.length, Math.round(limit.kamienie * (0.55 + 0.45 * los())));
  const kamienie = Object.fromEntries(wybrane.map((k, i) => [k, Math.floor(ile / wybrane.length) + (i < ile % wybrane.length ? 1 : 0)]));
  return {
    ...p,
    metal: paleta.metal,
    ulozenie,
    kamienie,
    wypelnienie: "kamyczki",
    kamyczki: potasuj(paleta.kamyczki).slice(0, 1 + Math.floor(los() * 2)),
    bok: los() < 0.6 ? PERLA : paleta.kamyczki[0],
    strona: los() < 0.5 ? "lewa" : "prawa",
    zawieszki: los() < 0.82 ? { [z(paleta.zawieszki)]: 1 } : {},
    gdzie: "srodek",
    ziarno,
  };
}

/** Zmiana wypełnienia. Perły wybrane na sztuki wtapiają się w całość, a po powrocie do kamyczków nić nie zostaje bez kamieni. */
export function zmienWypelnienie(p: Projekt, wypelnienie: Wypelnienie): Projekt {
  if (p.wypelnienie === wypelnienie) return p;
  const reszta = usun(p.kamienie, PERLA);
  const kamienie = wypelnienie === "perly" || suma(reszta) ? reszta : { [PERLA]: limity(p.typ, p.ulozenie).kamienie };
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

export type Koralik = {
  slug: string;
  drobny: boolean;
  /** ile nici zajmuje */
  mm: number;
  /** które zdjęcie kamienia; lustro: odbicie w poziomie i w pionie; skos: lekkie przekręcenie w radianach */
  wersja: number;
  lustro: [1 | -1, 1 | -1];
  skos: number;
  /** przy dwóch różnych bokach: lewa połowa nici (0) albo prawa (1) */
  polowa?: 0 | 1;
};

/** Szerokość każdej zawieszki w mm. */
const SZEROKOSC = Object.fromEntries(ZAWIESZKI.map((z) => [z.slug, z.mm * z.proporcje]));
const KAMIEN = Object.fromEntries(KAMIENIE_KREATORA.map((k) => [k.slug, k]));

/** naNici: nieregularne kamienie wchodzą trochę między siebie; skos: o ile najwyżej mogą się przekręcić (radiany). */
const UKLADANIE: Record<KsztaltKamienia, { naNici: number; skos: number }> = {
  kulka: { naNici: 1, skos: 0.5 },
  oponka: { naNici: 1, skos: 0.06 },
  sieczka: { naNici: 0.92, skos: 0.16 },
  ryz: { naNici: 0.98, skos: 0.05 },
  rurka: { naNici: 1, skos: 0 },
  serce: { naNici: 0.97, skos: 0.08 },
};

/**
 * Losowe egzemplarze: dla każdego rodzaju kamienia osobny „worek” ze wszystkimi wersjami, z którego biorę po jednej,
 * więc wersja wraca dopiero, gdy pokażą się pozostałe, i nigdy dwa razy z rzędu. To samo ziarno daje te same
 * kamienie, dlatego nie zmieniają się przy obracaniu, w linku ani po dołożeniu innego rodzaju.
 */
function losujEgzemplarze(ziarno: number) {
  const worki = new Map<string, { los: () => number; wersje: number[]; ostatnia: number }>();
  return (slug: string): Koralik => {
    const { wersje, ksztalt } = KAMIEN[slug];
    let worek = worki.get(slug);
    if (!worek) {
      const skrot = [...slug].reduce((h, z) => Math.imul(h ^ z.charCodeAt(0), 16777619), 2166136261);
      worek = { los: losowe(skrot ^ Math.imul(ziarno, 2654435761)), wersje: [], ostatnia: -1 };
      worki.set(slug, worek);
    }
    const { los } = worek;
    if (!worek.wersje.length) worek.wersje = wersje.map((_, i) => i);
    const dowolne = worek.wersje.filter((w) => w !== worek.ostatnia);
    const zCzego = dowolne.length ? dowolne : worek.wersje;
    const wersja = zCzego[Math.floor(los() * zCzego.length)];
    worek.wersje = worek.wersje.filter((w) => w !== wersja);
    worek.ostatnia = wersja;
    const { naNici, skos } = UKLADANIE[ksztalt];
    const odbicie = () => (los() < 0.5 ? -1 : 1);
    const [wPoziomie, wPionie, przekrecenie] = [odbicie(), odbicie(), los()] as const;
    return {
      slug,
      drobny: false,
      mm: wersje[wersja].mmX * naNici,
      wersja,
      // serce zawsze ostrym końcem na zewnątrz
      lustro: [wPoziomie, ksztalt === "serce" ? 1 : wPionie],
      skos: (przekrecenie * 2 - 1) * skos,
    };
  };
}

const kamyczek = (slug: string): Koralik => ({ slug, drobny: true, mm: KAMYCZEK_MM.naNici, wersja: 0, lustro: [1, 1], skos: 0 });

/** Ile mm nici zajmuje przeciętnie jeden kamyczek albo jedna duża perła. */
const krokNici = (perly: boolean) => (perly ? KAMIEN[PERLA].wersje[0].mmX * UKLADANIE.ryz.naNici : KAMYCZEK_MM.naNici);

/** Ile kamyczków albo pereł mieści się na nici obok wybranych kamieni, które razem zajmują `zajete` mm. */
function ileWypelnienia({ dlugosc, kamienie, wypelnienie, zawieszki, gdzie }: Projekt, zajete: number): number {
  const k = suma(kamienie);
  const wolne = Math.max(0, dlugosc * 10 - ZAPIECIE - zajete);
  const dokladnie = wolne / krokNici(wypelnienie === "perly");
  // do 2% ciaśniej albo luźniej to na nici niewidoczna różnica
  const n = Math.round(dokladnie);
  // zawieszka wisi między koralikami, więc przy parzystej liczbie trafia dokładnie w środek
  if ((k + n) % 2 && gdzie === "srodek" && suma(zawieszki) % 2) return n && n > dokladnie ? n - 1 : n + 1;
  return n;
}

/** Ile mm ma każdy bok, gdy są różne: bez miejsca na zapięcie. */
const dlugoscBoku = ({ dlugosc, ulozenie }: Projekt) => (dlugosc * 10 - (ulozenie === "przod" ? ZAPIECIE_Z_PRZODU : ZAPIECIE)) / 2;

/** Dwa różne boki: jeden gładki, z perełek albo z jednego koloru, a drugi z kamieniami naturalnymi. */
function ulozBoki(projekt: Projekt): Koralik[] {
  const { kamienie, ulozenie, wypelnienie, kamyczki, ziarno, strona } = projekt;
  const egzemplarz = losujEgzemplarze(ziarno);
  const mm = dlugoscBoku(projekt);

  // bok z kamieniami, licząc od środka z przodu
  const wybrane = lustrzanie(kamienie).map(egzemplarz);
  const k = wybrane.length;
  const zajete = wybrane.reduce((s, w) => s + w.mm, 0);
  const krok = krokNici(wypelnienie === "perly");
  const m = Math.round(Math.max(0, mm - zajete) / krok);
  // po kamyczku między kamieniami; z przodu zaraz za zapięciem, a w połówkach na środku tej części boku, którą widać
  const zapas = m - k + 1;
  const start = ulozenie === "przod" ? 2 : Math.round((mm * 0.4 - (zajete + (k - 1) * krok) / 2) / krok);
  const przed = wybrane.map((_, j) => (zapas >= 0 ? Math.max(0, Math.min(zapas, start)) + j : Math.round(((j + 1) * m) / (k + 1))));
  const zKamieniami: Koralik[] = [];
  let polozone = 0;
  const dosyp = (ile: number) => {
    for (; polozone < ile; polozone++)
      zKamieniami.push(wypelnienie === "perly" ? egzemplarz(PERLA) : kamyczek(kamyczki[polozone % kamyczki.length]));
  };
  wybrane.forEach((kamien, j) => {
    dosyp(przed[j]);
    zKamieniami.push(kamien);
  });
  dosyp(m);

  const bok = gladkiBok(projekt);
  const gladki = Array.from({ length: Math.round(mm / krokNici(bok === PERLA)) }, () =>
    bok === PERLA ? egzemplarz(PERLA) : kamyczek(bok),
  );
  const [lewy, prawy] = strona === "prawa" ? [gladki, zKamieniami] : [zKamieniami, gladki];
  return [...[...lewy].reverse().map((w) => ({ ...w, polowa: 0 as const })), ...prawy.map((w) => ({ ...w, polowa: 1 as const }))];
}

/** Kolejne koraliki od zapięcia do zapięcia: kamienie naturalne, a między nimi drobne kamyczki. */
export function ulozKoraliki(projekt: Projekt): Koralik[] {
  const { kamienie, ulozenie, wypelnienie, kamyczki, ziarno } = projekt;
  if (naDwaBoki(ulozenie)) return ulozBoki(projekt);
  const k = suma(kamienie);
  const los = losowe(ziarno);
  const egzemplarz = losujEgzemplarze(ziarno);

  let kolejnosc = ulozenie === "losowo" ? przeplec(kamienie) : lustrzanie(kamienie);
  const klucze = ulozenie === "losowo" ? kolejnosc.map(() => [los(), los()]) : [];
  if (ulozenie === "losowo")
    kolejnosc = kolejnosc
      .map((slug, i) => ({ slug, klucz: klucze[i][1] }))
      .sort((a, b) => a.klucz - b.klucz)
      .map(({ slug }) => slug);
  const wybrane = kolejnosc.map(egzemplarz);
  const m = ileWypelnienia(projekt, wybrane.reduce((s, { mm }) => s + mm, 0));

  // ile kamyczków jest przed każdym kamieniem, licząc od początku nici
  const przed =
    ulozenie === "losowo"
      ? klucze.map(([u]) => Math.floor((0.04 + 0.92 * u) * m)).sort((a, b) => a - b)
      : wybrane.map((_, j) =>
          // na środku: po kamyczku między kamieniami; gdy kamyczków jest mało, zostają na końcach i rozkładają się równo
          ulozenie === "srodek" && m >= k - 1
            ? Math.floor((m - k + 1) / 2) + j
            : Math.round(((j + 1) * m) / (k + 1) + (j < k / 2 ? -1e-6 : 1e-6)),
        );

  const wynik: Koralik[] = [];
  let polozone = 0;
  const dosyp = (ile: number) => {
    for (; polozone < ile; polozone++) {
      if (wypelnienie === "perly") {
        wynik.push(egzemplarz(PERLA));
        continue;
      }
      // wzór z kolorów biegnie w obie strony od środka, a przy losowym układzie jest wymieszany
      const i = ulozenie === "losowo" ? Math.floor(los() * kamyczki.length) : Math.floor(Math.abs(polozone - (m - 1) / 2)) % kamyczki.length;
      wynik.push(kamyczek(kamyczki[i]));
    }
  };
  wybrane.forEach((kamien, j) => {
    dosyp(przed[j]);
    wynik.push(kamien);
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
    const [zapisany, ile] = wpis.split(":");
    const slug = DAWNE_SLUGI[zapisany] ?? zapisany;
    const n = Number(ile);
    if (znane.includes(slug) && Number.isFinite(n) && n >= 1) s = ustawSztuki(s, slug, (s[slug] ?? 0) + n, max);
  }
  return s;
}

/** Np. „typ=naszyjnik&dl=45&m=zloto&s=granat:9,perla:8&u=srodek&d=zlote,perlowe&w=truskawka:1&g=boki&z=7”. */
export function doLinku(p: Projekt): string {
  return (
    `typ=${p.typ}&dl=${p.dlugosc}&m=${p.metal}&s=${doListy(p.kamienie)}&u=${p.ulozenie}` +
    `${naDwaBoki(p.ulozenie) ? `&b=${p.bok}${p.strona === "lewa" ? "&st=l" : ""}` : ""}` +
    `${p.wypelnienie === "perly" ? "&f=perly" : ""}&d=${p.kamyczki.join(",")}&w=${doListy(p.zawieszki)}&g=${p.gdzie}&z=${p.ziarno}`
  );
}

/** Odczyt z linku; nieznane i błędne wartości zamienia na domyślne. Null, gdy w linku nie ma projektu. */
export function zLinku(tekst: string): Projekt | null {
  const q = new URLSearchParams(tekst);
  if (!["typ", "dl", "s", "w", "d"].some((klucz) => q.has(klucz))) return null;
  const typ: Typ = q.get("typ") === "bransoletka" ? "bransoletka" : "naszyjnik";
  const dlugosc = Number(q.get("dl"));
  const u = q.get("u") as Ulozenie;
  const ulozenie = Object.hasOwn(ULOZENIA, u) ? u : PROJEKT_DOMYSLNY.ulozenie;
  const bok = q.get("b") ?? "";
  const limit = limity(typ, ulozenie);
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
    ulozenie,
    bok: KAMYCZKI_SLUGI.includes(bok) ? bok : PERLA,
    strona: q.get("st") === "l" ? "lewa" : "prawa",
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
  /** końce nici: z tyłu (u góry kartki) albo z przodu */
  zapiecie: { zPrzodu: boolean; lewy: Miejsce; prawy: Miejsce };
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
  const zPrzodu = projekt.ulozenie === "przod";
  // z zapięciem z przodu nić zaczyna się po jego prawej stronie i obiega kartkę górą
  const [start, dostepne] = zPrzodu ? [(L + ZAPIECIE_Z_PRZODU) / 2, L - ZAPIECIE_Z_PRZODU] : [ZAPIECIE / 2, L - ZAPIECIE];
  const linia = Array.from({ length: 181 }, (_, i) => naDrodze((start + (dostepne * i) / 180) % L));
  return {
    miejsca: srodki.map(naDrodze),
    nic: linia,
    zapiecie: { zPrzodu, lewy: linia[zPrzodu ? 180 : 0], prawy: linia[zPrzodu ? 0 : 180] },
    zawieszki: zawieszki.map(({ slug, s: gdzie, nizej }) => {
      const { x, y, kat } = naDrodze(gdzie);
      if (nizej) return { slug, x, y: y + nizej, kat: 0, dx: 0, dy: 1 };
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
  const n = koraliki.length;
  if (naDwaBoki(projekt.ulozenie)) {
    const mm = dlugoscBoku(projekt);
    const srodki: number[] = [];
    for (const polowa of [0, 1]) {
      const czesc = koraliki.filter((k) => k.polowa === polowa);
      const luz = mm / czesc.reduce((a, k) => a + k.mm, 0);
      let s = polowa ? projekt.dlugosc * 10 - mm : 0;
      // z tyłu przerwa na zapięcie jest na końcach nici, z przodu - na środku
      if (projekt.ulozenie === "polowa") s += polowa ? -ZAPIECIE / 2 : ZAPIECIE / 2;
      for (const k of czesc) {
        srodki.push(s + (k.mm * luz) / 2);
        s += k.mm * luz;
      }
    }
    return { srodki, zawieszki: rozwies(projekt, koraliki, srodki) };
  }
  const dostepne = projekt.dlugosc * 10 - ZAPIECIE;
  // pod środkową zawieszką styk koralików ma być dokładnie w połowie nici, a kamienie mają różną długość -
  // wtedy każda połowa rozkłada się osobno
  const naPol = n % 2 === 0 && projekt.gdzie === "srodek" && suma(projekt.zawieszki) % 2 === 1;
  const srodki: number[] = [];
  let s = ZAPIECIE / 2;
  for (const czesc of naPol ? [koraliki.slice(0, n / 2), koraliki.slice(n / 2)] : [koraliki]) {
    // resztka krótsza niż jeden koralik rozkłada się niewidocznie po całej nici
    const luz = dostepne / (naPol ? 2 : 1) / czesc.reduce((a, { mm }) => a + mm, 0);
    for (const { mm } of czesc) {
      srodki.push(s + (mm * luz) / 2);
      s += mm * luz;
    }
  }
  return { srodki, zawieszki: rozwies(projekt, koraliki, srodki) };
}

/** Na której długości nici (mm) wisi każda zawieszka. Kółko trafia między koraliki. */
function rozwies(
  { typ, dlugosc, zawieszki, gdzie, ziarno, ulozenie }: Projekt,
  koraliki: Koralik[],
  srodki: number[],
): { slug: string; s: number; nizej?: number }[] {
  const lista = przeplec(zawieszki);
  const n = lista.length;
  const L = dlugosc * 10;
  // tylko przód: to, co za szyją i pod nadgarstkiem, i tak byłoby niewidoczne
  const przod = typ === "naszyjnik" ? 0.52 : 0.42;
  // ile miejsca bierze każda: szerokie dostają więcej, a gdy razem nie mieszczą się z przodu, ścieśniam wszystkie
  const zPrzodu = ulozenie === "przod";
  // jedna zawieszka wisi na kółku zapięcia, a obok niego trzeba ominąć jeszcze wystającą poprzeczkę
  const naKolku = zPrzodu && gdzie === "srodek" && n ? Math.floor((n - 1) / 2) : -1;
  const miejsce = lista.map((slug, j) => Math.max(j === naKolku ? 28 : typ === "naszyjnik" ? 19 : 17, SZEROKOSC[slug] + 3));
  const ciasno = Math.min(1, (L * przod) / miejsce.reduce((a, b) => a + b, 0));
  /** środki zawieszek o podanych numerach, kolejno jedna obok drugiej, licząc od środka pierwszej */
  const obok = (numery: number[]) =>
    numery.reduce<number[]>((s, j, i) => [...s, i ? s[i - 1] + ((miejsce[numery[i - 1]] + miejsce[j]) / 2) * ciasno : 0], []);
  const wszystkie = obok(lista.map((_, j) => j));
  // nieparzysta: środkowa wisi dokładnie na środku
  const srodek = naKolku >= 0 ? wszystkie[naKolku] : n % 2 ? wszystkie[(n - 1) / 2] : (wszystkie[n - 1] ?? 0) / 2;
  const strony = [0, 1].map((r) => obok(lista.map((_, j) => j).filter((j) => j % 2 === r)));
  // po bokach: kilka zawieszek z jednej strony zaczyna się bliżej środka, żeby ostatnia nie zaszła za krawędź
  const zasieg = Math.max(...strony.map((s) => s.at(-1) ?? 0));
  const bok = Math.max(
    n > 1 ? ((miejsce[0] + miejsce[1]) / 4) * ciasno : 0,
    Math.min(L * (typ === "naszyjnik" ? 0.16 : 0.13), (L * przod) / 2.3 - zasieg),
  );
  const los = losowe(ziarno + 977);
  const cele = lista.map((_, j) => {
    if (gdzie === "srodek") return L / 2 + wszystkie[j] - srodek;
    if (gdzie === "boki") return L / 2 + (j % 2 ? -1 : 1) * (bok + strony[j % 2][Math.floor(j / 2)]);
    // różnie: każda w swoim przedziale, więc się nie zderzają
    return L * (0.5 - przod / 2 + (przod * (j + 0.2 + 0.6 * los())) / n);
  });
  // kółko obejmuje nić między dwoma koralikami
  const punkty = srodki
    .slice(1)
    .map((s, i) => {
      const [a, b] = [koraliki[i].mm, koraliki[i + 1].mm];
      return srodki[i] + ((s - srodki[i]) * a) / (a + b);
    })
    .filter((s) => !zPrzodu || Math.abs(s - L / 2) > ZAPIECIE_Z_PRZODU / 2 + 3);
  const zajete: number[] = [];
  return lista.map((slug, j) => {
    if (j === naKolku) {
      zajete.push(L / 2);
      return { slug, s: L / 2, nizej: TOGGLE.nizej + TOGGLE.r };
    }
    const najblizszy = (odstep: (i: number) => number) => {
      const wolne = punkty.filter((s) => zajete.every((z, i) => Math.abs(z - s) >= odstep(i)));
      return wolne.length ? wolne.reduce((a, b) => (Math.abs(b - cele[j]) < Math.abs(a - cele[j]) ? b : a)) : undefined;
    };
    // najpierw z odstępem, żeby sąsiednie zawieszki na siebie nie zachodziły
    const s = najblizszy((i) => (miejsce[i] + miejsce[j]) * 0.4 * ciasno) ?? najblizszy(() => 1) ?? cele[j];
    zajete.push(s);
    return { slug, s };
  });
}
