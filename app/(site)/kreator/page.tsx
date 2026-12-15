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
        <p className={ui.eyebrow}>Kreator</p>
        <h1 className={ui.title}>
          Skomponuj <em>swoją</em> biżuterię
        </h1>
        <div className={styles.leads}>
          <p className={`${ui.text} ${styles.lead}`}>
            {nbsp("Wybierz kamienie, drobne kamyczki i zawieszki. Skomponuj swój naszyjnik albo bransoletkę, a ja zrobię je dla Ciebie.")}
          </p>
          <p className={`${ui.text} ${styles.lead}`}>
            {nbsp(
              "Wygląd jest tylko orientacyjny i gotowa biżuteria może się różnić. Koralików mam tak dużo, że nie wszystkie są w kreatorze.",
            )}
          </p>
        </div>
      </header>
      <Kreator />
    </div>
  );
}
