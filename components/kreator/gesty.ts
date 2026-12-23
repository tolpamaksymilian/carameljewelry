import type { Kartka } from "./kartka";
import type { Manekin } from "./manekin";
import { Studio, type Wskazany } from "./studio";

/**
 * Jeden palec albo mysz obraca, dwa palce przybliżają. W studiu 3D dotknięcie kamienia pokazuje jego nazwę,
 * a podwójne podjeżdża do niego z bliska.
 */
export function podepnijGesty(
  el: HTMLElement,
  scena: Studio | Manekin | Kartka,
  naPoczatku: () => void,
  naWskazanie?: (w: Wskazany) => void,
) {
  const palce = new Map<number, { x: number; y: number }>();
  let rozstaw = 0;
  let predkosc = 0;
  let ostatnio = 0;
  let droga = 0;
  let poprzedniKlik = 0;
  let klatka = 0;
  let znika = 0;
  const studio = scena instanceof Studio ? scena : null;
  const odleglosc = () => {
    const [a, b] = [...palce.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const pod = (e: PointerEvent) => {
    const r = el.getBoundingClientRect();
    return studio?.wskaz(e.clientX - r.left, e.clientY - r.top) ?? null;
  };
  const start = (e: PointerEvent) => {
    if (e.button !== 0) return;
    palce.set(e.pointerId, { x: e.clientX, y: e.clientY });
    el.setPointerCapture(e.pointerId);
    if (palce.size === 2) rozstaw = odleglosc();
    predkosc = 0;
    droga = palce.size === 1 ? 0 : 99;
    ostatnio = e.timeStamp;
    if (e.pointerType === "mouse") e.preventDefault(); // bez zaznaczania tekstu
  };
  const ruch = (e: PointerEvent) => {
    const p = palce.get(e.pointerId);
    if (!p) {
      // mysz nad koralikiem: jego nazwa
      if (studio && naWskazanie && e.pointerType === "mouse" && !klatka)
        klatka = requestAnimationFrame(() => {
          klatka = 0;
          naWskazanie(pod(e));
        });
      return;
    }
    const [dx, dy] = [e.clientX - p.x, e.clientY - p.y];
    p.x = e.clientX;
    p.y = e.clientY;
    droga += Math.abs(dx) + Math.abs(dy);
    if (palce.size === 2) {
      const teraz = odleglosc();
      if (rozstaw > 0) scena.przybliz(teraz / rozstaw);
      rozstaw = teraz;
    } else if (palce.size === 1 && (dx || dy)) {
      // drobne drgnięcie palca przy dotknięciu to jeszcze nie przeciąganie
      if (studio && droga < 5) return;
      // tam, gdzie dotyk w pionie przewija stronę, ruch w górę i w dół zostaje dla myszy
      scena.przeciagnij(dx, e.pointerType === "touch" && getComputedStyle(el).touchAction !== "none" ? 0 : dy);
      predkosc = predkosc * 0.6 + (dx / Math.max(1, e.timeStamp - ostatnio)) * 0.4;
      ostatnio = e.timeStamp;
      naWskazanie?.(null);
    }
    naPoczatku();
  };
  const koniec = (e: PointerEvent) => {
    if (!palce.delete(e.pointerId)) return;
    if (!palce.size && e.type === "pointerup") {
      if (droga < 5 && studio) {
        const trafiony = pod(e);
        if (e.timeStamp - poprzedniKlik < 350) {
          naWskazanie?.(null);
          if (trafiony && trafiony.numer >= 0) studio.podjedz(trafiony.numer);
          else studio.wyjsciowy();
          poprzedniKlik = 0;
        } else {
          poprzedniKlik = e.timeStamp;
          naWskazanie?.(trafiony);
          window.clearTimeout(znika);
          if (trafiony && e.pointerType !== "mouse") znika = window.setTimeout(() => naWskazanie?.(null), 2600);
        }
      } else if (e.timeStamp - ostatnio < 80) scena.pusc(predkosc);
    }
    predkosc = 0;
  };
  const wyszla = () => naWskazanie?.(null);
  // kółko myszy przewija stronę; przybliża na całym ekranie albo z klawiszem Ctrl (tak działa też gładzik)
  const kolko = (e: WheelEvent) => {
    if (!e.ctrlKey && getComputedStyle(el).touchAction !== "none") return;
    e.preventDefault();
    scena.przybliz(Math.exp(-Math.max(-60, Math.min(60, e.deltaY)) * (e.ctrlKey ? 0.01 : 0.004)));
    naWskazanie?.(null);
  };
  el.addEventListener("pointerdown", start);
  el.addEventListener("pointermove", ruch);
  el.addEventListener("pointerup", koniec);
  el.addEventListener("pointercancel", koniec);
  el.addEventListener("pointerleave", wyszla);
  el.addEventListener("wheel", kolko, { passive: false });
  return () => {
    cancelAnimationFrame(klatka);
    window.clearTimeout(znika);
    el.removeEventListener("pointerdown", start);
    el.removeEventListener("pointermove", ruch);
    el.removeEventListener("pointerup", koniec);
    el.removeEventListener("pointercancel", koniec);
    el.removeEventListener("pointerleave", wyszla);
    el.removeEventListener("wheel", kolko);
  };
}
