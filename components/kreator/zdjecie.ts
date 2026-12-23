import type { Studio } from "./studio";

const [SZER, WYS] = [1200, 1500];

/** Zapisuje to, co widać w studiu, jako zdjęcie z podpisem: na telefonie przez okno udostępniania, na komputerze do pobranych. */
export async function zapiszZdjecie(scena: Studio, tytul: string): Promise<boolean> {
  const c = scena.zdjecieW(SZER, WYS);
  const g = c?.getContext("2d");
  if (!c || !g) return false;
  const kroj = (zmienna: string, zapas: string) => getComputedStyle(document.body).getPropertyValue(zmienna).trim() || zapas;
  const cien = g.createLinearGradient(0, WYS - 260, 0, WYS);
  cien.addColorStop(0, "rgba(43,24,16,0)");
  cien.addColorStop(1, "rgba(43,24,16,0.72)");
  g.fillStyle = cien;
  g.fillRect(0, WYS - 260, SZER, 260);
  g.fillStyle = "#fffaf4";
  g.textBaseline = "alphabetic";
  g.font = `400 64px ${kroj("--font-serif-stack", "Georgia, serif")}`;
  g.fillText(tytul, 64, WYS - 66);
  g.font = `400 26px ${kroj("--font-sans-stack", "sans-serif")}`;
  g.textAlign = "right";
  g.fillText("carameljewelry.pl", SZER - 64, WYS - 70);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/jpeg", 0.93));
  if (!blob) return false;
  const nazwa = "moj-projekt-caramel.jpg";
  const plik = new File([blob], nazwa, { type: "image/jpeg" });
  if (window.matchMedia("(pointer: coarse)").matches && navigator.canShare?.({ files: [plik] })) {
    try {
      await navigator.share({ files: [plik], title: "Caramel Jewelry" });
      return true;
    } catch (e) {
      // zamknięcie okna udostępniania to nie błąd
      if (e instanceof DOMException && e.name === "AbortError") return true;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), { href: url, download: nazwa });
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return true;
}
