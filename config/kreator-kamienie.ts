/**
 * Wszystko, z czego składa się biżuteria w kreatorze (/kreator): kamienie naturalne, drobne kamyczki i zawieszki.
 * Na razie w pliku - układ pól jest taki, żeby dało się je przenieść jeden do jednego do tabel w Supabase
 * (slug = klucz, kolejność listy = kolumna kolejnosc).
 *
 * Nowy kamień: scripts/przygotuj-kamienie.mjs, potem wpis w KAMIENIE_KREATORA.
 * Nowa zawieszka: scripts/przygotuj-zawieszki.mjs, potem wpis w ZAWIESZKI.
 * Slugów nie zmieniaj po publikacji - są w linkach do projektów.
 */

/** Ile najwyżej sztuk: kamienie naturalne są drogie, więc jest ich około 20, a resztę dopełniają drobne kamyczki. */
export const LIMITY = {
  naszyjnik: { kamienie: 20, zawieszki: 5 },
  bransoletka: { kamienie: 8, zawieszki: 3 },
} as const;

/** Średnica kamienia i drobnego kamyczka w mm. Kamyczek jest spłaszczony, więc na nici zajmuje mniej. */
export const KAMIEN_MM = 6;
export const KAMYCZEK_MM = { srednica: 3.4, naNici: 2.6 };

/** Jedyny kamień bez limitu sztuk: perłami można wypełnić całą nić zamiast drobnych kamyczków. */
export const PERLA = "perla";

export type KamienKreatora = {
  slug: string;
  nazwa: string;
  zdjecie: string;
  /** kolor zastępczy, zanim wczyta się zdjęcie; także kolor kamienia na pasku */
  kolor: string;
  /** koralik inny niż kula (na razie tylko opal w kostkach) - bez kulistego cieniowania na podglądzie */
  kostka?: boolean;
  /** cena za sztukę w zł - na razie nieużywana, do uzupełnienia później */
  cena?: number;
};

const zdjecie = (slug: string) => `/kreator/kamienie/${slug}.webp`;

/** Kolejność = kolejność w palecie: od jasnych, przez ciepłe i różowe, po niebieskie, zielone i czarne. Nazwy jak w „Mocy kamieni”. */
export const KAMIENIE_KREATORA: KamienKreatora[] = [
  { slug: "perla", nazwa: "Perła", zdjecie: zdjecie("perla"), kolor: "#e9e6da" },
  { slug: "jaspis-dalmatynski", nazwa: "Jaspis dalmatyński", zdjecie: zdjecie("jaspis-dalmatynski"), kolor: "#cfbb9c" },
  { slug: "cytryn", nazwa: "Cytryn", zdjecie: zdjecie("cytryn"), kolor: "#e3bf6b" },
  { slug: "jaspis-krajobrazowy", nazwa: "Jaspis krajobrazowy", zdjecie: zdjecie("jaspis-krajobrazowy"), kolor: "#c08a45" },
  { slug: "tygrysie-oko", nazwa: "Tygrysie oko", zdjecie: zdjecie("tygrysie-oko"), kolor: "#8a5213" },
  { slug: "jaspis-czerwony", nazwa: "Jaspis czerwony", zdjecie: zdjecie("jaspis-czerwony"), kolor: "#bf3021" },
  { slug: "granat", nazwa: "Granat", zdjecie: zdjecie("granat"), kolor: "#6b1a2c" },
  { slug: "turmalin-rozowy", nazwa: "Turmalin różowy", zdjecie: zdjecie("turmalin-rozowy"), kolor: "#cf6f92" },
  { slug: "opal-rozowy", nazwa: "Opal różowy", zdjecie: zdjecie("opal-rozowy"), kolor: "#f0b9bf", kostka: true },
  { slug: "jaspis-cesarski", nazwa: "Jaspis cesarski", zdjecie: zdjecie("jaspis-cesarski"), kolor: "#a5309a" },
  { slug: "ametyst", nazwa: "Ametyst", zdjecie: zdjecie("ametyst"), kolor: "#57307a" },
  { slug: "lapis-lazuli", nazwa: "Lapis lazuli", zdjecie: zdjecie("lapis-lazuli"), kolor: "#1c339c" },
  { slug: "apatyt", nazwa: "Apatyt", zdjecie: zdjecie("apatyt"), kolor: "#1b6f8f" },
  { slug: "malachit", nazwa: "Malachit", zdjecie: zdjecie("malachit"), kolor: "#0f7048" },
  { slug: "serpentynit-antygoryt", nazwa: "Serpentynit - antygoryt", zdjecie: zdjecie("serpentynit-antygoryt"), kolor: "#5d7038" },
  { slug: "agat-indyjski", nazwa: "Agat indyjski", zdjecie: zdjecie("agat-indyjski"), kolor: "#7d7a45" },
  { slug: "lawa-wulkaniczna", nazwa: "Lawa wulkaniczna", zdjecie: zdjecie("lawa-wulkaniczna"), kolor: "#3a3a3c" },
];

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
  zdjecie: string;
  /** długość razem z kółkiem w mm */
  mm: number;
  /** szerokość / wysokość zdjęcia */
  proporcje: number;
  /** gdzie przechodzi nić: ułamek szerokości i wysokości zdjęcia */
  kolko: [number, number];
  /** grubość względem szerokości: owoce są pękate, półksiężyce płaskie */
  grubosc: number;
  /** kolor metalu kółka, na którym wisi */
  metal: "zloto" | "czern";
  /** cena za sztukę w zł - na razie nieużywana */
  cena?: number;
};

