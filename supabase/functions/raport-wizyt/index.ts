// Codzienny raport wizyt na carameljewelry.pl, wysyłany przez Resend.
//
// Wywołują ją:
//  - harmonogram pg_cron z nagłówkiem x-raport-token (token z prywatne.ustawienia): od 7:00 czasu polskiego,
//    po błędzie znowu co 10 minut do 12:00; wynik każdej próby zapisuje w raport_wysylki,
//  - panel /admin → Statystyki → „Wyślij raport teraz” i sprawdzenie, czy raporty dotarły (zalogowany admin, jego token sesji).
//
// Sekrety funkcji (Supabase → Edge Functions → Secrets):
//  - RESEND_API_KEY   - klucz API z resend.com (wymagany)
//  - RAPORT_NADAWCA   - np. „Caramel Jewelry <raport@carameljewelry.pl>” (po zweryfikowaniu domeny w Resend);
//                       bez niego nadawcą jest onboarding@resend.dev, który dostarcza pocztę tylko na adres właściciela konta Resend.
// SUPABASE_URL, SUPABASE_ANON_KEY i SUPABASE_SERVICE_ROLE_KEY Supabase podaje funkcji sam.
//
// Nazwy stron i źródeł są te same co w lib/statystyki.ts - zmieniaj w obu miejscach.
import { createClient } from "jsr:@supabase/supabase-js@2";

const STRONA = "https://carameljewelry.pl";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

type Dane = {
  dni: { dzien: string; wizyty: number; odslony: number }[];
  strony: { sciezka: string; odslony: number }[];
  zrodla: { zrodlo: string; wizyty: number }[];
  urzadzenia: { urzadzenie: string; wizyty: number }[];
};
type Raport = {
  dzien: string;
  wczoraj: Dane;
  poprzednie: Dane;
  odbiorcy: string[];
};

const STRONY: Record<string, string> = {
  "/": "Strona główna",
  "/kreator": "Kreator",
  "/prace": "Moje prace",
  "/pracownia": "Moja pracownia",
  "/moc-kamieni": "Moc kamieni",
  "/pielegnacja": "Pielęgnacja",
  "/kontakt": "Napisz do mnie",
};
const ZRODLA: Record<string, string> = {
  bezpośrednie: "Bezpośrednio",
  instagram: "Instagram",
  facebook: "Facebook",
  google: "Google",
  bing: "Bing",
  pinterest: "Pinterest",
  tiktok: "TikTok",
  inne: "Inne strony",
};
const URZADZENIA: Record<string, string> = {
  telefon: "Telefon",
  tablet: "Tablet",
  komputer: "Komputer",
};

const odpowiedz = (dane: unknown, status = 200) =>
  new Response(JSON.stringify(dane), {
    status,
    headers: { ...CORS, "Content-Type": "application/json" },
  });

const esc = (t: string) => t.replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]!);
const liczba = (n: number) => n.toLocaleString("pl-PL");
const odmiana = (n: number, [jeden, kilka, wiele]: [string, string, string]) => {
  if (n === 1) return jeden;
  const r10 = n % 10;
  const r100 = n % 100;
  return r10 >= 2 && r10 <= 4 && (r100 < 12 || r100 > 14) ? kilka : wiele;
};
const WIZYTY: [string, string, string] = ["wizyta", "wizyty", "wizyt"];
const ODSLONY: [string, string, string] = ["odsłona", "odsłony", "odsłon"];
const pelnaData = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString("pl-PL", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });

function porownanie(teraz: number, srednia: number): string {
  if (srednia === 0) return teraz > 0 ? "pierwsze wizyty w\u00a0tym tygodniu" : "bez zmian względem tygodnia";
  const roznica = Math.round(((teraz - srednia) / srednia) * 100);
  if (roznica === 0) return "tyle samo co średnio w\u00a0ostatnim tygodniu";
  return `${roznica > 0 ? "+" : "−"}${Math.abs(roznica)}% względem średniej z\u00a07 dni (${liczba(Math.round(srednia * 10) / 10)})`;
}

