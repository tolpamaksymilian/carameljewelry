import { Foto } from "@/components/site/Foto";
import { PRACE } from "@/lib/prace";
import { rich, surowy, t } from "@/lib/teksty";
import { SwietaOkno } from "./SwietaOkno";

/** Zdjęcie w oknie: różowy komplet w czerwonym pudełku (2. zdjęcie tej pracy). */
const PRACA_W_OKNIE = "rozowy-komplet";
const ZDJECIE_W_OKNIE = 1;

/**
 * Świąteczny komunikat przy wejściu na stronę: zamówienia na prezent, im wcześniej, tym lepiej.
 * Włączanie, datę końca i teksty zmienia się w panelu (Teksty → Święta).
 * Okno pokazuje się raz - po zamknięciu wraca dopiero przy następnym sezonie (inna data „do”).
 */
export function Swieta() {
  const doDnia = surowy("swieta.do").trim();
  if (surowy("swieta.pokaz").trim().toLowerCase() !== "tak" || !/^\d{4}-\d{2}-\d{2}$/.test(doDnia)) return null;

  const praca = PRACE.find((p) => p.slug === PRACA_W_OKNIE) ?? PRACE[0];

  return (
    <SwietaOkno
      doDnia={doDnia}
      zdjecie={<Foto zdjecie={praca.zdjecia[ZDJECIE_W_OKNIE] ?? praca.okladka} ratio="3 / 4" sizes="(max-width: 640px) 100vw, 320px" />}
      nadtytul={t("swieta.nadtytul")}
      tytul={rich("swieta.tytul")}
      tekst={t("swieta.tekst")}
      dopisek={t("swieta.dopisek")}
    />
  );
}
