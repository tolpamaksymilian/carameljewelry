import type { Koralik, Projekt } from "@/lib/kreator";
import { obrazki, ogranicz } from "./koraliki";

/** Wspólna część obu podglądów (manekin.ts i kartka.ts): płótno, pętla animacji i pojawianie się nowych koralików. */

export const STOPIEN = Math.PI / 180;

export type Dane = { projekt: Projekt; koraliki: Koralik[] };
type Uklad = { miejsca: { x: number; y: number }[]; zawieszki: { slug: string; x: number; y: number }[] };

export abstract class Scena {
  protected ctx: CanvasRenderingContext2D;
  protected w = 0;
  protected h = 0;
  protected dpr = 1;
  /** miejsce u dołu zajęte przez przyciski (px) */
  protected dol = 0;
  protected dane: Dane | null = null;
  protected mini = false;
  protected zyje = true;
  protected bezRuchu = window.matchMedia("(prefers-reduced-motion: reduce)");
  protected obrazki: ReturnType<typeof obrazki>["obrazki"];
  private odczep: () => void;
  /** koraliki i zawieszki, które właśnie się pojawiły (klucz → kiedy) */
  private nowe = new Map<string, number>();
  private klatka = 0;
  private poprzednio = 0;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("brak canvas 2d");
    this.ctx = ctx;
    const o = obrazki(() => this.odswiez());
    this.obrazki = o.obrazki;
    this.odczep = o.odczep;
  }

  /** Rysuje jedną klatkę. Zwraca true, gdy coś jest jeszcze w trakcie pojawiania się. */
  protected abstract rysuj(t: number): boolean;
  /** Przybliża kamerę do celu (ile: ułamek drogi). Zwraca true, gdy jeszcze jedzie. */
  protected abstract przesun(dt: number, ile: number): boolean;
  /** Przelicza ułożenie; zwraca poprzednie i nowe, żeby było wiadomo, co się pojawiło. */
  protected abstract noweDane(dane: Dane, stare: Dane | null): { bylo: Uklad | null; jest: Uklad };
  protected abstract poZmianieRozmiaru(): void;
  abstract przeciagnij(dx: number, dy: number): void;
  abstract przybliz(razy: number): void;
  /** Po puszczeniu palca albo myszy (prędkość w px na ms). */
  abstract pusc(predkosc: number): void;

  zniszcz() {
    this.zyje = false;
    this.odczep();
    cancelAnimationFrame(this.klatka);
  }

  ustawRozmiar(w: number, h: number, dol: number) {
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
    Object.assign(this, { w, h, dpr, dol });
    const [cw, ch] = [Math.round(w * dpr), Math.round(h * dpr)];
    if (this.canvas.width !== cw || this.canvas.height !== ch) {
      this.canvas.width = cw;
      this.canvas.height = ch;
    }
    if (!this.mini) this.poZmianieRozmiaru();
    // od razu, w tej samej klatce - inaczej przy zmianie wysokości płótno mignie
    this.rysuj(performance.now());
    this.odswiez();
  }

  ustawDane(dane: Dane) {
    const stare = this.dane;
    const { bylo, jest } = this.noweDane(dane, stare);
    const t = performance.now();
    this.nowe.clear();
    if (stare && bylo && stare.projekt.typ === dane.projekt.typ && stare.projekt.dlugosc === dane.projekt.dlugosc) {
      // zostaje bez animacji to, co ma w pobliżu taki sam koralik jak poprzednio
      const przedtem = stare.koraliki.map((k, i) => ({ ...k, ...bylo.miejsca[i] }));
      dane.koraliki.forEach((k, i) => {
        const { x, y } = jest.miejsca[i];
        const blisko = k.drobny ? 3.2 : 1.6;
        if (!przedtem.some((b) => b.drobny === k.drobny && b.slug === k.slug && Math.hypot(b.x - x, b.y - y) < blisko))
          this.nowe.set(`k${i}`, t);
      });
      jest.zawieszki.forEach((z, i) => {
        if (!bylo.zawieszki.some((b) => b.slug === z.slug && Math.hypot(b.x - z.x, b.y - z.y) < 3)) this.nowe.set(`z${i}`, t);
      });
    }
    this.dane = dane;
    this.odswiez();
  }

  /** Zwinięty podgląd: mała miniatura bez zbliżenia. */
  ustawMini(mini: boolean) {
    if (mini === this.mini) return;
    this.mini = mini;
    this.odswiez();
  }

  protected czysc() {
    const { ctx } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.clearRect(0, 0, this.w, this.h);
    ctx.imageSmoothingQuality = "high";
    ctx.lineJoin = ctx.lineCap = "round";
  }

  /** Funkcja, która dla klucza koralika daje 0-1: jak daleko jest jego pojawianie się (1 = już stoi). */
  protected postepy(t: number) {
    let trwa = false;
    const postep = (klucz: string) => {
      const od = this.nowe.get(klucz);
      if (od === undefined || this.bezRuchu.matches) return 1;
      const e = ogranicz((t - od) / 340, 0, 1);
      if (e < 1) trwa = true;
      else this.nowe.delete(klucz);
      return 1 - (1 - e) ** 3;
    };
    return Object.assign(postep, { trwa: () => trwa });
  }

  protected odswiez() {
    if (this.klatka || !this.zyje) return;
    this.poprzednio = performance.now();
    this.klatka = requestAnimationFrame((t) => this.krok(t));
  }

  private krok(t: number) {
    this.klatka = 0;
    const dt = ogranicz((t - this.poprzednio) / 1000, 0, 0.05);
    const ruch = this.przesun(dt, this.bezRuchu.matches ? 1 : 1 - Math.exp(-dt * 6));
    const podmiany = this.rysuj(t);
    if (ruch || podmiany) {
      this.poprzednio = t;
      this.klatka = requestAnimationFrame((n) => this.krok(n));
    }
  }
}