function tabela(tytul: string, wiersze: { nazwa: string; n: number }[], jednostka: [string, string, string]): string {
  if (wiersze.length === 0) return "";
  const max = Math.max(...wiersze.map((w) => w.n), 1);
  const rows = wiersze
    .map(
      (w) => `<tr>
        <td style="padding:6px 0;font-size:14px;color:#352019;">${esc(w.nazwa)}</td>
        <td style="padding:6px 10px;width:110px;"><div style="height:8px;border-radius:4px;background:#f3e6d8;"><div style="height:8px;width:${Math.max(4, Math.round((w.n / max) * 100))}%;border-radius:4px;background:#b56a2c;"></div></div></td>
        <td style="padding:6px 0;font-size:14px;color:#352019;text-align:right;white-space:nowrap;" title="${w.n} ${odmiana(w.n, jednostka)}">${liczba(w.n)}</td>
      </tr>`,
    )
    .join("");
  return `<tr><td style="padding:22px 28px 0;">
    <p style="margin:0 0 6px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8b4a1e;">${tytul}</p>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">${rows}</table>
  </td></tr>`;
}

function html(r: Raport, kamienie: Record<string, string>): string {
  const dzien = r.wczoraj.dni[0] ?? { dzien: r.dzien, wizyty: 0, odslony: 0 };
  const poprzednie = r.poprzednie.dni;
  const srednia = poprzednie.reduce((a, d) => a + d.wizyty, 0) / Math.max(poprzednie.length, 1);
  const nazwaStrony = (s: string) => {
    if (STRONY[s]) return STRONY[s];
    const k = s.match(/^\/moc-kamieni\/([a-z0-9-]+)$/)?.[1];
    return k ? `Kamień: ${kamienie[k] ?? k}` : s;
  };
  // ostatnie 8 dni: 7 poprzednich + wczoraj
  const tydzien = [...poprzednie, dzien];
  const maxDni = Math.max(...tydzien.map((d) => d.wizyty), 1);
  const slupki = tydzien
    .map((d, i) => {
      const h = Math.max(2, Math.round((d.wizyty / maxDni) * 70));
      const ostatni = i === tydzien.length - 1;
      return `<td valign="bottom" align="center" style="padding:0 3px;">
        <div style="font-size:11px;color:#704736;padding-bottom:4px;">${ostatni ? liczba(d.wizyty) : "&nbsp;"}</div>
        <div title="${d.dzien}: ${d.wizyty}" style="width:22px;height:${h}px;border-radius:4px 4px 0 0;background:${ostatni ? "#8b4a1e" : "#d9b28c"};"></div>
        <div style="font-size:11px;color:#704736;padding-top:5px;">${d.dzien.slice(8, 10)}.${d.dzien.slice(5, 7)}</div>
      </td>`;
    })
    .join("");

  const bezRuchu = dzien.odslony === 0;

  return `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Raport wizyt</title></head>
<body style="margin:0;padding:0;background:#f8f2ea;font-family:Helvetica,Arial,sans-serif;color:#352019;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f2ea;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffaf4;border:1px solid #f0dfcc;border-radius:22px;">
  <tr><td style="padding:28px 28px 0;">
    <p style="margin:0;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8b4a1e;">Caramel Jewelry · raport wizyt</p>
    <h1 style="margin:8px 0 0;font-family:Georgia,'Times New Roman',serif;font-weight:400;font-size:26px;line-height:1.2;color:#352019;">${esc(pelnaData(dzien.dzien))}</h1>
  </td></tr>
  <tr><td style="padding:22px 28px 0;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td width="50%" style="padding:16px;border:1px solid #f0dfcc;border-radius:16px;background:#ffffff;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8b4a1e;">Wizyty</div>
        <div style="font-family:Georgia,'Times New Roman',serif;font-size:40px;line-height:1.1;color:#352019;">${liczba(dzien.wizyty)}</div>
        <div style="font-size:13px;color:#704736;">${esc(porownanie(dzien.wizyty, srednia))}</div>
      </td>
      <td width="12"></td>
      <td width="50%" style="padding:16px;border:1px solid #f0dfcc;border-radius:16px;background:#ffffff;">
        <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8b4a1e;">Odsłony</div>
        <div style="font-family:Georgia,'Times New Roman',serif;font-size:40px;line-height:1.1;color:#352019;">${liczba(dzien.odslony)}</div>
        <div style="font-size:13px;color:#704736;">obejrzanych podstron</div>
      </td>
    </tr></table>
  </td></tr>
  <tr><td style="padding:22px 28px 0;">
    <p style="margin:0 0 10px;font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8b4a1e;">Wizyty w&nbsp;ostatnich 8 dniach</p>
    <table role="presentation" cellpadding="0" cellspacing="0" style="height:110px;"><tr>${slupki}</tr></table>
  </td></tr>
  ${
    bezRuchu
      ? `<tr><td style="padding:22px 28px 0;font-size:14px;color:#704736;">Wczoraj nikt nie odwiedził strony.</td></tr>`
      : tabela(
          "Najczęściej oglądane",
          r.wczoraj.strony.slice(0, 6).map((w) => ({ nazwa: nazwaStrony(w.sciezka), n: w.odslony })),
          ODSLONY,
        ) +
        tabela(
          "Skąd przychodzą",
          r.wczoraj.zrodla.map((w) => ({
            nazwa: ZRODLA[w.zrodlo] ?? w.zrodlo,
            n: w.wizyty,
          })),
          WIZYTY,
        ) +
        tabela(
          "Urządzenia",
          r.wczoraj.urzadzenia.map((w) => ({
            nazwa: URZADZENIA[w.urzadzenie] ?? w.urzadzenie,
            n: w.wizyty,
          })),
          WIZYTY,
        )
  }
  <tr><td style="padding:26px 28px 28px;">
    <a href="${STRONA}/admin" style="display:inline-block;padding:12px 22px;border-radius:999px;background:#352019;color:#f8f2ea;text-decoration:none;font-size:13px;letter-spacing:1px;">Więcej w&nbsp;panelu → Statystyki</a>
    <p style="margin:18px 0 0;font-size:12px;line-height:1.5;color:#8a6a58;">Wizyta to wejście na stronę z&nbsp;zewnątrz, odsłona to każda obejrzana podstrona. Licznik działa bez ciasteczek. Ten adres możesz usunąć z&nbsp;listy w&nbsp;panelu (Statystyki → Codzienny raport e-mail).</p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

function tekst(r: Raport): string {
  const d = r.wczoraj.dni[0] ?? { dzien: r.dzien, wizyty: 0, odslony: 0 };
  return `Caramel Jewelry - raport wizyt, ${pelnaData(d.dzien)}\n\nWizyty: ${d.wizyty}\nOdsłony: ${d.odslony}\n\nWięcej: ${STRONA}/admin (Statystyki)`;
}

/** Jedna próba wysyłki. Klucz powtórki pilnuje, żeby ponowiona próba nie dała drugiego raportu tego samego dnia. */
async function wyslij(klucz: string, list: object, powtorka?: string): Promise<{ id: string; blad: string }> {
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${klucz}`, "Content-Type": "application/json", ...(powtorka && { "Idempotency-Key": powtorka }) },
      body: JSON.stringify(list),
      signal: AbortSignal.timeout(10_000),
    });
    const tekst = await res.text();
    if (res.ok) return { id: JSON.parse(tekst).id ?? "", blad: "" };
    // ten sam klucz, inna treść: raport wyszedł już w poprzedniej próbie
    if (res.status === 409 && tekst.includes("invalid_idempotent_request")) return { id: "", blad: "" };
    return { id: "", blad: `Resend odrzucił wysyłkę (${res.status}): ${tekst.slice(0, 300)}` };
  } catch (e) {
    return { id: "", blad: `Brak odpowiedzi od Resend: ${e instanceof Error ? e.message : e}` };
  }
}

