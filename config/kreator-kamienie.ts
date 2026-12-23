/**
 * Wszystko, z czego składa się biżuteria w kreatorze (/kreator): kamienie naturalne, drobne kamyczki i zawieszki.
 * Na razie w pliku - układ pól jest taki, żeby dało się je przenieść jeden do jednego do tabel w Supabase
 * (slug = klucz, kolejność listy = kolumna kolejnosc).
 *
 * Nowy kamień: scripts/przygotuj-kamienie.mjs, potem wpis w KAMIENIE_KREATORA, na końcu scripts/kamienie-3d.py (kamienie do Studia 3D).
 * Nowa zawieszka: scripts/wytnij-zawieszki.py (zdjęcie z miarką) albo przygotuj-zawieszki.mjs, potem wpis w ZAWIESZKI.
 * Slugów nie zmieniaj po publikacji - są w linkach do projektów.
 */

import WERSJE from "./kreator-wersje.json";
import WYMIARY from "./kreator-zawieszki.json";

/** Ile najwyżej sztuk: kamienie naturalne są drogie, więc jest ich około 20, a resztę dopełniają drobne kamyczki. */
export const LIMITY = {
  naszyjnik: { kamienie: 20, zawieszki: 5 },
  bransoletka: { kamienie: 8, zawieszki: 3 },
} as const;

/** Na takiej wysokości nad skórą biegnie nić: średnica typowego kamienia w mm. Prawdziwe wymiary ma każda wersja kamienia. */
export const KAMIEN_MM = 6;
/** Drobny kamyczek w mm. Jest spłaszczony, więc na nici zajmuje mniej. */
export const KAMYCZEK_MM = { srednica: 3.4, naNici: 2.6 };

/** Jedyny kamień bez limitu sztuk: perłami można wypełnić całą nić zamiast drobnych kamyczków. */
export const PERLA = "perla";

/** kulka i oponka: na nici widać bok; sieczka: nieregularna; ryz i rurka: nawleczone wzdłuż; serce: ostrym końcem na zewnątrz */
export type KsztaltKamienia = "kulka" | "oponka" | "sieczka" | "ryz" | "rurka" | "serce";

/** Jedno zdjęcie kamienia: miejsce na wspólnym obrazku (px) i wymiary w mm wzdłuż nici (mmX) i w poprzek (mmY). */
export type WersjaKamienia = { x: number; w: number; h: number; mmX: number; mmY: number };

export type KamienKreatora = {
  slug: string;
  nazwa: string;
  /** obrazek do palety */
  zdjecie: string;
  /** wszystkie wersje obok siebie */
  arkusz: string;
  /** przybliżona wielkość do pokazania, np. „9 × 7 mm” */
  rozmiar: string;
  ksztalt: KsztaltKamienia;
  /** co najmniej jedna; w biżuterii każda sztuka losuje swoją */
  wersje: WersjaKamienia[];
  /** średni kolor ze zdjęć: zanim się wczytają i na pasku */
  kolor: string;
  /** cena za sztukę w zł - na razie nieużywana, do uzupełnienia później */
  cena?: number;
};

/** Tak samo jak PX_NA_MM w scripts/przygotuj-kamienie.mjs. */
const PX_NA_MM = 32;

/** Kształt, kolor i wersje pochodzą ze skryptu; nazwy i wymiary w mm - z katalogu prawdziwych kamieni. */
const kamien = (slug: keyof typeof WERSJE, nazwa: string, mm: string): KamienKreatora => ({
  slug,
  nazwa,
  zdjecie: `/kreator/kamienie/paleta/${slug}.webp`,
  arkusz: `/kreator/kamienie/${slug}.webp`,
  rozmiar: `${mm} mm`,
  ksztalt: WERSJE[slug].ksztalt as KsztaltKamienia,
  kolor: WERSJE[slug].kolor,
  wersje: WERSJE[slug].wersje.map(([x, w, h]) => ({ x, w, h, mmX: w / PX_NA_MM, mmY: h / PX_NA_MM })),
});

