import { siteConfig } from "@/config/site";
import { PLATNOSCI, POTWIERDZENIE, type Sprzedaz, dataZaplaty, nazwaPlatnosci } from "@/lib/sprzedaz";
import type { Szablony } from "@/lib/szablony";
import { type DlaKlienta, POWIADOMIENIA, type Powiadomienie, RODZAJE, bezOgonkow, dataSlownie, dzis, nazwaProduktu, suma, wartoscZamowienia, zl, zlPelne } from "@/lib/zamowienia";

/**
 * Dokument PDF dla klienta, zawsze w tym samym układzie. Powstaje w przeglądarce: strona A4 rysowana na canvasie
 * krojami z tej strony (stąd polskie znaki bez dodatkowych plików) i zapisana jako obraz w prostym pliku PDF.
 */

// wymiary w punktach, jak w PDF
const A4 = { w: 595.28, h: 841.89 };
const MARGINES = 52;
const PRAWA = A4.w - MARGINES;
const SKALA = 3;
const TUSZ = "#352019";
const MIEDZ = "#8b4a1e";
const SZARY = "#6f5a4d";
const LINIA = "#e6d3bf";

type Strona = { canvas: HTMLCanvasElement; g: CanvasRenderingContext2D };

function nowaStrona(): Strona {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(A4.w * SKALA);
  canvas.height = Math.round(A4.h * SKALA);
  const g = canvas.getContext("2d")!;
  g.scale(SKALA, SKALA);
  g.fillStyle = "#fff";
  g.fillRect(0, 0, A4.w, A4.h);
  g.textBaseline = "alphabetic";
  return { canvas, g };
}

/** Dzieli tekst na wiersze; słowo dłuższe niż wiersz łamie w środku. */
function lam(g: CanvasRenderingContext2D, tekst: string, szer: number): string[] {
  const wynik: string[] = [];
  for (const akapit of tekst.split("\n")) {
    let w = "";
    for (let slowo of akapit.split(" ")) {
      if (g.measureText(w ? `${w} ${slowo}` : slowo).width <= szer) {
        w = w ? `${w} ${slowo}` : slowo;
        continue;
      }
      if (w) wynik.push(w);
      while (g.measureText(slowo).width > szer) {
        let n = slowo.length - 1;
        while (n > 1 && g.measureText(slowo.slice(0, n)).width > szer) n--;
        wynik.push(slowo.slice(0, n));
        slowo = slowo.slice(n);
      }
      w = slowo;
    }
    wynik.push(w);
  }
  return wynik;
}

const obraz = (src: string) =>
  new Promise<HTMLImageElement>((ok, blad) => {
    const i = new Image();
    i.onload = () => ok(i);
    i.onerror = () => blad(new Error("nie wczytało się logo"));
    i.src = src;
  });

