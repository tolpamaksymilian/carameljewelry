"use client";

import Link from "next/link";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowUpRightIcon } from "@/components/icons";
import type { Nastroj, Studio } from "@/components/kreator/studio";
import ui from "@/components/site/ui.module.css";
import { nbsp } from "@/lib/typografia";
import styles from "./CreatorPromo.module.css";

/** link - projekt zapisany jak w adresie kreatora (doLinku) */
export type Kompozycja = { nazwa: string; kolory: string[]; link: string };

const SWIATLO: Record<Nastroj, string> = { dzien: "Światło dnia", zlota: "Złota godzina", wieczor: "Wieczór" };
/** Starsza przeglądarka bez WebGL2: spokojny podgląd na manekinie. */
const Zapasowy = lazy(async () => {
  const [{ Wizualizacja }, { ulozKoraliki, zLinku, PROJEKT_DOMYSLNY }] = await Promise.all([
    import("@/components/kreator/Wizualizacja"),
    import("@/lib/kreator"),
  ]);
  return {
    default: function Zapasowy({ kompozycja }: { kompozycja: Kompozycja }) {
      const projekt = zLinku(kompozycja.link) ?? PROJEKT_DOMYSLNY;
      return <Wizualizacja demo projekt={projekt} koraliki={ulozKoraliki(projekt)} tytul={kompozycja.nazwa} podpis="" opis={`${kompozycja.nazwa} - naszyjnik na manekinie`} />;
    },
  };
});

export function ScenaKreatora({ kompozycje }: { kompozycje: Kompozycja[] }) {
  const [ktora, setKtora] = useState(0);
  const [nastroj, setNastroj] = useState<Nastroj>("wieczor");
  const [stan, setStan] = useState<"czeka" | "gotowe" | "brak">("czeka");
  const [leci, setLeci] = useState(false);
  const scenaRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const studio = useRef<Studio | null>(null);
  const kompozycja = kompozycje[ktora];
  const pierwsza = useRef(kompozycja.link);

  // studio pobiera się dopiero, gdy ktoś zbliża się do tej części strony
  useEffect(() => {
    const [box, canvas] = [scenaRef.current, canvasRef.current];
    if (!box || !canvas) return;
    let koniec = () => {};
    let zyje = true;
    const start = async () => {
      const [{ Studio }, { podepnijGesty }, { ulozKoraliki, zLinku }] = await Promise.all([
        import("@/components/kreator/studio"),
        import("@/components/kreator/gesty"),
        import("@/lib/kreator"),
      ]);
      const projekt = zLinku(pierwsza.current);
      if (!zyje || !projekt) return;
      const s = new Studio(canvas, { lot: setLeci, padl: () => setStan("brak") }, { ujecie: "powietrze", nastroj: "wieczor" });
      if (!s.dziala) {
        s.zniszcz();
        setStan("brak");
        return;
      }
      s.ustawWidoczna(false);
      const rozmiar = new ResizeObserver(() => {
        // na szerokim ekranie z lewej jest tekst, więc naszyjnik stoi po prawej
        const szeroko = getComputedStyle(box).getPropertyValue("--bok");
        s.ustawBok(Number(szeroko) || 0);
        s.ustawRozmiar(box.clientWidth, box.clientHeight, 0);
      });
      rozmiar.observe(box);
      const wKadrze = new IntersectionObserver(([e]) => s.ustawWidoczna(e.isIntersecting), { threshold: 0.2 });
      wKadrze.observe(box);
      const odczep = podepnijGesty(box, s, () => {});
      s.ustawDane({ projekt, koraliki: ulozKoraliki(projekt) });
      studio.current = s;
      setStan("gotowe");
      koniec = () => {
        rozmiar.disconnect();
        wKadrze.disconnect();
        odczep();
        s.zniszcz();
        studio.current = null;
      };
    };
    const blisko = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        blisko.disconnect();
        start().catch(() => zyje && setStan("brak"));
      },
      { rootMargin: "500px 0px" },
    );
    blisko.observe(box);
    return () => {
      zyje = false;
      blisko.disconnect();
      koniec();
    };
  }, []);

  const wybierz = async (i: number) => {
    setKtora(i);
    pierwsza.current = kompozycje[i].link;
    const { ulozKoraliki, zLinku } = await import("@/lib/kreator");
    const projekt = zLinku(pierwsza.current);
    if (projekt) studio.current?.ustawDane({ projekt, koraliki: ulozKoraliki(projekt) });
  };
  const oswietl = (n: Nastroj) => {
    setNastroj(n);
    studio.current?.ustawNastroj(n);
  };
  const lec = () => (leci ? studio.current?.ustawUjecie("powietrze") : studio.current?.lec("powietrze"));

  return (
    <section className={`${ui.section} ${styles.section}`} data-nastroj={nastroj} data-leci={leci || undefined} aria-labelledby="creator-promo-title">
      <div className={styles.copy}>
        <p className={styles.eyebrow}>Kreator biżuterii</p>
        <h2 id="creator-promo-title" className={styles.title}>
          Naszyjnik <em>po Twojemu</em>
        </h2>
        <p className={styles.text}>
          {nbsp("Obróć go, zmień światło i zobacz, jak kamienie wyglądają obok siebie. W kreatorze dobierzesz własne, a do tego długość i zawieszkę.")}
        </p>
      </div>

      <div
        ref={scenaRef}
        className={styles.scena}
        data-stan={stan}
        {...(stan !== "brak" && { role: "img", "aria-label": `${kompozycja.nazwa} - naszyjnik w trójwymiarowym studiu, można go obrócić` })}
      >
        {stan === "brak" ? (
          <Suspense>
            <Zapasowy kompozycja={kompozycja} />
          </Suspense>
        ) : (
          <canvas ref={canvasRef} />
        )}
      </div>

      <div className={styles.dol}>
        <div className={styles.kompozycje} role="group" aria-label="Kompozycja">
          {kompozycje.map((k, i) => (
            <button key={k.nazwa} type="button" aria-pressed={i === ktora} onClick={() => wybierz(i)}>
              <span className={styles.probki} aria-hidden="true">
                {k.kolory.map((kolor) => (
                  <i key={kolor} style={{ background: kolor }} />
                ))}
              </span>
              {nbsp(k.nazwa)}
            </button>
          ))}
        </div>
        <Link href={`/kreator?${kompozycja.link}`} className={`${ui.pill} ${styles.cta}`}>
          Zmień po swojemu <ArrowUpRightIcon />
        </Link>
      </div>

      {stan !== "brak" && (
        <div className={styles.swiatla}>
          <button type="button" className={styles.film} aria-pressed={leci} onClick={lec}>
            {leci ? "Zatrzymaj" : "Obejrzyj z bliska"}
          </button>
          <div role="group" aria-label="Światło">
            {(Object.keys(SWIATLO) as Nastroj[]).map((n) => (
              <button key={n} type="button" aria-label={SWIATLO[n]} title={SWIATLO[n]} aria-pressed={n === nastroj} onClick={() => oswietl(n)}>
                <i data-kolor={n} />
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
