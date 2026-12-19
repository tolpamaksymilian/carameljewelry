// Wiadomość do klienta z panelu /admin → Zamówienia i Wiadomość: e-mail przez Resend albo SMS przez SMSAPI.pl.
// Wysyła tylko po kliknięciu w panelu i tylko dla zalogowanego admina. Nic nie dzieje się samo.
//
// Sekrety funkcji (Supabase → Edge Functions → Secrets). Dopóki ich nie ma, panel pokazuje „jeszcze niepodłączone”:
//  - RESEND_API_KEY   - klucz z resend.com (ten sam co do raportu wizyt)
//  - KLIENT_NADAWCA   - np. „Caramel Jewelry <zamowienia@carameljewelry.pl>”, po zweryfikowaniu domeny w Resend; wymagany do e-maili
//  - KLIENT_ODPOWIEDZ - adres, na który klient odpisuje (nieobowiązkowy)
//  - SMSAPI_TOKEN     - token OAuth z panelu smsapi.pl
//  - SMSAPI_NADAWCA   - zatwierdzone pole nadawcy w SMSAPI (nieobowiązkowe; bez niego domyślne pole konta)
//  - SMSAPI_TEST      - „1” = SMSAPI sprawdza wiadomość, ale jej nie wysyła i nie pobiera opłaty
// SUPABASE_URL, SUPABASE_ANON_KEY i SUPABASE_SERVICE_ROLE_KEY Supabase podaje funkcji sam.
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const odpowiedz = (dane: unknown, status = 200) =>
  new Response(JSON.stringify(dane), { status, headers: { ...CORS, "Content-Type": "application/json" } });
const esc = (t: string) => t.replace(/[&<>"']/g, (z) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[z]!);
const sekret = (nazwa: string) => Deno.env.get(nazwa)?.trim() ?? "";

const RODZAJE = ["przyjecie", "wykonanie", "naprawa", "sprzedaz", "wycena", "wiadomosc"];
/** Gotowy wygląd e-maila z panelu, w znakach. */
const MAX_HTML = 200_000;
/** Załączniki razem, w znakach base64 (ok. 15 MB plików). */
const MAX_ZALACZNIKI = 20_000_000;

type Zalacznik = { nazwa: string; base64: string };

const html = (tresc: string) => `<!doctype html>
<html lang="pl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f8f2ea;font-family:Helvetica,Arial,sans-serif;color:#352019;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f8f2ea;"><tr><td align="center" style="padding:28px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fffaf4;border:1px solid #f0dfcc;border-radius:22px;">
<tr><td style="padding:28px;"><p style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:24px;color:#8b4a1e;">Caramel Jewelry</p>
<div style="font-size:16px;line-height:1.6;">${esc(tresc).replace(/\r?\n/g, "<br>")}</div></td></tr></table></td></tr></table></body></html>`;

async function email(adres: string, temat: string, tresc: string, wyglad: string, zalaczniki: Zalacznik[]): Promise<string | null> {
  const odpisz = sekret("KLIENT_ODPOWIEDZ");
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${sekret("RESEND_API_KEY")}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: sekret("KLIENT_NADAWCA"),
      to: [adres],
      ...(odpisz && { reply_to: odpisz }),
      subject: temat,
      text: tresc,
      html: wyglad || html(tresc),
      attachments: zalaczniki.map((z) => ({ filename: z.nazwa, content: z.base64 })),
    }),
  });
  return res.ok ? null : `Resend odrzucił wysyłkę (${res.status}): ${(await res.text()).slice(0, 300)}`;
}

