import Link from "next/link";
import { ArrowUpRightIcon } from "@/components/icons";
import { Foto } from "@/components/site/Foto";
import { BeadCorners } from "@/components/site/Ornaments";
import ui from "@/components/site/ui.module.css";
import { PRACOWNIA } from "@/lib/prace";
import { rich, t } from "@/lib/teksty";
import styles from "./Workshop.module.css";

const KROKI = [
  { nr: "01", klucz: "pracownia.krok1.tytul", zdjecie: PRACOWNIA.uklad },
  { nr: "02", klucz: "pracownia.krok2.tytul", zdjecie: PRACOWNIA.nawlekanie },
  { nr: "03", klucz: "pracownia.krok3.tytul", zdjecie: PRACOWNIA.zapiecia },
  { nr: "04", klucz: "pracownia.krok4.tytul", zdjecie: PRACOWNIA.pakowanie },
];

/** Strona główna: „Moja pracownia” - jak powstaje biżuteria, link do /pracownia (osobno od „Moich prac”). */
export function Workshop() {
  return (
    <section className={`${ui.section} ${ui.card} ${styles.section}`} aria-labelledby="pracownia-glowna-title" data-reveal>
      <BeadCorners corners={["tr", "bl"]} />
      <div className={styles.text}>
        <p className={ui.eyebrow}>Moja pracownia</p>
        <h2 id="pracownia-glowna-title" className={ui.title}>
          {rich("glowna.pracownia.tytul")}
        </h2>
        <p className={ui.text}>{t("glowna.pracownia.tekst")}</p>
        <Link href="/pracownia" className={ui.pill}>
          Zajrzyj do pracowni
          <ArrowUpRightIcon />
        </Link>
      </div>
      <ol className={styles.steps}>
        {KROKI.map((k) => (
          <li key={k.nr} className={styles.step}>
            <Foto zdjecie={k.zdjecie} ratio="1 / 1" sizes="(max-width: 720px) 44vw, 220px" />
            <span className={styles.stepLabel}>
              <span className={styles.nr} aria-hidden="true">
                {k.nr}
              </span>
              {t(k.klucz)}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