const zawieszka = (slug: string) => `/kreator/zawieszki/${slug}.webp`;

export const ZAWIESZKI: Zawieszka[] = [
  {
    slug: "truskawka",
    nazwa: "Truskawka",
    zdjecie: zawieszka("truskawka"),
    mm: 18,
    proporcje: 0.639,
    kolko: [0.514, 0.129],
    grubosc: 0.75,
    metal: "zloto",
  },
  {
    slug: "wisienki",
    nazwa: "Wisienki",
    zdjecie: zawieszka("wisienki"),
    mm: 21,
    proporcje: 0.706,
    kolko: [0.503, 0.091],
    grubosc: 0.5,
    metal: "zloto",
  },
  {
    slug: "cytrynka",
    nazwa: "Cytrynka",
    zdjecie: zawieszka("cytrynka"),
    mm: 19,
    proporcje: 0.611,
    kolko: [0.496, 0.095],
    grubosc: 0.8,
    metal: "zloto",
  },
  {
    slug: "pomarancza",
    nazwa: "Pomarańcza",
    zdjecie: zawieszka("pomarancza"),
    mm: 19,
    proporcje: 0.676,
    kolko: [0.463, 0.114],
    grubosc: 0.85,
    metal: "zloto",
  },
  {
    slug: "zloty-polksiezyc",
    nazwa: "Złoty półksiężyc",
    zdjecie: zawieszka("zloty-polksiezyc"),
    mm: 21,
    proporcje: 0.843,
    kolko: [0.499, 0.054],
    grubosc: 0.22,
    metal: "zloto",
  },
  {
    slug: "czarny-polksiezyc",
    nazwa: "Czarny półksiężyc",
    zdjecie: zawieszka("czarny-polksiezyc"),
    mm: 24,
    proporcje: 0.662,
    kolko: [0.535, 0.104],
    grubosc: 0.22,
    metal: "czern",
  },
];

/** Gotowe zestawy w sztukach na naszyjnik (dla bransoletki przeliczają się same). */
export const ZESTAWY: {
  nazwa: string;
  kamienie: Record<string, number>;
  kamyczki: string[];
  zawieszki: Record<string, number>;
  /** reszta nici z dużych pereł zamiast drobnych kamyczków */
  perly?: boolean;
}[] = [
  {
    nazwa: "Granat, perła i złoto",
    kamienie: { granat: 9, perla: 8, ametyst: 3 },
    kamyczki: ["zlote", "perlowe"],
    zawieszki: { "zloty-polksiezyc": 1 },
  },
  {
    nazwa: "Różowy z truskawką",
    kamienie: { "opal-rozowy": 7, "turmalin-rozowy": 6, perla: 7 },
    kamyczki: ["rozowe", "zlote"],
    zawieszki: { truskawka: 1 },
  },
  {
    nazwa: "Nocny półksiężyc",
    kamienie: { "lawa-wulkaniczna": 10, "lapis-lazuli": 10 },
    kamyczki: ["czarne", "srebrne"],
    zawieszki: { "czarny-polksiezyc": 1 },
  },
  {
    nazwa: "Cytrusy",
    kamienie: { cytryn: 10, perla: 6, "jaspis-czerwony": 4 },
    kamyczki: ["miodowe", "perlowe", "zlote"],
    zawieszki: { cytrynka: 1, pomarancza: 1 },
  },
  { nazwa: "Same perły", kamienie: {}, kamyczki: ["zlote", "perlowe"], zawieszki: {}, perly: true },
];