/** Kolejność = kolejność w palecie: od jasnych, przez ciepłe i różowe, po niebieskie, zielone i czarne. */
export const KAMIENIE_KREATORA: KamienKreatora[] = [
  kamien("perla", "Perełki ryż (większe)", "6 × 5"),
  kamien("perly-ryz-niedoskonale", "Perełki ryż (niedoskonałe)", "4 × 3"),
  kamien("perly-ryz-male", "Perełki ryż (mniejsze)", "4 × 3"),
  kamien("jaspis-dalmatynski", "Jaspis dalmatyński", "8"),
  kamien("jaspis-dalmatynski-maly", "Jaspis dalmatyński (mała kulka)", "4,5"),
  kamien("jaspis-dalmatynski-tuba", "Jaspis dalmatyński (rurka)", "13 × 4"),
  kamien("cytryn", "Cytryn", "8 × 6"),
  kamien("cytryn-fasetowany", "Cytryn fasetowany", "4"),
  kamien("jaspis-krajobrazowy", "Jaspis krajobrazowy", "9 × 7"),
  kamien("tygrysie-oko", "Tygrysie oko", "9 × 6"),
  kamien("hematyt-serce-zloty", "Hematyt serduszko (złoty)", "5,5"),
  kamien("jaspis-cesarski-kolorowy", "Jaspis cesarski kolorowy", "4,5"),
  kamien("jaspis-cesarski", "Jaspis cesarski", "8"),
  kamien("jaspis-czerwony", "Jaspis czerwony", "7 × 6"),
  kamien("jaspis-czerwony-kulka", "Jaspis czerwony (kulka)", "4,5"),
  kamien("granat", "Granat", "6 × 5"),
  kamien("rodolit-tuba", "Rodolit (rurka)", "13 × 4,5"),
  kamien("turmalin-arbuzowy", "Turmalin arbuzowy", "8"),
  kamien("jadeit-opal-pink", "Jadeit opal pink", "6"),
  kamien("jaspis-opal-pink", "Jaspis opal pink", "6"),
  kamien("turmalin", "Turmalin", "7 × 5,5"),
  kamien("ametyst", "Ametyst", "9 × 7"),
  kamien("lapis-lazuli", "Lapis lazuli", "9 × 7"),
  kamien("apatyt", "Apatyt", "6 × 4"),
  kamien("serpentynit-antygoryt", "Serpentynit antygoryt", "9"),
  kamien("serpentynit-antygoryt-4mm", "Serpentynit antygoryt (mała kulka)", "4"),
  kamien("serpentynit-antygoryt-2mm", "Serpentynit antygoryt (drobna kulka)", "2"),
  kamien("hematyt-serce-grafitowy", "Hematyt serduszko (grafitowy)", "6"),
  kamien("onyks-rurka", "Onyks czarny (rurka)", "13 × 4"),
  kamien("lawa-wulkaniczna", "Lawa wulkaniczna", "7"),
  kamien("lawa-wulkaniczna-mala", "Lawa wulkaniczna (mała kulka)", "4,5"),
];

/** Kamienie sprzed prawdziwych zdjęć: stare linki dostają najbliższy z obecnych. */
export const DAWNE_SLUGI: Record<string, string> = {
  "turmalin-rozowy": "turmalin-arbuzowy",
  "opal-rozowy": "jadeit-opal-pink",
  "zloty-polksiezyc": "ksiezyc",
};

export type Kamyczek = {
  slug: string;
  nazwa: string;
  kolor: string;
  /** z czego jest: od tego zależy połysk i odbicia na podglądzie */
  rodzaj: "metal" | "perla" | "szklo" | "krysztal";
};