export async function zrobPdf(rodzaj: Powiadomienie, z: DlaKlienta, s: Sprzedaz, sz: Szablony): Promise<File> {
  const sprzedaz = rodzaj === "sprzedaz";
  const cena = sprzedaz ? zlPelne : zl;
  const styl = getComputedStyle(document.body);
  const bezszer = styl.fontFamily;
  const szer = getComputedStyle(document.documentElement).getPropertyValue("--font-serif-stack") || "Georgia, serif";
  const f = { tytul: `500 25px ${szer}`, maly: `400 8.5px ${bezszer}`, tekst: `400 10.5px ${bezszer}`, mocny: `500 10.5px ${bezszer}`, razem: `500 13px ${bezszer}` };
  const [logo] = await Promise.all([obraz("/brand/caramel-logo.webp"), ...Object.values(f).map((k) => document.fonts.load(k, "aąćęłńóśźż"))]);

  const strony = [nowaStrona()];
  let { g } = strony[0];
  const pisz = (t: string, x: number, y: number, kroj: string, kolor = TUSZ, strona: CanvasTextAlign = "left") => {
    g.font = kroj;
    g.fillStyle = kolor;
    g.textAlign = strona;
    g.fillText(t, x, y);
  };
  const linia = (y: number, od = MARGINES) => {
    g.fillStyle = LINIA;
    g.fillRect(od, y, PRAWA - od, 0.8);
  };

  // nagłówek
  const lw = 118;
  g.drawImage(logo, MARGINES - 4, 38, lw, (lw * logo.naturalHeight) / logo.naturalWidth);
  pisz(`Dokument z dnia ${dataSlownie(dzis())}`, PRAWA, 62, f.maly, SZARY, "right");
  pisz(siteConfig.domain, PRAWA, 75, f.maly, SZARY, "right");
  let y = 142;
  pisz(POWIADOMIENIA.find((p) => p.id === rodzaj)!.dokument, MARGINES, y, f.tytul);
  y += 20;
  g.font = f.tekst;
  for (const w of lam(g, sprzedaz ? `Nr dokumentu: ${s.numer}` : `Zamówienie nr ${z.id}${z.nazwa ? ` - ${z.nazwa}` : ""}`, PRAWA - MARGINES)) {
    pisz(w, MARGINES, y, f.tekst, MIEDZ);
    y += 15;
  }

  // dane: pary etykieta - wartość
  y += 14;
  const dane: [string, string][] = [];
  if (sprzedaz) {
    dane.push(["Data sprzedaży", dataSlownie(s.data)], ["Sprzedawca", s.sprzedawca]);
    if (s.nabywca.trim()) dane.push(["Nabywca", s.nabywca]);
  } else {
    if (z.klient) dane.push(["Dla", z.klient]);
    dane.push(["Data przyjęcia", dataSlownie(z.data_przyjecia)]);
  }
  if (rodzaj === "przyjecie" && z.termin) dane.push(["Planowany termin", dataSlownie(z.termin)]);
  if (!sprzedaz && rodzaj !== "przyjecie" && z.data_wykonania) dane.push(["Data wykonania", dataSlownie(z.data_wykonania)]);
  if (rodzaj === "naprawa") dane.push(["Przyjęto do naprawy", dataSlownie(dzis())]);
  for (const [nazwa, wartosc] of dane) {
    pisz(nazwa, MARGINES, y, f.tekst, SZARY);
    g.font = f.mocny;
    for (const w of lam(g, wartosc, PRAWA - MARGINES - 130)) {
      pisz(w, MARGINES + 130, y, f.mocny);
      y += 16;
    }
  }

  // tabela
  const K = { lp: MARGINES, nazwa: MARGINES + 26, ilosc: PRAWA - (sprzedaz ? 172 : 150), cena: PRAWA - 78, wartosc: PRAWA };
  const naglowek = () => {
    pisz("Lp.", K.lp, y, f.maly, MIEDZ);
    pisz(sprzedaz ? "Nazwa produktu" : "Biżuteria", K.nazwa, y, f.maly, MIEDZ);
    pisz("Ilość", K.ilosc, y, f.maly, MIEDZ, "right");
    pisz(sprzedaz ? "Cena jednostkowa" : "Cena za szt.", K.cena, y, f.maly, MIEDZ, "right");
    pisz("Wartość", K.wartosc, y, f.maly, MIEDZ, "right");
    y += 7;
    linia(y);
    y += 17;
  };
  const DOL = A4.h - 96;
  const miejsceNa = (ile: number) => {
    if (y + ile <= DOL) return false;
    strony.push(nowaStrona());
    g = strony[strony.length - 1].g;
    y = 70;
    return true;
  };
  if (z.pozycje.length) {
    y += 18;
    naglowek();
    z.pozycje.forEach((p, i) => {
      const opis: [string, string, string][] = sprzedaz ? [] : [[RODZAJE.find((r) => r.id === p.rodzaj)!.nazwa, f.mocny, TUSZ]];
      const dodaj = (t: string, kolor: string) => {
        g.font = f.tekst;
        for (const w of lam(g, t, K.ilosc - K.nazwa - 44)) opis.push([w, f.tekst, kolor]);
      };
      if (sprzedaz) dodaj(nazwaProduktu(p), TUSZ);
      else if (p.nazwa) dodaj(p.nazwa, TUSZ);
      if (!sprzedaz && p.kamienie.length) dodaj(`Kamienie: ${p.kamienie.join(", ")}`, SZARY);
      if (!sprzedaz && p.dlugosc) dodaj(`Długość: ${p.dlugosc}${/^[\d.,\s]+$/.test(p.dlugosc) ? " cm" : ""}`, SZARY);
      if (miejsceNa(Math.min(opis.length * 14 + 12, 400))) naglowek();
      pisz(String(i + 1), K.lp, y, f.tekst, SZARY);
      pisz(String(p.ilosc), K.ilosc, y, f.tekst, TUSZ, "right");
      pisz(p.cena === null ? "-" : cena(p.cena), K.cena, y, f.tekst, TUSZ, "right");
      pisz(p.cena === null ? "-" : cena(suma([p])), K.wartosc, y, f.tekst, TUSZ, "right");
      for (const [t, kroj, kolor] of opis) {
        if (miejsceNa(14)) naglowek();
        pisz(t, K.nazwa, y, kroj, kolor);
        y += 14;
      }
      y -= 4;
      linia(y);
      y += 18;
    });

    const wartosc = wartoscZamowienia(z);
    if (wartosc !== null && sprzedaz) {
      miejsceNa(40);
      y += 8;
      pisz("Łączna kwota do zapłaty", PRAWA - 270, y, f.razem);
      pisz(cena(wartosc), PRAWA, y, f.razem, MIEDZ, "right");
      y += 18;
    } else if (wartosc !== null) {
      miejsceNa(60);
      const wiersz = (nazwa: string, ile: number, kroj: string) => {
        pisz(nazwa, PRAWA - 190, y, kroj);
        pisz(zl(ile), PRAWA, y, kroj, TUSZ, "right");
        y += 18;
      };
      y += 4;
      wiersz("Razem", wartosc, f.razem);
      const zostalo = Math.round((wartosc - z.zaplacono) * 100) / 100;
      if (z.zaplacono > 0) wiersz("Wpłacono", z.zaplacono, f.tekst);
      if (z.zaplacono > 0 || rodzaj !== "naprawa") wiersz(zostalo < 0 ? "Nadpłata" : "Do zapłaty", Math.abs(zostalo), f.mocny);
    }
  }

  if (sprzedaz) {
    g.font = f.maly;
    const podstawa = lam(g, sz["sprzedaz.podstawa"], PRAWA - MARGINES);
    miejsceNa(180 + podstawa.length * 12);
    y += 18;
    pisz("Sposób płatności", MARGINES, y, f.tekst, SZARY);
    for (const { id } of PLATNOSCI) {
      const ta = id === s.platnosc;
      g.strokeStyle = TUSZ;
      g.lineWidth = 0.8;
      g.strokeRect(MARGINES + 130, y - 8, 8.5, 8.5);
      if (ta) {
        g.lineWidth = 1.4;
        g.beginPath();
        g.moveTo(MARGINES + 131.8, y - 4);
        g.lineTo(MARGINES + 133.8, y - 1.6);
        g.lineTo(MARGINES + 137, y - 6.6);
        g.stroke();
      }
      pisz(nazwaPlatnosci(s, id), MARGINES + 146, y, ta ? f.mocny : f.tekst);
      y += 16;
    }
    y += 4;
    pisz("Data otrzymania zapłaty", MARGINES, y, f.tekst, SZARY);
    pisz(dataZaplaty(s), MARGINES + 130, y, f.mocny);
    y += 38;
    pisz(sz["sprzedaz.podziekowanie"], MARGINES, y, f.razem);
    y += 17;
    pisz(sz["wspolne.podpis"], MARGINES, y, f.tekst, MIEDZ);
    y += 30;
    for (const w of podstawa) {
      pisz(w, MARGINES, y, f.maly, SZARY);
      y += 12;
    }
    y += 6;
    pisz(POTWIERDZENIE, MARGINES, y, f.maly);
  }

  // stopka na każdej stronie
  strony.forEach((s, i) => {
    g = s.g;
    linia(A4.h - 70);
    pisz("Caramel Jewelry - biżuteria robiona ręcznie", MARGINES, A4.h - 52, f.maly, SZARY);
    pisz(`Instagram ${siteConfig.social.instagramHandle}  ·  ${siteConfig.domain}`, MARGINES, A4.h - 40, f.maly, SZARY);
    if (!sprzedaz) pisz("Ten dokument nie jest paragonem ani fakturą.", PRAWA, A4.h - 52, f.maly, SZARY, "right");
    if (strony.length > 1) pisz(`Strona ${i + 1} z ${strony.length}`, PRAWA, A4.h - 40, f.maly, SZARY, "right");
  });

  const jpg = await Promise.all(
    strony.map(
      (s) =>
        new Promise<Uint8Array>((ok, blad) =>
          s.canvas.toBlob(async (b) => (b ? ok(new Uint8Array(await b.arrayBuffer())) : blad(new Error("nie udało się zapisać strony"))), "image/jpeg", 0.92),
        ),
    ),
  );
  const nazwa = `caramel-${rodzaj}-nr-${z.id}${z.klient ? `-${bezOgonkow(z.klient).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40)}` : ""}.pdf`;
  return new File([zlozPdf(jpg, strony[0].canvas.width, strony[0].canvas.height, `Caramel Jewelry - zamowienie nr ${z.id}`)], nazwa, { type: "application/pdf" });
}

