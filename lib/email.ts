/**
 * Wspólny wygląd e-maili do klienta: układ na tabelach i style w znacznikach, bo tylko to działa w każdej poczcie.
 * Używają go lib/sprzedaz.ts, lib/wiadomosci.ts i lib/wycena.ts. Teksty z zamówienia i z szablonów zawsze przepuszczaj przez esc().
 */
import { siteConfig } from "@/config/site";
import type { Szablony } from "./szablony";

export const SANS = "font-family:Arial,Helvetica,sans-serif;";
const RAMKA = "border:1px solid #e0cbb3;padding:10px 6px;";

export const esc = (t: string) => t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** Wiersz głównej kolumny z odstępem od góry. */
export const blok = (tresc: string, gora = 24) => `<tr><td style="padding:${gora}px 18px 0;">${tresc}</td></tr>`;
export const dzial = (t: string) => `<p style="margin:0 0 6px;${SANS}font-size:13px;font-weight:bold;letter-spacing:1px;color:#8b4a1e;">${t}</p>`;
/** „Nazwa: wartość”. */
export const para = (nazwa: string, wartosc: string) =>
  `<p style="margin:0 0 4px;${SANS}font-size:15px;line-height:1.5;"><span style="color:#704736;">${nazwa}:</span> <strong>${esc(wartosc)}</strong></p>`;
export const naglowek = (tytul: string, dane: string) =>
  blok(
    `<p style="margin:0;font-size:30px;letter-spacing:5px;color:#b56a2c;">CARAMEL</p>
<h1 style="margin:10px 0 16px;font-size:22px;font-weight:normal;letter-spacing:1px;">${esc(tytul)}</h1>
${dane}`,
    28,
  );
/** Dłuższy tekst; nowe wiersze zostają nowymi wierszami. */
export const akapit = (t: string) => `<p style="margin:0;${SANS}font-size:16px;line-height:1.6;overflow-wrap:break-word;">${esc(t.trim()).replace(/\r?\n/g, "<br>")}</p>`;
export const przycisk = (adres: string, nazwa: string, wyglad: "ciemny" | "jasny") => {
  const [tlo, kolor] = wyglad === "ciemny" ? ["#352019", "#fffaf4"] : ["#f5e8d8", "#5a3a28"];
  return `<table role="presentation" cellpadding="0" cellspacing="0" align="${wyglad === "ciemny" ? "center" : "left"}"><tr><td align="center" bgcolor="${tlo}" style="background:${tlo};border-radius:999px;"><a href="${esc(adres)}" style="display:inline-block;padding:14px 26px;${SANS}font-size:16px;font-weight:bold;color:${kolor};text-decoration:none;">${esc(nazwa)}</a></td></tr></table>`;
};
/** Prośba o kontakt na Instagramie: ramka w kolorze marki z dużym przyciskiem, ta sama w każdym e-mailu. */
export const kontaktIg = (s: Szablony) =>
  blok(
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" bgcolor="#f3d9b8" style="background:#f3d9b8;border:2px solid #b56a2c;border-radius:14px;padding:22px 16px 24px;text-align:center;">
<p style="margin:0;font-size:23px;line-height:1.25;color:#352019;">${esc(s["wspolne.ig_tytul"])}</p>
<p style="margin:8px 0 4px;${SANS}font-size:16px;line-height:1.5;color:#352019;">${esc(s["wspolne.ig_tekst"]).replace(/\r?\n/g, "<br>")}</p>
<p style="margin:0 0 16px;${SANS}font-size:18px;font-weight:bold;"><a href="${siteConfig.social.instagram}" style="color:#8b4a1e;text-decoration:none;">${siteConfig.social.instagramHandle}</a></p>
${przycisk(siteConfig.social.instagram, s["wspolne.ig_przycisk"], "ciemny")}
</td></tr></table>`,
    28,
  );
/** To samo w wersji bez formatowania. */
export const tekstKontaktu = (s: Szablony) => [
  `*** ${s["wspolne.ig_tytul"]} ***`,
  s["wspolne.ig_tekst"],
  `${siteConfig.social.instagramHandle} - ${siteConfig.social.instagram}`,
  "",
  s["wspolne.pytania"],
];
export const zakonczenie = (podziekowanie: string, s: Szablony) =>
  blok(`<p style="margin:0;font-size:19px;">${esc(podziekowanie)}</p><p style="margin:6px 0 0;font-size:16px;color:#704736;">${esc(s["wspolne.podpis"])}</p>`, 28);
/** Drobny tekst pod kreską, na samym dole. */
export const stopka = (tresc: string) =>
  `<tr><td style="padding:28px 18px 28px;"><div style="padding-top:16px;border-top:1px solid #eadccb;${SANS}font-size:12px;line-height:1.6;color:#704736;">${tresc}</div></td></tr>`;
export const stopkaKontaktu = (s: Szablony) =>
  stopka(`${esc(s["wspolne.pytania"])}<br><a href="https://${siteConfig.domain}" style="color:#8b4a1e;">${siteConfig.domain}</a>`);
export const kwotaRazem = (nazwa: string, kwota: string, gora = 16) =>
  `<p style="margin:${gora}px 0 0;${SANS}font-size:16px;line-height:1.5;"><strong>${nazwa}: <span style="font-size:19px;color:#8b4a1e;white-space:nowrap;">${kwota}</span></strong></p>`;

export type Kolumna = { nazwa: string; gdzie: "left" | "center" | "right" };
/** Komórki to gotowy HTML. */
export function tabela(kolumny: Kolumna[], wiersze: string[][]): string {
  const th = kolumny.map((k) => `<th align="${k.gdzie}" style="${RAMKA}background:#f5e8d8;font-size:11px;color:#5a3a28;">${k.nazwa}</th>`).join("");
  const td = (t: string, i: number) =>
    `<td align="${kolumny[i].gdzie}" style="${RAMKA}${kolumny[i].gdzie === "right" ? "white-space:nowrap;" : "overflow-wrap:break-word;"}">${t}</td>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;${SANS}font-size:13px;line-height:1.4;color:#352019;">
<tr>${th}</tr>
${wiersze.map((w) => `<tr>${w.map(td).join("")}</tr>`).join("\n")}
</table>`;
}

/** Cały e-mail; „zapowiedz” to tekst, który skrzynka pokazuje na liście obok tytułu. */
export const oprawa = (tytul: string, zapowiedz: string, tresc: string) => `<!DOCTYPE html>
<html lang="pl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(tytul)}</title></head>
<body style="margin:0;padding:0;background:#f8f2ea;">
<div style="display:none;max-height:0;overflow:hidden;">${esc(zapowiedz)}${"&nbsp;&zwnj;".repeat(60)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f2ea;"><tr><td align="center" style="padding:20px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:640px;background:#fffaf4;border:1px solid #eadccb;border-radius:16px;font-family:Georgia,'Times New Roman',serif;color:#352019;text-align:left;">
${tresc}
</table></td></tr></table>
</body>
</html>`;
