import { KAMIENIE_KREATORA, ZESTAWY } from "@/config/kreator-kamienie";
import { doLinku, PROJEKT_DOMYSLNY, zZestawu, type Projekt } from "@/lib/kreator";
import { ScenaKreatora, type Kompozycja } from "./ScenaKreatora";

const KOLOR = Object.fromEntries(KAMIENIE_KREATORA.map((k) => [k.slug, k.kolor]));
/** Kompozycje do obejrzenia na stronie głównej (nazwy z ZESTAWY); pierwsza pokazuje się od razu. */
const NA_GLOWNEJ: Record<string, Pick<Projekt, "metal" | "dlugosc">> = {
  "Różowy z truskawką": { metal: "zloto", dlugosc: 42 },
  "Nocny półksiężyc": { metal: "srebro", dlugosc: 46 },
  "Granat, perła i złoto": { metal: "zloto", dlugosc: 44 },
  Cytrusy: { metal: "zloto", dlugosc: 44 },
  "Same perły": { metal: "zloto", dlugosc: 42 },
};

/** Żywe studio 3D na stronie głównej: gotowe kompozycje do obrócenia, a dalej do zmiany w kreatorze. */
export function CreatorPromo() {
  const kompozycje: Kompozycja[] = Object.entries(NA_GLOWNEJ).flatMap(([nazwa, reszta]) => {
    const zestaw = ZESTAWY.find((z) => z.nazwa === nazwa);
    if (!zestaw) return [];
    const kolory = Object.keys(zestaw.perly ? { perla: 1 } : zestaw.kamienie).slice(0, 3).map((k) => KOLOR[k]);
    return [{ nazwa, kolory, link: doLinku({ ...zZestawu(PROJEKT_DOMYSLNY, zestaw), ...reszta }) }];
  });
  return <ScenaKreatora kompozycje={kompozycje} />;
}