async function sms(numer: string, tresc: string): Promise<string | null> {
  const nadawca = sekret("SMSAPI_NADAWCA");
  const res = await fetch("https://api.smsapi.pl/sms.do", {
    method: "POST",
    headers: { Authorization: `Bearer ${sekret("SMSAPI_TOKEN")}`, "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      to: numer,
      message: tresc,
      format: "json",
      encoding: "utf-8",
      ...(nadawca && { from: nadawca }),
      ...(sekret("SMSAPI_TEST") === "1" && { test: "1" }),
    }),
  });
  // SMSAPI zgłasza błędy w treści odpowiedzi, także przy statusie 200
  const dane = await res.json().catch(() => null);
  if (res.ok && dane && !dane.error) return null;
  return `SMSAPI odrzuciło wysyłkę (${dane?.error ?? res.status}): ${String(dane?.message ?? "brak opisu").slice(0, 300)}`;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return odpowiedz({ blad: "Dozwolone tylko POST." }, 405);

  const url = Deno.env.get("SUPABASE_URL")!;
  // uprawnienia sprawdza baza: zamówienia i listę adminów widzi tylko admin
  const sb = createClient(url, Deno.env.get("SUPABASE_ANON_KEY")!, {
    auth: { persistSession: false },
    global: { headers: { Authorization: req.headers.get("Authorization") ?? "" } },
  });
  const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer\s+/i, "");
  const { data: osoba } = await sb.auth.getUser(token);
  const { data: admin } = osoba.user ? await sb.from("admini").select("user_id").eq("user_id", osoba.user.id) : { data: null };
  if (!admin?.length) return odpowiedz({ blad: "Brak uprawnień - zaloguj się w panelu ponownie." }, 403);

  const gotowe = { email: Boolean(sekret("RESEND_API_KEY") && sekret("KLIENT_NADAWCA")), sms: Boolean(sekret("SMSAPI_TOKEN")) };
  const d = await req.json().catch(() => null);
  if (d?.stan) return odpowiedz(gotowe);

  const kanal = d?.kanal as "email" | "sms";
  const tresc = String(d?.tresc ?? "").trim();
  const temat = String(d?.temat ?? "").replace(/[\r\n]+/g, " ").trim().slice(0, 200);
  // układa go panel (lib/email.ts), a wysłać może tylko admin; bez niego e-mail dostaje zwykły wygląd
  const wyglad = String(d?.html ?? "");
  let adres = String(d?.adres ?? "").trim();
  const zalaczniki: Zalacznik[] = (Array.isArray(d?.zalaczniki) ? d.zalaczniki : []).slice(0, 5).map((z: Zalacznik) => ({
    nazwa: String(z?.nazwa ?? "plik").replace(/[^\p{L}\p{N}._ -]/gu, "").slice(0, 120) || "plik",
    base64: String(z?.base64 ?? ""),
  }));
  if (!["email", "sms"].includes(kanal) || !RODZAJE.includes(d?.rodzaj) || !tresc) return odpowiedz({ blad: "Brakuje treści wiadomości." }, 400);
  if (!gotowe[kanal]) return odpowiedz({ blad: kanal === "email" ? "Wysyłka e-maili nie jest jeszcze podłączona." : "Wysyłka SMS-ów nie jest jeszcze podłączona." }, 503);

  // odpowiedź na prośbę o wycenę nie ma jeszcze zamówienia, a wiadomość z zakładki „Wiadomość” nie należy do niczego
  const wycena = d.rodzaj === "wycena";
  const wlasna = d.rodzaj === "wiadomosc";
  const { data: sprawa } = wlasna ? { data: { id: null } } : await sb.from(wycena ? "zapytania" : "zamowienia").select("id").eq("id", Number(wycena ? d.zapytanie_id : d.zamowienie_id)).maybeSingle();
  if (!sprawa) return odpowiedz({ blad: wycena ? "Nie ma takiej prośby o wycenę." : "Nie ma takiego zamówienia." }, 404);

  let blad: string | null;
  if (kanal === "email") {
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(adres) || tresc.length > 10_000) return odpowiedz({ blad: "Sprawdź adres e-mail i treść." }, 400);
    if (wyglad.length > MAX_HTML) return odpowiedz({ blad: "Wiadomość jest za długa." }, 400);
    if (zalaczniki.reduce((a, z) => a + z.base64.length, 0) > MAX_ZALACZNIKI) return odpowiedz({ blad: "Załączniki są za duże (razem do 15 MB)." }, 400);
    blad = await email(adres, temat || "Caramel Jewelry", tresc, wyglad, zalaczniki);
  } else {
    adres = adres.replace(/[^\d+]/g, "").replace(/^(\+|00)/, "");
    if (/^\d{9}$/.test(adres)) adres = `48${adres}`;
    if (!/^\d{10,15}$/.test(adres) || tresc.length > 600) return odpowiedz({ blad: "Sprawdź numer telefonu i długość SMS-a." }, 400);
    blad = await sms(adres, tresc);
  }
  if (blad) return odpowiedz({ blad }, 502);

  // wiadomość już poszła, więc kłopot z dziennikiem nie może wyglądać jak nieudana wysyłka
  const serwis = createClient(url, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
  const { error } = await serwis.from("zamowienia_wyslane").insert({
    ...(wlasna ? { temat, tresc: String(d.wlasna ?? "").slice(0, 5000) } : { [wycena ? "zapytanie_id" : "zamowienie_id"]: sprawa.id }),
    kanal,
    rodzaj: d.rodzaj,
    adres,
  });
  return odpowiedz({ wyslano: true, dziennik: !error });
});
