import { siteConfig } from "@/config/site";
import { akapit, blok, esc, kontaktIg, naglowek, oprawa, stopka, stopkaKontaktu, tekstKontaktu } from "./email";
import type { Szablony } from "./szablony";

/** Wiadomość z zakładki „Wiadomość”: własny tytuł i treść, bez zamówienia. */

export const tekstWlasnej = (tresc: string, zIg: boolean, s: Szablony) =>
  [tresc.trim(), "", ...(zIg ? [...tekstKontaktu(s), ""] : []), s["wspolne.podpis"], siteConfig.domain].join("\n");

export const htmlWlasnej = (temat: string, tresc: string, zIg: boolean, s: Szablony) =>
  oprawa(
    temat,
    tresc.replace(/\s+/g, " ").trim().slice(0, 140),
    [
      naglowek(temat, akapit(tresc)),
      zIg ? kontaktIg(s) : "",
      blok(`<p style="margin:0;font-size:16px;color:#704736;">${esc(s["wspolne.podpis"])}</p>`, 28),
      zIg ? stopkaKontaktu(s) : stopka(`<a href="https://${siteConfig.domain}" style="color:#8b4a1e;">${siteConfig.domain}</a>`),
    ].join("\n"),
  );
