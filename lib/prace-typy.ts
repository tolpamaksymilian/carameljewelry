/** Typy i drobne funkcje dla prac - bez danych, bezpieczne dla komponentów klienckich. */

export type TypPracy = "naszyjnik" | "bransoletka" | "zestaw";

export type Zdjecie = {
  /** Domyślny plik (średni rozmiar). */
  src: string;
  /** Wszystkie rozmiary: „…-480.webp 360w, …-800.webp 600w, …”. */
  srcset: string;
  alt: string;
  /** Wymiary największej wersji - do proporcji (zero przeskoków układu). */
  w: number;
  h: number;
  /** Rozmyty podgląd (base64). */
  blur: string;
  /** Kadrowanie w ramce (object-position), domyślnie środek. */
  pozycja?: string;
};

export type Praca = {
  slug: string;
  nazwa: string;
  typ: TypPracy;
  /** Podpis typu na karcie, gdy inny niż domyślny (np. „Kolekcja bransoletek”). */
  typEtykieta?: string;
  opis: string;
  okladka: Zdjecie;
  zdjecia: Zdjecie[];
  /** true = nazwa robocza, do potwierdzenia. */
  nazwaRobocza: boolean;
};

export const TYP_ETYKIETA: Record<TypPracy, string> = {
  naszyjnik: "Naszyjnik",
  bransoletka: "Bransoletka",
  zestaw: "Zestaw: naszyjnik i bransoletka",
};

/** Opis dłuższy niż kilka linijek na karcie - wtedy pojawia się przycisk „Cały opis”. */
export const dlugiOpis = (p: Praca, znaki: number) => p.opis.length > znaki;

export const etykietaTypu = (p: Praca) => p.typEtykieta ?? TYP_ETYKIETA[p.typ];

/** „2 zdjęcia”, „5 zdjęć” - polska odmiana. */
export function liczbaZdjec(n: number) {
  const d = n % 10;
  const dd = n % 100;
  if (n === 1) return "1 zdjęcie";
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return `${n} zdjęcia`;
  return `${n} zdjęć`;
}

/** „3 prace”, „16 prac”. */
export function liczbaPrac(n: number) {
  const d = n % 10;
  const dd = n % 100;
  if (n === 1) return "1 praca";
  if (d >= 2 && d <= 4 && (dd < 12 || dd > 14)) return `${n} prace`;
  return `${n} prac`;
}

/**
 * Filtry prac - rozłączne: zestaw (naszyjnik + bransoletka na zdjęciu) jest tylko w „Zestawach”,
 * a w „Naszyjnikach” i „Bransoletkach” są wyłącznie pojedyncze naszyjniki i bransoletki.
 */
export type FiltrPrac = "wszystkie" | TypPracy;

export const FILTRY_PRAC: { id: FiltrPrac; label: string }[] = [
  { id: "wszystkie", label: "Wszystkie" },
  { id: "naszyjnik", label: "Naszyjniki" },
  { id: "bransoletka", label: "Bransoletki" },
  { id: "zestaw", label: "Zestawy" },
];

export const pasujeDoFiltra = (p: Praca, f: FiltrPrac) => f === "wszystkie" || p.typ === f;

/** Filtry, w których jest choć jedna praca (pusty filtr się nie pokazuje). */
export const filtryZPracami = (prace: Praca[]) =>
  FILTRY_PRAC.map((f) => ({ ...f, ile: prace.filter((p) => pasujeDoFiltra(p, f.id)).length })).filter((f) => f.ile > 0);