/** Drobne kamyczki między kamieniami. */
export const KAMYCZKI: Kamyczek[] = [
  { slug: "zlote", nazwa: "Złote", kolor: "#e0b04f", rodzaj: "metal" },
  { slug: "srebrne", nazwa: "Srebrne", kolor: "#cbd0d6", rodzaj: "metal" },
  { slug: "perlowe", nazwa: "Perłowe", kolor: "#f1ebdf", rodzaj: "perla" },
  { slug: "przezroczyste", nazwa: "Przezroczyste", kolor: "#dbe3e6", rodzaj: "krysztal" },
  { slug: "miodowe", nazwa: "Miodowe", kolor: "#d98a1f", rodzaj: "krysztal" },
  { slug: "czerwone", nazwa: "Czerwone", kolor: "#c2202b", rodzaj: "szklo" },
  { slug: "rozowe", nazwa: "Różowe", kolor: "#ea8fa8", rodzaj: "szklo" },
  { slug: "granatowe", nazwa: "Granatowe", kolor: "#20357f", rodzaj: "krysztal" },
  { slug: "zielone", nazwa: "Zielone", kolor: "#1f7a4d", rodzaj: "krysztal" },
  { slug: "brazowe", nazwa: "Brązowe", kolor: "#5d3a22", rodzaj: "szklo" },
  { slug: "czarne", nazwa: "Czarne", kolor: "#232124", rodzaj: "krysztal" },
];
export const MAX_KOLOROW = 3;

export type Zawieszka = {
  slug: string;
  nazwa: string;
  /** obrazek do palety */
  zdjecie: string;
  /** zdjęcie na podgląd */
  duze: string;
  /** przybliżona wysokość do pokazania, np. „27 mm” - tylko przy zawieszkach zmierzonych na zdjęciu */
  rozmiar?: string;
  /** litera alfabetu: w kreatorze ma osobne, małe przyciski */
  litera?: string;
  /** znak zodiaku: sama nazwa, bo złoty i srebrny pokazują się na zmianę */
  znak?: string;
  /** długość razem z kółkiem w mm */
  mm: number;
  /** szerokość / wysokość zdjęcia */
  proporcje: number;
  /** gdzie przechodzi nić: ułamek szerokości i wysokości zdjęcia */
  kolko: [number, number];
  /** grubość względem szerokości: owoce są pękate, blaszki płaskie */
  grubosc: number;
  /** kolor metalu kółka, na którym wisi */
  metal: "zloto" | "srebro" | "czern";
  /** zdjęcie z reklamowego, kontrastowego światła: podgląd je uspokaja */
  reklamowe?: boolean;
  /** cena za sztukę w zł - na razie nieużywana */
  cena?: number;
};

const obrazek = (slug: string) => ({
  zdjecie: `/kreator/zawieszki/paleta/${slug}.webp`,
  duze: `/kreator/zawieszki/${slug}.webp`,
});

/** Wymiary i uszko pochodzą ze skryptu wytnij-zawieszki.py, czyli z prawdziwego zdjęcia z miarką. */
const zawieszka = (slug: keyof typeof WYMIARY, nazwa: string, grubosc: number, metal: Zawieszka["metal"] = "zloto"): Zawieszka => ({
  slug,
  nazwa,
  ...obrazek(slug),
  rozmiar: `${Math.round(WYMIARY[slug].mm)} mm`,
  mm: WYMIARY[slug].mm,
  proporcje: WYMIARY[slug].proporcje,
  kolko: WYMIARY[slug].kolko as [number, number],
  grubosc,
  metal,
});

/** Cały alfabet: B, V i N są ze zdjęć, pozostałe litery narysowane w tym samym stylu. */
const LITERY: Zawieszka[] = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((litera) => ({
  ...zawieszka(`litera-${litera.toLowerCase()}` as keyof typeof WYMIARY, `Litera ${litera}`, 0.1),
  litera,
}));

/** Znaki zodiaku, każdy złoty i srebrny: złoty Strzelec jest ze zdjęcia, pozostałe narysowane na tej samej blaszce. */
const ZNAKI: Zawieszka[] = (
  [
    ["baran", "Baran"],
    ["byk", "Byk"],
    ["bliznieta", "Bliźnięta"],
    ["rak", "Rak"],
    ["lew", "Lew"],
    ["panna", "Panna"],
    ["waga", "Waga"],
    ["skorpion", "Skorpion"],
    ["strzelec", "Strzelec"],
    ["koziorozec", "Koziorożec"],
    ["wodnik", "Wodnik"],
    ["ryby", "Ryby"],
  ] as const
).flatMap(([znak, nazwa]) => [
  { ...zawieszka(`znak-${znak}`, `${nazwa} (złoty znak)`, 0.1), znak: nazwa },
  { ...zawieszka(`znak-${znak}-srebro`, `${nazwa} (srebrny znak)`, 0.1, "srebro"), znak: nazwa },
]);

