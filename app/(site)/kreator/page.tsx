import type { Metadata } from "next";
import { Kreator } from "@/components/kreator/Kreator";
import ui from "@/components/site/ui.module.css";
import { nbsp } from "@/lib/typografia";
import styles from "./kreator.module.css";

/** Kreator biżuterii - wersja robocza: bez linku w menu, poza mapą strony (noindex). */
export const metadata: Metadata = {
  title: { absolute: "Skomponuj swoją biżuterię | Caramel Jewelry" },
  description: "Wybierz kamienie i ich udział, a obok zobaczysz swój naszyjnik albo bransoletkę.",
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
        <p className={`${ui.text} ${styles.lead}`}>
          {nbsp("Wybierz kamienie i zdecyduj, ile ma być każdego z nich. Skomponuj swój naszyjnik albo bransoletkę, a ja zrobię je dla Ciebie.")}
        </p>
      </header>
      <Kreator />
    </div>
  );
}
