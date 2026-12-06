import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon, InstagramIcon } from "@/components/icons";
import { AllWorks } from "@/components/pracownia/AllWorks";
import { JsonLd } from "@/components/site/JsonLd";
import { BeadRow, SectionDivider } from "@/components/site/Ornaments";
import ui from "@/components/site/ui.module.css";
import { siteConfig } from "@/config/site";
import { PRACE } from "@/lib/prace";
import { listaPracLd, meta, okruszkiLd } from "@/lib/seo";
import { rich, t } from "@/lib/teksty";
import styles from "./prace.module.css";

export const metadata: Metadata = meta({
  title: "Moje prace - naszyjniki, bransoletki i zestawy | Caramel Jewelry",
  description:
    "Galeria moich prac: ręcznie nawlekane naszyjniki, bransoletki i zestawy z koralików i kamieni naturalnych - każda praca na kilku zdjęciach.",
  path: "/prace",
});

const d = (s: number) => ({ "--delay": `${s}s` }) as React.CSSProperties;

export default function WorksPage() {
  return (
    <div className={styles.page}>
      {/* ---------- Nagłówek ---------- */}
      <header className={styles.head}>
        <p className={`${ui.eyebrow} reveal`} style={d(0.05)}>
          Moje prace
        </p>
        <h1 className={`${ui.title} ${styles.title} reveal`} style={d(0.15)}>
          {rich("prace.tytul")}
        </h1>
        <BeadRow className={`${styles.beads} reveal`} />
        <p className={`${ui.text} ${styles.lead} reveal`} style={d(0.3)}>
          {t("prace.wstep")}
        </p>
      </header>

      {/* ---------- Galeria ---------- */}
      <AllWorks prace={PRACE} naglowek={false} />

      <SectionDivider pull />

      {/* ---------- Kontakt ---------- */}
      <section className={styles.cta} aria-labelledby="cta-title" data-reveal>
        <h2 id="cta-title" className={styles.ctaTitle}>
          {rich("prace.cta.tytul")}
        </h2>
        <p className={ui.text}>{t("prace.cta.tekst")}</p>
        <div className={styles.links}>
          <Link href="/kontakt" className={ui.pill}>
            Napisz do mnie
            <ArrowUpRightIcon />
          </Link>
          <Link href="/pracownia" className={`${ui.pill} ${ui.pillOutline}`}>
            Zajrzyj do mojej pracowni
          </Link>
          <a href={siteConfig.social.instagram} target="_blank" rel="noopener noreferrer" className={`${ui.pill} ${ui.pillOutline}`}>
            <InstagramIcon />
            {siteConfig.social.instagramHandle}
            <span className="visually-hidden"> (otwiera się w nowej karcie)</span>
          </a>
        </div>
      </section>

      <JsonLd
        data={[
          okruszkiLd([
            ["Start", "/"],
            ["Moje prace", "/prace"],
          ]),
          listaPracLd(PRACE, { nazwa: "Wszystkie moje prace", path: "/prace" }),
        ]}
      />
    </div>
  );
}