/** Kolejność = kolejność w palecie. */
export const ZAWIESZKI: Zawieszka[] = [
  zawieszka("truskawka", "Truskawka", 0.8),
  zawieszka("wisienki", "Wisienki", 0.5),
  zawieszka("wisienki-cyrkonie", "Wisienki z cyrkoniami", 0.5),
  zawieszka("cytrynka", "Cytrynka", 0.8),
  {
    slug: "pomarancza",
    nazwa: "Pomarańcza",
    ...obrazek("pomarancza"),
    mm: 19,
    proporcje: 0.676,
    kolko: [0.463, 0.114],
    grubosc: 0.85,
    metal: "zloto",
    reklamowe: true,
  },
  zawieszka("arbuz", "Arbuz", 0.55),
  zawieszka("ksiezyc", "Złoty księżyc", 0.16),
  zawieszka("ksiezyc-cienki", "Cienki księżyc", 0.14),
  {
    slug: "czarny-polksiezyc",
    nazwa: "Czarny półksiężyc",
    ...obrazek("czarny-polksiezyc"),
    mm: 24,
    proporcje: 0.662,
    kolko: [0.535, 0.104],
    grubosc: 0.22,
    metal: "czern",
    reklamowe: true,
  },
  zawieszka("gwiazda", "Gwiazda", 0.2),
  zawieszka("slonce", "Słońce", 0.16),
  zawieszka("serduszko", "Małe serduszko", 0.45),
  zawieszka("serce-dlugie", "Wydłużone serce", 0.4),
  zawieszka("serce-rodonit", "Serce z kamieniem", 0.4),
  zawieszka("kwiat", "Kwiat", 0.15),
  zawieszka("tulipan", "Tulipan", 0.7),
  zawieszka("perelka", "Perełka", 1),
  zawieszka("krzyzyk", "Krzyżyk", 0.25),
  zawieszka("medalik", "Medalik z Matką Bożą", 0.1),
  ...ZNAKI,
  ...LITERY,
];

export const NOCNY_POLKSIEZYC = {
  nazwa: "Nocny półksiężyc",
  kamienie: { "lawa-wulkaniczna": 7, "lapis-lazuli": 7 },
  kamyczki: ["czarne", "srebrne"],
  zawieszki: { "czarny-polksiezyc": 1 },
};

/** Gotowe zestawy w sztukach na naszyjnik (dla bransoletki przeliczają się same). */
export const ZESTAWY: {
  nazwa: string;
  kamienie: Record<string, number>;
  kamyczki: string[];
  zawieszki: Record<string, number>;
  /** reszta nici z dużych pereł zamiast drobnych kamyczków */
  perly?: boolean;
  /** pół na pół: z czego jest bok bez kamieni */
  bok?: string;
}[] = [
  {
    nazwa: "Granat, perła i złoto",
    kamienie: { granat: 9, perla: 8, ametyst: 3 },
    kamyczki: ["zlote", "perlowe"],
    zawieszki: { ksiezyc: 1 },
  },
  {
    nazwa: "Różowy z truskawką",
    kamienie: { "jadeit-opal-pink": 7, "turmalin-arbuzowy": 6, perla: 7 },
    kamyczki: ["rozowe", "zlote"],
    zawieszki: { truskawka: 1 },
  },
  NOCNY_POLKSIEZYC,
  {
    nazwa: "Cytrusy",
    kamienie: { cytryn: 10, perla: 6, "jaspis-czerwony": 4 },
    kamyczki: ["miodowe", "perlowe", "zlote"],
    zawieszki: { cytrynka: 1, pomarancza: 1 },
  },
  {
    nazwa: "Pół na pół z perłami",
    kamienie: { granat: 12, "jaspis-czerwony": 8 },
    kamyczki: ["czerwone", "zlote"],
    zawieszki: {},
    bok: PERLA,
  },
  { nazwa: "Same perły", kamienie: {}, kamyczki: ["zlote", "perlowe"], zawieszki: {}, perly: true },
];
