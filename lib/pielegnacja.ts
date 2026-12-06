import type { IkonaPielegnacji } from "@/components/pielegnacja/Ikony";
import { ZDJECIA_PIELEGNACJI, type ZdjeciePielegnacji } from "./pielegnacja-zdjecia.generated";

/**
 * Pielęgnacja biżuterii - zasady z rolki autorki („03_GOTOWE_FILMY/Pielegnacja”).
 * Teksty edytuje się w panelu /admin → Teksty → Pielęgnacja (klucze „pielegnacja.zasadaN.*”).
 * Tu są tylko ikony, kadry z rolki i kolejność.
 */
export type Zasada = {
  nr: number;
  id: IkonaPielegnacji;
  /** Klucz tekstów, np. „pielegnacja.zasada1”. */
  klucz: string;
  zdjecie: ZdjeciePielegnacji;
  /** Opis kadru dla czytników ekranu. */
  alt: string;
};

const z = (nr: number, id: IkonaPielegnacji, alt: string): Zasada => ({
  nr,
  id,
  klucz: `pielegnacja.zasada${nr}`,
  zdjecie: ZDJECIA_PIELEGNACJI[id],
  alt,
});

export const ZASADY: Zasada[] = [
  z(1, "prysznic", "Czarny naszyjnik z perłami i bransoletka na drewnianej tacce"),
  z(2, "plaza", "Bransoletka z zielonych i różowych kamieni na papierowym kubku"),
  z(3, "na-co-dzien", "Kolorowy naszyjnik ze złotym półksiężycem na drewnie"),
  z(4, "kosmetyki", "Delikatny naszyjnik z zawieszką na drewnianej tacce"),
  z(5, "trening", "Bransoletka z kamieni na nadgarstku"),
  z(6, "sen", "Naszyjnik z pereł i koralików na drewnianej tacce"),
  z(7, "regulacja", "Dłoń trzymająca kilka bransoletek z kamieni"),
  z(8, "pudelko", "Perłowe naszyjniki z zawieszkami-truskawkami na talerzyku"),
];

/** Kadr na ostatni slajd rolki („Dzięki temu dłużej lśni”). */
export const ZDJECIE_KONIEC = { zdjecie: ZDJECIA_PIELEGNACJI.wstep, alt: "Czarny naszyjnik z perłami na kryształowym kieliszku" };

export const PIELEGNACJA_HREF = "/pielegnacja";
