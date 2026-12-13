/**
 * Kamienie do kreatora (/kreator). Na razie w pliku - układ pól jest taki, żeby dało się je przenieść
 * jeden do jednego do tabeli w Supabase (slug = klucz, kolejność listy = kolumna kolejnosc).
 *
 * Nowy kamień: zdjęcie przygotuje scripts/przygotuj-kamienie.mjs, potem dopisz go do KAMIENIE_KREATORA.
 */
export type KamienKreatora = {
  /** stały identyfikator: nazwa pliku zdjęcia i parametr w linku - nie zmieniaj po publikacji */
  slug: string;
  nazwa: string;
  zdjecie: string;
  /** kolor zastępczy, zanim wczyta się zdjęcie; także kolor kamienia na pasku udziałów */
  kolor: string;
  /** koralik inny niż kula (na razie tylko opal w kostkach) - bez kulistego cieniowania na podglądzie */
  kostka?: boolean;
  /** cena za sztukę w zł dla średnicy w mm, np. { 6: 2, 8: 3 } - na razie nieużywana, do uzupełnienia później */
  cena?: Partial<Record<number, number>>;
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

/** Wypełnienie: koraliki, które wchodzą na miejsce brakujących procentów. */
export const KRYSZTAL: KamienKreatora = { slug: "krysztal", nazwa: "Kryształ", zdjecie: zdjecie("krysztal"), kolor: "#d5dcdf" };

/** Gotowe zestawy (udziały w %, razem najwyżej 100). */
export const ZESTAWY: { nazwa: string; procenty: Record<string, number> }[] = [
  { nazwa: "Lawa, lapis i perła", procenty: { "lawa-wulkaniczna": 60, "lapis-lazuli": 10, perla: 15 } },
  { nazwa: "Opal, turmalin i perła", procenty: { "opal-rozowy": 35, "turmalin-rozowy": 25, perla: 40 } },
  { nazwa: "Tygrysie oko z lawą", procenty: { "tygrysie-oko": 50, "lawa-wulkaniczna": 50 } },
  { nazwa: "Ametyst w krysztale", procenty: { ametyst: 40 } },
];
