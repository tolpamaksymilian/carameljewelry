/**
 * Wspólny wygląd e-maili do klienta: układ na tabelach i style w znacznikach, bo tylko to działa w każdej poczcie.
 * Używają go lib/sprzedaz.ts i lib/wiadomosci.ts. Teksty z zamówienia zawsze przepuszczaj przez esc().
 */

export const PODPIS = "Caramel - biżuteria tworzona ręcznie.";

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
<h1 style="margin:10px 0 16px;font-size:22px;font-weight:normal;letter-spacing:1px;">${tytul}</h1>
${dane}`,
    28,
  );
export const zakonczenie = (podziekowanie: string) =>
  blok(`<p style="margin:0;font-size:19px;">${podziekowanie}</p><p style="margin:6px 0 0;font-size:16px;color:#704736;">${PODPIS}</p>`, 28);
/** Drobny tekst pod kreską, na samym dole. */
export const stopka = (tresc: string) =>
  `<tr><td style="padding:28px 18px 28px;"><div style="padding-top:16px;border-top:1px solid #eadccb;${SANS}font-size:12px;line-height:1.6;color:#704736;">${tresc}</div></td></tr>`;
export const kwotaRazem = (nazwa: string, kwota: string) =>
  `<p style="margin:16px 0 0;${SANS}font-size:16px;line-height:1.5;"><strong>${nazwa}: <span style="font-size:19px;color:#8b4a1e;white-space:nowrap;">${kwota}</span></strong></p>`;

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
