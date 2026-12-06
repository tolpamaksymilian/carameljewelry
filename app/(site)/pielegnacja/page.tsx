import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRightIcon, InstagramIcon } from "@/components/icons";
import { Ikona } from "@/components/pielegnacja/Ikony";
import { Rolka, type Slajd } from "@/components/pielegnacja/Rolka";
import { JsonLd } from "@/components/site/JsonLd";
import { BeadCorners, BeadRow, SectionDivider, SparkleField } from "@/components/site/Ornaments";
import ui from "@/components/site/ui.module.css";
import { siteConfig } from "@/config/site";
import { PIELEGNACJA_HREF, ZASADY, ZDJECIE_KONIEC } from "@/lib/pielegnacja";
import { instrukcjaLd, meta, okruszkiLd } from "@/lib/seo";
import { czysty, rich, t } from "@/lib/teksty";
import styles from "./pielegnacja.module.css";

export const metadata: Metadata = meta({
  title: "Jak dbać o biżuterię z koralików i kamieni | Caramel Jewelry",
  description:
    "Pielęgnacja biżuterii z kamieni naturalnych i pereł: 8 prostych zasad, co wolno, czego unikać i jak czyścić biżuterię krok po kroku.",
  path: PIELEGNACJA_HREF,
});

const SLAJDY: Slajd[] = [
  ...ZASADY.map((z) => ({
    id: z.id,
    ikona: z.id,
    etykieta: t(`${z.klucz}.etykieta`),
    tytul: rich(`${z.klucz}.tytul`),
    zdjecie: z.zdjecie,
    alt: z.alt,
  })),
  {
    id: "koniec",
    ikona: "blask",
    etykieta: t("pielegnacja.koniec.nadtytul"),
    tytul: rich("pielegnacja.koniec.tytul"),
    zdjecie: ZDJECIE_KONIEC.zdjecie,
    alt: ZDJECIE_KONIEC.alt,
    bezRozdzialu: true,
  },
];

const TAK = [1, 2, 3, 4, 5].map((i) => t(`pielegnacja.tak${i}`)).filter(Boolean);
const NIE = [1, 2, 3, 4, 5].map((i) => t(`pielegnacja.nie${i}`)).filter(Boolean);
const KROKI = [1, 2, 3, 4].map((i) => ({ nr: `0${i}`, tytul: t(`pielegnacja.krok${i}.tytul`), tekst: t(`pielegnacja.krok${i}.tekst`) }));

const d = (s: number) => ({ "--delay": `${s}s` }) as React.CSSProperties;

