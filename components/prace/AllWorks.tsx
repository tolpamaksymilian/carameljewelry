"use client";

import { useState } from "react";
import { Lightbox } from "@/components/site/Lightbox";
import { Foto } from "@/components/site/Foto";
import ui from "@/components/site/ui.module.css";
import { nbsp } from "@/lib/typografia";
import { dlugiOpis, etykietaTypu, filtryZPracami, liczbaPrac, liczbaZdjec, pasujeDoFiltra, type FiltrPrac, type Praca } from "@/lib/prace-typy";
import styles from "./AllWorks.module.css";

/** Wszystkie moje prace pogrupowane po pracy: nazwa i skrócony opis, obok zdjęcia. Kliknięcie otwiera galerię z całym opisem. */
export function AllWorks({ prace, naglowek = true }: { prace: Praca[]; /** false = bez dużego tytułu (strona ma własny nagłówek). */ naglowek?: boolean }) {
  const [filter, setFilter] = useState<FiltrPrac>("wszystkie");
  const [gallery, setGallery] = useState<{ praca: Praca; index: number } | null>(null);
  const items = prace.filter((p) => pasujeDoFiltra(p, filter));
  const filtry = filtryZPracami(prace);

  return (
    <section id="wszystkie-prace" className={styles.section} aria-labelledby="wszystkie-prace-title">
      <div className={styles.head} data-reveal>
        <div>
          <p className={ui.eyebrow}>{liczbaPrac(prace.length)}</p>
          <h2 id="wszystkie-prace-title" className={naglowek ? ui.title : "visually-hidden"}>
            Wszystkie <em>moje prace</em>
          </h2>
        </div>
        <ul className={ui.filters} aria-label="Filtruj prace">
          {filtry.map((f) => (
            <li key={f.id}>
              <button type="button" className={ui.filter} aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>
                {f.label} <span className={styles.ile}>{f.ile}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>

      <ol className={styles.list}>
        {items.map((p) => (
          <li key={p.slug} id={p.slug} className={`${ui.card} ${styles.work}`}>
            <div className={styles.info}>
              <span className={ui.tag}>{etykietaTypu(p)}</span>
              <h3 className={styles.name}>{p.nazwa}</h3>
              <p className={styles.desc}>{nbsp(p.opis)}</p>
              {dlugiOpis(p, 120) && (
                <button type="button" className={styles.more} onClick={() => setGallery({ praca: p, index: 0 })} aria-label={`Cały opis: ${p.nazwa}`}>
                  Cały opis
                </button>
              )}
              <p className={styles.count}>{liczbaZdjec(p.zdjecia.length)}</p>
            </div>
            <ul className={`${styles.photos} ${p.zdjecia.length === 1 ? styles.single : ""}`}>
              {p.zdjecia.map((z, i) => (
                <li key={z.src}>
                  <button
                    type="button"
                    className={styles.open}
                    onClick={() => setGallery({ praca: p, index: i })}
                    aria-label={`${p.nazwa} - powiększ zdjęcie ${i + 1} z ${p.zdjecia.length}`}
                  >
                    <Foto zdjecie={z} ratio="4 / 5" sizes="(max-width: 600px) 46vw, (max-width: 820px) 24vw, 250px" />
                  </button>
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>

      <Lightbox
        title={gallery?.praca.nazwa ?? ""}
        subtitle={gallery ? etykietaTypu(gallery.praca) : undefined}
        description={gallery?.praca.opis}
        images={gallery?.praca.zdjecia ?? []}
        index={gallery?.index ?? null}
        onChange={(index) => setGallery((g) => (g ? { ...g, index } : g))}
        onClose={() => setGallery(null)}
      />
    </section>
  );
}
