import Link from "next/link";
import ui from "@/components/site/ui.module.css";
import { KAMIENIE_KREATORA } from "@/config/kreator-kamienie";
import { doLinku, odKamienia } from "@/lib/kreator";
import { nbsp } from "@/lib/typografia";
import styles from "./PierwszyKamien.module.css";

/** Kolejność na tacy: od jasnych, przez ciepłe, po niebieskie i czarne. */
const NA_TACY = [
  "perla", "jaspis-dalmatynski", "cytryn", "tygrysie-oko", "jaspis-cesarski", "jadeit-opal-pink",
  "granat", "ametyst", "lapis-lazuli", "apatyt", "serpentynit-antygoryt", "lawa-wulkaniczna",
];

/** Taca z prawdziwymi kamieniami: wskazany otwiera kreator z naszyjnikiem, który już go ma. */
export function PierwszyKamien() {
  const kamienie = NA_TACY.flatMap((slug) => KAMIENIE_KREATORA.find((k) => k.slug === slug) ?? []);
  return (
    <section className={`${ui.section} ${styles.section}`} aria-labelledby="pierwszy-kamien-title">
      <div className={styles.head} data-reveal>
        <h2 id="pierwszy-kamien-title" className={ui.cardTitle}>
          Zacznij od <em className={ui.accent}>jednego kamienia</em>
        </h2>
        <p className={ui.text}>{nbsp("Wskaż ten, który Ci się podoba. Kreator ułoży z nim pierwszy naszyjnik, a resztę zmienisz po swojemu.")}</p>
      </div>
      <ul className={styles.taca}>
        {kamienie.map((k, i) => (
          <li key={k.slug} data-reveal style={{ "--reveal-delay": `${(i % 6) * 0.05}s`, "--kolor": k.kolor } as React.CSSProperties}>
            <Link href={`/kreator?${doLinku(odKamienia(k.slug))}`} className={styles.kamien}>
              {/* zwykły <img>: statyczny eksport, gotowe wycinki kamieni z kreatora */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={k.zdjecie} alt="" loading="lazy" decoding="async" />
              <span>{nbsp(k.nazwa.replace(/ \(.*\)$/, ""))}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