export default function CarePage() {
  return (
    <div className={styles.page}>
      {/* ---------- Nagłówek ---------- */}
      <header className={styles.head}>
        <p className={`${ui.eyebrow} reveal`} style={d(0.05)}>
          Pielęgnacja biżuterii
        </p>
        <h1 className={`${ui.title} ${styles.title} reveal`} style={d(0.15)}>
          {rich("pielegnacja.tytul")}
        </h1>
        <BeadRow className={`${styles.beads} reveal`} />
        <p className={`${ui.text} ${styles.lead} reveal`} style={d(0.3)}>
          {t("pielegnacja.wstep")}
        </p>
        <div className={`${styles.headLinks} reveal`} style={d(0.4)}>
          <a href="#zasady" className={ui.pill}>
            8 zasad
          </a>
          <a href="#co-wolno" className={`${ui.pill} ${ui.pillOutline}`}>
            Co wolno, a czego nie
          </a>
          <a href="#krok-po-kroku" className={`${ui.pill} ${ui.pillOutline}`}>
            Krok po kroku
          </a>
        </div>
      </header>

      {/* ---------- Rolka ---------- */}
      <section className={`${ui.card} ${styles.rolka}`} aria-labelledby="rolka-title" data-reveal>
        <BeadCorners corners={["tr", "bl"]} />
        <Rolka
          slajdy={SLAJDY}
          naglowek={
            <div className={styles.rolkaHead}>
              <p className={ui.eyebrow}>Rolka</p>
              <h2 id="rolka-title" className={`${ui.title} ${styles.h2}`}>
                {rich("pielegnacja.rolka.tytul")}
              </h2>
              <p className={ui.text}>{t("pielegnacja.rolka.tekst")}</p>
            </div>
          }
        />
      </section>

      {/* ---------- 8 zasad ---------- */}
      <section id="zasady" className={styles.zasady} aria-labelledby="zasady-title">
        <div className={styles.sectionHead} data-reveal>
          <p className={ui.eyebrow}>Osiem zasad</p>
          <h2 id="zasady-title" className={ui.title}>
            Dzięki nim <em>dłużej lśni</em>
          </h2>
        </div>
        <ol className={styles.zasadyLista}>
          {ZASADY.map((z, i) => (
            <li
              key={z.id}
              className={`${ui.card} ${styles.zasada}`}
              data-reveal
              style={{ "--reveal-delay": `${(i % 4) * 0.07}s` } as React.CSSProperties}
            >
              <span className={styles.zasadaIkona}>
                <Ikona id={z.id} />
              </span>
              <span className={styles.zasadaNr} aria-hidden="true">
                {String(z.nr).padStart(2, "0")}
              </span>
              <p className={styles.zasadaEtykieta}>{t(`${z.klucz}.etykieta`)}</p>
              <h3 className={styles.zasadaTytul}>{rich(`${z.klucz}.tytul`)}</h3>
              <p className={styles.zasadaOpis}>{t(`${z.klucz}.opis`)}</p>
            </li>
          ))}
        </ol>
      </section>

      <SectionDivider pull />

      {/* ---------- Co wolno / czego unikać ---------- */}
      <section id="co-wolno" className={styles.takNie} aria-label="Co wolno, a czego unikać">
        <div className={`${ui.card} ${styles.lista} ${styles.listaTak}`} data-reveal>
          <SparkleField items={[{ left: "90%", top: "14%", size: 12, d: 0.8 }]} />
          <h2 className={`${ui.cardTitle} ${styles.listaTytul}`}>
            <span className={`${styles.znak} ${styles.znakTak}`}>
              <Ikona id="tak" />
            </span>
            <span>{rich("pielegnacja.tak.tytul")}</span>
          </h2>
          <ul>
            {TAK.map((x) => (
              <li key={x}>
                <Ikona id="tak" className={styles.punktTak} />
                <span>{x}</span>
              </li>
            ))}
          </ul>
        </div>
        <div
          className={`${ui.card} ${styles.lista} ${styles.listaNie}`}
          data-reveal
          style={{ "--reveal-delay": "0.1s" } as React.CSSProperties}
        >
          <h2 className={`${ui.cardTitle} ${styles.listaTytul}`}>
            <span className={`${styles.znak} ${styles.znakNie}`}>
              <Ikona id="nie" />
            </span>
            <span>{rich("pielegnacja.nie.tytul")}</span>
          </h2>
          <ul>
            {NIE.map((x) => (
              <li key={x}>
                <Ikona id="nie" className={styles.punktNie} />
                <span>{x}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ---------- Krok po kroku ---------- */}
      <section id="krok-po-kroku" className={styles.kroki} aria-labelledby="kroki-title">
        <div className={styles.sectionHead} data-reveal>
          <p className={ui.eyebrow}>Krok po kroku</p>
          <h2 id="kroki-title" className={ui.title}>
            {rich("pielegnacja.kroki.tytul")}
          </h2>
        </div>
        <ol className={styles.krokiLista}>
          {KROKI.map((k, i) => (
            <li key={k.nr} className={styles.krok} data-reveal style={{ "--reveal-delay": `${i * 0.1}s` } as React.CSSProperties}>
              <span className={styles.krokNr} aria-hidden="true">
                {k.nr}
              </span>
              <h3 className={styles.krokTytul}>{k.tytul}</h3>
              <p className={styles.krokTekst}>{k.tekst}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* ---------- Kamienie ---------- */}
      <section className={`${ui.card} ${styles.kamienie}`} aria-labelledby="kamienie-title" data-reveal>
        <BeadCorners corners={["tl"]} />
        <span className={`${ui.copperIcon} ${styles.kamienieIkona}`}>
          <Ikona id="na-co-dzien" />
        </span>
        <div className={styles.kamienieTekst}>
          <h2 id="kamienie-title" className={ui.cardTitle}>
            {rich("pielegnacja.kamienie.tytul")}
          </h2>
          <p className={ui.text}>{t("pielegnacja.kamienie.tekst")}</p>
        </div>
        <Link href="/moc-kamieni" className={`${ui.pill} ${ui.pillOutline}`}>
          Zobacz kamienie
          <ArrowUpRightIcon />
        </Link>
      </section>

      {/* ---------- Kontakt ---------- */}
      <section className={styles.cta} aria-labelledby="cta-title" data-reveal>
        <h2 id="cta-title" className={styles.ctaTitle}>
          {rich("pielegnacja.cta.tytul")}
        </h2>
        <p className={ui.text}>{t("pielegnacja.cta.tekst")}</p>
        <div className={styles.headLinks}>
          <Link href="/kontakt" className={ui.pill}>
            Napisz do mnie
            <ArrowUpRightIcon />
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
            ["Pielęgnacja biżuterii", PIELEGNACJA_HREF],
          ]),
          instrukcjaLd({
            nazwa: czysty("pielegnacja.tytul"),
            opis: czysty("pielegnacja.wstep"),
            path: PIELEGNACJA_HREF,
            kroki: ZASADY.map((z) => ({ nazwa: czysty(`${z.klucz}.tytul`), tekst: czysty(`${z.klucz}.opis`) })),
          }),
        ]}
      />
    </div>
  );
}
