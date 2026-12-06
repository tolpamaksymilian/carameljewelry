"use client";

import { useEffect } from "react";

/**
 * Galeria prac przeniosła się z /pracownia na /prace. Stare linki do konkretnej pracy
 * (np. /pracownia#poziomka albo /pracownia#wszystkie-prace) przekierowuję na nowe miejsce.
 */
export function StareKotwice({ slugi }: { slugi: string[] }) {
  useEffect(() => {
    const h = decodeURIComponent(window.location.hash.slice(1));
    if (h === "wszystkie-prace") window.location.replace("/prace");
    else if (h && slugi.includes(h)) window.location.replace(`/prace#${h}`);
  }, [slugi]);
  return null;
}