/** Minimalny plik PDF: każda strona to jeden obraz JPEG na całe A4. */
function zlozPdf(strony: Uint8Array[], w: number, h: number, tytul: string): Blob {
  const enc = new TextEncoder();
  const czesci: Uint8Array[] = [];
  const pozycje: number[] = [];
  let dlugosc = 0;
  const dopisz = (d: string | Uint8Array) => {
    const b = typeof d === "string" ? enc.encode(d) : d;
    czesci.push(b);
    dlugosc += b.length;
  };
  const obiekt = (nr: number, ...tresc: (string | Uint8Array)[]) => {
    pozycje[nr] = dlugosc;
    dopisz(`${nr} 0 obj\n`);
    tresc.forEach(dopisz);
    dopisz("\nendobj\n");
  };
  dopisz("%PDF-1.4\n");
  const nrStrony = (i: number) => 4 + i * 3;
  obiekt(1, "<< /Type /Catalog /Pages 2 0 R /Lang (pl-PL) >>");
  obiekt(2, `<< /Type /Pages /Count ${strony.length} /Kids [${strony.map((_, i) => `${nrStrony(i)} 0 R`).join(" ")}] >>`);
  obiekt(3, `<< /Title (${tytul}) /Author (Caramel Jewelry) >>`);
  strony.forEach((jpg, i) => {
    const n = nrStrony(i);
    const rysuj = `q ${A4.w} 0 0 ${A4.h} 0 0 cm /O Do Q`;
    obiekt(n, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${A4.w} ${A4.h}] /Resources << /XObject << /O ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`);
    obiekt(n + 1, `<< /Length ${rysuj.length} >>\nstream\n${rysuj}\nendstream`);
    obiekt(n + 2, `<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, "\nendstream");
  });
  const xref = dlugosc;
  dopisz(`xref\n0 ${pozycje.length}\n0000000000 65535 f \n`);
  for (let i = 1; i < pozycje.length; i++) dopisz(`${String(pozycje[i]).padStart(10, "0")} 00000 n \n`);
  dopisz(`trailer\n<< /Size ${pozycje.length} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(czesci as BlobPart[], { type: "application/pdf" });
}
