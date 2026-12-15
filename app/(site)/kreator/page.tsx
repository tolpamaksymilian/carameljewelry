import type { Metadata } from "next";
import { Kreator } from "@/components/kreator/Kreator";
import ui from "@/components/site/ui.module.css";
import { nbsp } from "@/lib/typografia";
import styles from "./kreator.module.css";

/** Kreator biżuterii. Do czasu decyzji o indeksowaniu pozostaje poza wynikami wyszukiwania. */
export const metadata: Metadata = {
  title: { absolute: "Skomponuj swoją biżuterię | Caramel Jewelry" },
  description: "Wybierz kamienie, kamyczki i zawieszki, a obok zobaczysz swój naszyjnik albo bransoletkę.",
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
};

export default function KreatorPage() {
  return (
    <div className={styles.page}>
      <header className={styles.head}>
        <div className={styles.heading}>
          <p className={ui.eyebrow}>Kreator</p>
          <h1 className={ui.title}>
            Skomponuj <em>swoją</em> biżuterię
          </h1>
        </div>
        <div className={styles.leads}>
          <p className={`${ui.text} ${styles.lead}`}>
            {nbsp("Wybierz naszyjnik lub bransoletkę, ustaw długość i dobierz kamienie. Gdy kompozycja Ci się spodoba, wyślij mi projekt do niezobowiązującej wyceny.")}
          </p>
          <p className={`${ui.text} ${styles.lead}`}>
            {nbsp(
              "Każdy naturalny kamień ma własny odcień i rysunek, dlatego gotowa biżuteria może się nieco różnić od podglądu.",
            )}
          </p>
        </div>
      </header>
      <Kreator />
    </div>
  );
}