/** Pyta Resend, czy raporty z ostatnich dni dotarły. Klucz „tylko do wysyłania” na to nie pozwala - wtedy nic się nie zmienia. */
async function sprawdzDostarczenie() {
  const klucz = Deno.env.get("RESEND_API_KEY");
  if (!klucz) return;
  const serwis = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { data } = await serwis
    .from("raport_wysylki")
    .select("dzien, odbiorca_id, resend_id")
    .neq("resend_id", "")
    .not("stan", "in", "(delivered,bounced,complained,suppressed)")
    .order("dzien", { ascending: false })
    .limit(6);
  for (const w of data ?? []) {
    const res = await fetch(`https://api.resend.com/emails/${w.resend_id}`, { headers: { Authorization: `Bearer ${klucz}` }, signal: AbortSignal.timeout(5_000) }).catch(() => null);
    if (!res?.ok) return;
    const { last_event } = await res.json();
    if (last_event) await serwis.from("raport_wysylki").update({ stan: String(last_event) }).eq("dzien", w.dzien).eq("odbiorca_id", w.odbiorca_id);
    await new Promise((r) => setTimeout(r, 300));
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return odpowiedz({ blad: "Dozwolone tylko POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  const token = req.headers.get("x-raport-token");
  const auth = req.headers.get("Authorization");

  // harmonogram: token sprawdza baza (klucz serwisowy zostaje tutaj, po stronie serwera);
  // panel: token sesji admina - uprawnienia sprawdza funkcja w bazie
  const sb = token
    ? createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
        auth: { persistSession: false },
      })
    : createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
        auth: { persistSession: false },
        global: { headers: { Authorization: auth ?? "" } },
      });

  const { data, error } = await sb.rpc("raport_wizyt_dane", { p_token: token });
  if (error) {
    const brak = /uprawnie|permission denied/i.test(error.message);
    return odpowiedz(
      {
        blad: brak ? "Brak uprawnień - zaloguj się w panelu ponownie." : error.message,
      },
      brak ? 403 : 500,
    );
  }
  if (!token && (await req.json().catch(() => null))?.stan) {
    await sprawdzDostarczenie();
    return odpowiedz({ ok: true });
  }
  const raport = data as Raport;
  if (!raport.odbiorcy.length) return odpowiedz({ wyslano: 0 });

  const klucz = Deno.env.get("RESEND_API_KEY");
  if (!klucz)
    return odpowiedz(
      {
        blad: "Brak klucza RESEND_API_KEY w sekretach funkcji (Supabase → Edge Functions → Secrets).",
      },
      500,
    );
  const nadawca = Deno.env.get("RAPORT_NADAWCA") || "Caramel Jewelry <onboarding@resend.dev>";

  const { data: kam } = await sb.from("kamienie").select("slug, nazwa");
  const kamienie = Object.fromEntries((kam ?? []).map((k: { slug: string; nazwa: string }) => [k.slug, k.nazwa]));

  const temat = `Caramel - wczoraj ${liczba(raport.wczoraj.dni[0]?.wizyty ?? 0)} ${odmiana(raport.wczoraj.dni[0]?.wizyty ?? 0, WIZYTY)} na stronie`;
  const tresc = html(raport, kamienie);
  const zwykly = tekst(raport);

  const dzis = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Warsaw" });
  const { data: osoby, error: bladOsob } = await sb.from("raport_odbiorcy").select("id, email").order("id").limit(20);
  if (bladOsob) return odpowiedz({ blad: bladOsob.message }, 500);
  // harmonogram pomija adresy, które dziś już dostały raport; raport testowy z panelu idzie zawsze do wszystkich
  const wysylki = new Map<number, { proby: number; wyslano: boolean }>();
  if (token) {
    const { data: byly, error: bladDziennika } = await sb.from("raport_wysylki").select("odbiorca_id, proby, wyslano").eq("dzien", dzis);
    if (bladDziennika) return odpowiedz({ blad: bladDziennika.message }, 500);
    for (const w of byly) wysylki.set(w.odbiorca_id, w);
  }

  // osobny e-mail dla każdego: adresy nie są widoczne dla innych, a jeden zły nie blokuje reszty
  let wyslano = 0;
  const bledy: string[] = [];
  for (const o of osoby as { id: number; email: string }[]) {
    const byla = wysylki.get(o.id);
    if (byla?.wyslano) continue;
    if (wyslano || bledy.length) await new Promise((r) => setTimeout(r, 600)); // limit zapytań Resend
    const w = await wyslij(klucz, { from: nadawca, to: [o.email], subject: temat, html: tresc, text: zwykly }, token ? `raport-${dzis}-${o.id}` : undefined);
    if (w.blad) bledy.push(w.blad);
    else wyslano++;
    if (!token) continue;
    const { error: bladZapisu } = await sb.from("raport_wysylki").upsert({
      dzien: dzis,
      odbiorca_id: o.id,
      kiedy: new Date().toISOString(),
      proby: (byla?.proby ?? 0) + 1,
      wyslano: !w.blad,
      resend_id: w.id,
      stan: "",
      blad: w.blad,
    });
    if (bladZapisu) console.error("dziennik raportu:", bladZapisu.message);
  }
  if (bledy.length) {
    console.error("raport:", bledy.join(" | "));
    return odpowiedz({ blad: `Wysłano: ${wyslano}, nie udało się: ${bledy.length}. ${bledy[0]}`, wyslano }, 502);
  }
  return odpowiedz({ wyslano });
});
