// E-mail do adminów panelu, gdy ktoś wyśle prośbę o wycenę z kreatora.
//
// Wywołuje ją tylko baza (nagłówek x-raport-token z prywatne.ustawienia): od razu po zapisaniu prośby,
// a po błędzie znowu co 5 minut, najwyżej 10 razy. Adresy to konta z tabeli admini.
// Sekrety funkcji: RESEND_API_KEY i RAPORT_NADAWCA, te same co w raport-wizyt.
import { createClient } from "jsr:@supabase/supabase-js@2";

const STRONA = "https://carameljewelry.pl";

type Prosba = { id: number; kiedy: string; imie: string; email: string; telefon: string; wiadomosc: string; projekt: string; opis: string };

const odpowiedz = (dane: unknown, status = 200) => new Response(JSON.stringify(dane), { status, headers: { "Content-Type": "application/json" } });
const esc = (t: string) => t.replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]!);
const akapit = (t: string) => esc(t).replace(/\r?\n/g, "<br>");
const data = (d: string) => new Date(d).toLocaleString("pl-PL", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Warsaw" });
const kontakt = (q: Prosba) => [q.email, q.telefon].filter(Boolean);

function html(q: Prosba): string {
  const blok = (tytul: string, tresc: string) =>
    `<tr><td style="padding:22px 28px 0;"><p style="margin:0 0 6px;font-size:13px;font-weight:bold;color:#8b4a1e;">${tytul}</p><div style="font-size:16px;line-height:1.6;overflow-wrap:anywhere;">${tresc}</div></td></tr>`;
  const link = (adres: string, tekst: string) => `<a href="${esc(adres)}" style="color:#8b4a1e;">${esc(tekst)}</a>`;
  const osoba = [
    q.email && link(`mailto:${q.email}`, q.email),
    q.telefon && link(`tel:${q.telefon.replace(/[^\d+]/g, "")}`, q.telefon),
  ].filter(Boolean);
  return `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Nowa prośba o wycenę</title></head>
<body style="margin:0;padding:0;background:#f8f2ea;font-family:Helvetica,Arial,sans-serif;color:#352019;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f2ea;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffaf4;border:1px solid #f0dfcc;border-radius:22px;">
<tr><td style="padding:28px 28px 0;">
<h1 style="margin:0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:26px;line-height:1.2;">Nowa prośba o&nbsp;wycenę</h1>
<p style="margin:8px 0 0;font-size:14px;color:#704736;">${esc(data(q.kiedy))}</p></td></tr>
${blok("Od kogo", [`<strong>${esc(q.imie)}</strong>`, ...osoba].join("<br>"))}
${q.wiadomosc ? blok("Wiadomość", akapit(q.wiadomosc)) : ""}
${q.opis ? blok("Projekt", akapit(q.opis)) : ""}
<tr><td style="padding:26px 28px 28px;">
<a href="${STRONA}/admin#wyceny" style="display:inline-block;margin:0 8px 10px 0;padding:14px 24px;border-radius:999px;background:#352019;color:#fffaf3;text-decoration:none;font-size:16px;font-weight:bold;">Odpowiedz w&nbsp;panelu</a>
${q.projekt ? `<a href="${esc(`${STRONA}/kreator${q.projekt}`)}" style="display:inline-block;margin:0 0 10px;padding:14px 24px;border-radius:999px;background:#f3e6d8;color:#352019;text-decoration:none;font-size:16px;font-weight:bold;">Zobacz projekt</a>` : ""}
</td></tr></table></td></tr></table></body></html>`;
}

const tekst = (q: Prosba) =>
  [
    "Nowa prośba o wycenę",
    data(q.kiedy),
    "",
    q.imie,
    ...kontakt(q),
    ...(q.wiadomosc ? ["", "Wiadomość:", q.wiadomosc] : []),
    ...(q.opis ? ["", "Projekt:", q.opis] : []),
    ...(q.projekt ? [`${STRONA}/kreator${q.projekt}`] : []),
    "",
    `Odpowiedz w panelu: ${STRONA}/admin#wyceny`,
  ].join("\n");

/** Zwraca opis błędu albo null. Klucz powtórki pilnuje, żeby ponowiona próba nie dała drugiego e-maila. */
async function wyslij(klucz: string, powtorka: string, list: object): Promise<string | null> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${klucz}`, "Content-Type": "application/json", "Idempotency-Key": powtorka },
      body: JSON.stringify(list),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.ok) return null;
    const odp = await res.text();
    if (res.status === 409 && odp.includes("invalid_idempotent_request")) return null;
    return `Resend odrzucił wysyłkę (${res.status}): ${odp.slice(0, 300)}`;
  } catch (e) {
    return `Brak odpowiedzi od Resend: ${e instanceof Error ? e.message : e}`;
  }
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return odpowiedz({ blad: "Dozwolone tylko POST." }, 405);
  const token = req.headers.get("x-raport-token");
  if (!token) return odpowiedz({ blad: "Brak uprawnień." }, 403);

  const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  // token sprawdza baza
  const { data: dane, error } = await sb.rpc("nowe_wyceny", { p_token: token });
  if (error) {
    const brak = /uprawnie/i.test(error.message);
    if (!brak) console.error("nowa-wycena:", error.message);
    return odpowiedz({ blad: brak ? "Brak uprawnień." : "Błąd bazy." }, brak ? 403 : 500);
  }
  const { prosby, admini } = dane as { prosby: Prosba[]; admini: { id: string; email: string }[] };

  const klucz = Deno.env.get("RESEND_API_KEY");
  if (!klucz) return odpowiedz({ blad: "Brak RESEND_API_KEY w sekretach funkcji." }, 500);
  const nadawca = Deno.env.get("RAPORT_NADAWCA") || "Caramel Jewelry <onboarding@resend.dev>";

  let wyslano = 0;
  let pierwszy = true;
  const bledy: string[] = [];
  for (const q of prosby) {
    let dobrze = admini.length > 0;
    for (const a of admini) {
      if (!pierwszy) await new Promise((r) => setTimeout(r, 600)); // limit zapytań Resend
      pierwszy = false;
      const blad = await wyslij(klucz, `wycena-${q.id}-${a.id}`, {
        from: nadawca,
        to: [a.email],
        subject: `Nowa prośba o wycenę - ${q.imie.replace(/\s+/g, " ")}`,
        html: html(q),
        text: tekst(q),
      });
      if (blad) {
        dobrze = false;
        bledy.push(blad);
      } else wyslano++;
    }
    if (!dobrze) continue;
    const { error: bladZapisu } = await sb.from("zapytania").update({ powiadomiono: new Date().toISOString() }).eq("id", q.id);
    if (bladZapisu) console.error("nowa-wycena, zapis:", bladZapisu.message);
  }
  if (bledy.length) {
    console.error("nowa-wycena:", bledy.join(" | "));
    return odpowiedz({ wyslano, bledy: bledy.length }, 502);
  }
  return odpowiedz({ wyslano });
});
