import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons";
import { Ikona } from "@/components/pielegnacja/Ikony";
import { SparkleField } from "@/components/site/Ornaments";
import ui from "@/components/site/ui.module.css";
import { PIELEGNACJA_HREF, ZASADY } from "@/lib/pielegnacja";
import { rich, t } from "@/lib/teksty";
import styles from "./Care.module.css";

/** Strona główna, na dole: pielęgnacja w skrócie - 8 ikon z rolki i link do pełnej strony. */
export function Care() {
  return (
    <section className={`${ui.section} ${styles.section}`} aria-labelledby="pielegnacja-title" data-reveal>
      <SparkleField
        items={[
          { left: "6%", top: "14%", size: 12, d: 0.9 },
          { left: "95%", top: "70%", size: 10, d: 2.2 },
        ]}
      />
      <div className={styles.head}>
        <p className={ui.eyebrow}>Pielęgnacja biżuterii</p>
        <h2 id="pielegnacja-title" className={ui.title}>
          {rich("glowna.pielegnacja.tytul")}
        </h2>
        <p className={`${ui.text} ${styles.lead}`}>{t("glowna.pielegnacja.tekst")}</p>
      </div>

      <ol className={styles.lista}>
        {ZASADY.map((z, i) => (
          <li key={z.id} className={styles.zasada} style={{ "--i": i } as React.CSSProperties}>
            <span className={styles.ikona}>
              <Ikona id={z.id} />
            </span>
            <span className={styles.tekst}>
              <span className={styles.etykieta}>{t(`${z.klucz}.etykieta`)}</span>
              <span className={styles.haslo}>{rich(`${z.klucz}.tytul`)}</span>
            </span>
          </li>
        ))}
      </ol>

      <Link href={PIELEGNACJA_HREF} className={ui.pill}>
        Zobacz, jak dbać o biżuterię
        <ArrowUpRightIcon />
      </Link>
    </section>
  );
}
