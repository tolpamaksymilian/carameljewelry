import { Wizualizacja } from "@/components/kreator/Wizualizacja";
import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons";
import { doLinku, PROJEKT_DOMYSLNY, ulozKoraliki } from "@/lib/kreator";
import ui from "@/components/site/ui.module.css";
import styles from "./CreatorPromo.module.css";

/** Skrót do kreatora na stronie głównej - lekki podgląd bez ładowania całej aplikacji kreatora. */
export function CreatorPromo() {
  return (
    <section className={`${ui.section} ${styles.section}`} aria-labelledby="creator-promo-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>Kreator biżuterii</p>
        <h2 id="creator-promo-title" className={styles.title}>
          Zobacz swój pomysł, <em>zanim powstanie</em>
        </h2>
        <p className={styles.text}>
          Wybierz naszyjnik lub bransoletkę, dobierz długość, kamienie, kolory i zawieszki. Kreator od razu pokaże Ci własną kompozycję.
        </p>
        <Link href={`/kreator?${doLinku(PROJEKT_DOMYSLNY)}`} className={`${ui.pill} ${styles.cta}`}>
          Otwórz kreator
          <ArrowUpRightIcon />
        </Link>
        <ul className={styles.features} aria-label="Możliwości kreatora">
          <li>Podgląd na żywo</li>
          <li>Naszyjnik lub bransoletka</li>
          <li>Link do projektu</li>
        </ul>
      </div>

      <div className={styles.preview}>
        <p className={styles.caption}>Nocny półksiężyc</p>
        <Wizualizacja
          demo
          projekt={PROJEKT_DOMYSLNY}
          koraliki={ulozKoraliki(PROJEKT_DOMYSLNY)}
          tytul="Nocny półksiężyc"
          podpis="14 kamieni"
          opis="Nocny półksiężyc – naszyjnik z 7 kamieniami lawy wulkanicznej, 7 lapis-lazuli i zawieszką w kształcie półksiężyca."
        />
      </div>
    </section>
  );
}
