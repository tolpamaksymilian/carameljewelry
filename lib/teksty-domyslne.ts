/**
 * Teksty stron, które można zmieniać w panelu (/admin → Teksty).
 * To są wartości domyślne: trafiły do bazy przy pierwszym imporcie, a strona używa ich,
 * gdy w bazie brakuje danego klucza. Zmieniaj teksty w panelu, nie tutaj.
 *
 * Zapis: *tekst w gwiazdkach* = kursywa (akcent), {liczba_kamieni} = aktualna liczba kamieni.
 */
export type TekstDomyslny = { strona: string; etykieta: string; tresc: string };

export const STRONY_TEKSTOW = ["Strona główna", "Moje prace", "Moja pracownia", "Pielęgnacja", "Kontakt", "Święta", "Wspólne"] as const;

const GLOWNA = "Strona główna";
const PRACE = "Moje prace";
const PRACOWNIA = "Moja pracownia";
const PIELEGNACJA = "Pielęgnacja";
const KONTAKT = "Kontakt";
const SWIETA = "Święta";
const WSPOLNE = "Wspólne";

export const TEKSTY_DOMYSLNE: Record<string, TekstDomyslny> = {
  // ---------- Strona główna: hero ----------
  "glowna.hero.haslo.nadtytul": { strona: GLOWNA, etykieta: "Hero, 1. slajd - mały napis", tresc: "Każdy koralik nawlekam ręcznie" },
  "glowna.hero.haslo.tytul": { strona: GLOWNA, etykieta: "Hero, 1. slajd - tytuł", tresc: "Biżuteria, która opowiada *Twoją historię*" },
  "glowna.hero.poziomka.nadtytul": { strona: GLOWNA, etykieta: "Hero, slajd Poziomka - mały napis", tresc: "Naszyjnik Poziomka" },
  "glowna.hero.poziomka.tytul": { strona: GLOWNA, etykieta: "Hero, slajd Poziomka - tytuł", tresc: "Naszyjnik, który *pachnie latem*" },
  "glowna.hero.dlugi.nadtytul": { strona: GLOWNA, etykieta: "Hero, slajd Długi naszyjnik - mały napis", tresc: "Długi naszyjnik" },
  "glowna.hero.dlugi.tytul": { strona: GLOWNA, etykieta: "Hero, slajd Długi naszyjnik - tytuł", tresc: "Długi naszyjnik, który *doda Ci blasku*" },
  "glowna.hero.naszyjniki.nadtytul": { strona: GLOWNA, etykieta: "Hero, slajd naszyjniki - mały napis", tresc: "Naszyjniki z koralików" },
  "glowna.hero.naszyjniki.tytul": { strona: GLOWNA, etykieta: "Hero, slajd naszyjniki - tytuł", tresc: "Naszyjnik, który *podkreśli Twoje piękno*" },
  "glowna.hero.komplet.nadtytul": { strona: GLOWNA, etykieta: "Hero, slajd komplet - mały napis", tresc: "Naszyjnik i bransoletka" },
  "glowna.hero.komplet.tytul": { strona: GLOWNA, etykieta: "Hero, slajd komplet - tytuł", tresc: "Komplet, który *dopełni Twój styl*" },
  "glowna.hero.wyrozniona.podpis": { strona: GLOWNA, etykieta: "Hero, karta „Wyróżniona praca” - podpis pod nazwą", tresc: "Naszyjnik z koralików - ręcznie nawlekany" },
  "glowna.hero.zamowienie": { strona: GLOWNA, etykieta: "Hero, karta „na zamówienie”", tresc: "Chcesz coś tylko dla siebie? *Zaprojektujmy to razem.*" },

  // ---------- Strona główna: karty i sekcje ----------
  "glowna.karta_zamowienie.nadtytul": { strona: GLOWNA, etykieta: "Karta „na zamówienie” - mały napis", tresc: "Biżuteria na zamówienie" },
  "glowna.karta_zamowienie.tytul": { strona: GLOWNA, etykieta: "Karta „na zamówienie” - tytuł", tresc: "Zaprojektuj ze mną *swoją biżuterię*" },
  "glowna.karta_kamienie.nadtytul": { strona: GLOWNA, etykieta: "Karta „Moc kamieni” - mały napis", tresc: "Moc kamieni" },
  "glowna.karta_kamienie.tytul": { strona: GLOWNA, etykieta: "Karta „Moc kamieni” - tytuł", tresc: "Znajdź *swój kamień*" },
  "glowna.karta_kamienie.tekst": { strona: GLOWNA, etykieta: "Karta „Moc kamieni” - tekst", tresc: "Sprawdź, jaki kamień przypisany jest Twojemu znakowi zodiaku" },
  "glowna.prace.tytul": { strona: GLOWNA, etykieta: "Sekcja prac - tytuł (1. linia)", tresc: "Ręcznie zrobione" },
  "glowna.prace.tytul_akcent": { strona: GLOWNA, etykieta: "Sekcja prac - tytuł (2. linia, kursywa)", tresc: "dla Ciebie" },
  "glowna.prace.wstep": {
    strona: GLOWNA,
    etykieta: "Sekcja prac - tekst",
    tresc: "Każdy koralik nawlekam z myślą o osobie, która będzie go nosić. Nie znajdziesz tu masowej produkcji - każda praca powstaje w mojej pracowni.",
  },
  "glowna.kamienie.tekst": {
    strona: GLOWNA,
    etykieta: "Sekcja „Odkryj moc kamieni” - tekst w karcie",
    tresc: "Każdy kamień ma swoją symbolikę i znaki zodiaku. Wybierz, czego szukasz, albo znajdź kamień dla swojego znaku.",
  },
  "glowna.pracownia.tytul": { strona: GLOWNA, etykieta: "Sekcja „Moja pracownia” - tytuł", tresc: "Zajrzyj do *mojej pracowni*" },
  "glowna.pracownia.tekst": {
    strona: GLOWNA,
    etykieta: "Sekcja „Moja pracownia” - tekst",
    tresc: "Zobacz, jak powstaje moja biżuteria - od doboru kolorów, przez nawlekanie każdego koralika, po pakowanie gotowej pracy.",
  },
  "glowna.instagram.tytul": { strona: GLOWNA, etykieta: "Sekcja Instagram - tytuł", tresc: "Nowości na *moim Instagramie*" },
  "glowna.pielegnacja.tytul": { strona: GLOWNA, etykieta: "Sekcja „Pielęgnacja” - tytuł", tresc: "Jak dbać o *swoją biżuterię?*" },
  "glowna.pielegnacja.tekst": {
    strona: GLOWNA,
    etykieta: "Sekcja „Pielęgnacja” - tekst",
    tresc: "Osiem prostych zasad, dzięki którym Twoja biżuteria dłużej będzie wyglądać jak nowa.",
  },

  // ---------- Moje prace ----------
  "prace.tytul": { strona: PRACE, etykieta: "Tytuł strony (kursywa w gwiazdkach)", tresc: "Wszystkie *moje prace*" },
  "prace.wstep": {
    strona: PRACE,
    etykieta: "Tekst pod tytułem",
    tresc: "Naszyjniki, bransoletki i zestawy z koralików i kamieni naturalnych - każdą pracę zobaczysz na kilku zdjęciach. Kliknij zdjęcie, żeby je powiększyć.",
  },
  "prace.cta.tytul": { strona: PRACE, etykieta: "Zachęta na dole - tytuł", tresc: "Podoba Ci się któraś praca? *Napisz do mnie*" },
  "prace.cta.tekst": { strona: PRACE, etykieta: "Zachęta na dole - tekst", tresc: "Zapytaj o dostępność albo o biżuterię zrobioną specjalnie dla Ciebie." },

  // ---------- Moja pracownia ----------
  "pracownia.tytul": { strona: PRACOWNIA, etykieta: "Tytuł strony (słowo w pigułce kursywą)", tresc: "Tu powstaje *Twoja* biżuteria" },
  "pracownia.wstep": {
    strona: PRACOWNIA,
    etykieta: "Tekst pod tytułem",
    tresc: "W mojej pracowni dobieram kolory, nawlekam każdy koralik i pakuję gotowe prace. Zobacz, jak pracuję i gdzie powstaje Twoja biżuteria.",
  },
  "pracownia.biurko.podpis": { strona: PRACOWNIA, etykieta: "Podpis dużego zdjęcia biurka", tresc: "Moje biurko - tu powstaje każda praca" },
  "pracownia.krok1.tytul": { strona: PRACOWNIA, etykieta: "Krok 1 - tytuł", tresc: "Dobieram kolory" },
  "pracownia.krok1.tekst": {
    strona: PRACOWNIA,
    etykieta: "Krok 1 - tekst",
    tresc: "Zaczynam od koralików i kamieni. Układam je obok siebie tak długo, aż kolory zaczną do siebie pasować.",
  },
  "pracownia.krok2.tytul": { strona: PRACOWNIA, etykieta: "Krok 2 - tytuł", tresc: "Nawlekam ręcznie" },
  "pracownia.krok2.tekst": { strona: PRACOWNIA, etykieta: "Krok 2 - tekst", tresc: "Każdy koralik nawlekam ręcznie, jeden po drugim. Nic tu nie powstaje masowo." },
  "pracownia.krok3.tytul": { strona: PRACOWNIA, etykieta: "Krok 3 - tytuł", tresc: "Dopracowuję detale" },
  "pracownia.krok3.tekst": { strona: PRACOWNIA, etykieta: "Krok 3 - tekst", tresc: "Dopinam zapięcia i sprawdzam każdy detal, zanim praca opuści moje biurko." },
  "pracownia.krok4.tytul": { strona: PRACOWNIA, etykieta: "Krok 4 - tytuł", tresc: "Pakuję z troską" },
  "pracownia.krok4.tekst": { strona: PRACOWNIA, etykieta: "Krok 4 - tekst", tresc: "Gotową biżuterię pakuję w papierowe torebki z logo Caramel." },
  "pracownia.na_co_dzien.tytul": { strona: PRACOWNIA, etykieta: "„Na co dzień” - tytuł", tresc: "Biżuteria, która *jest z Tobą*" },
  "pracownia.na_co_dzien.tekst": {
    strona: PRACOWNIA,
    etykieta: "„Na co dzień” - tekst",
    tresc: "Przy porannej kawie i w towarzystwie kota - moje bransoletki najlepiej wyglądają w codziennych chwilach.",
  },
  "pracownia.prace.tytul": { strona: PRACOWNIA, etykieta: "„Moje prace” - tytuł", tresc: "Zobacz, co *już powstało*" },
  "pracownia.cta.tytul": { strona: PRACOWNIA, etykieta: "Zachęta na dole - tytuł", tresc: "Chcesz coś *tylko dla siebie?*" },
  "pracownia.cta.tekst": { strona: PRACOWNIA, etykieta: "Zachęta na dole - tekst", tresc: "Napisz do mnie - razem zaprojektujemy biżuterię zrobioną specjalnie dla Ciebie." },

  // ---------- Pielęgnacja ----------
  "pielegnacja.tytul": { strona: PIELEGNACJA, etykieta: "Tytuł strony", tresc: "Jak dbać o *swoją biżuterię?*" },
  "pielegnacja.wstep": { strona: PIELEGNACJA, etykieta: "Tekst pod tytułem", tresc: "Ręcznie nawlekana biżuteria z kamieni naturalnych i pereł lubi odrobinę troski. Kilka prostych nawyków wystarczy, żeby długo cieszyła oko i wyglądała jak nowa." },
  "pielegnacja.rolka.tytul": { strona: PIELEGNACJA, etykieta: "Rolka - tytuł obok filmiku", tresc: "Pielęgnacja *w 30 sekund*" },
  "pielegnacja.rolka.tekst": { strona: PIELEGNACJA, etykieta: "Rolka - tekst obok filmiku", tresc: "Osiem zasad z mojej rolki. Kliknij zasadę, żeby do niej przejść, albo zatrzymaj filmik i przeczytaj spokojnie." },
  "pielegnacja.zasada1.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 1 - mały napis", tresc: "Prysznic" },
  "pielegnacja.zasada1.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 1 - hasło (kursywa w gwiazdkach)", tresc: "Zdejmuj *pod prysznicem.*" },
  "pielegnacja.zasada1.opis": { strona: PIELEGNACJA, etykieta: "Zasada 1 - opis", tresc: "Woda z mydłem, szamponem i żelem osadza się między koralikami i matowi metalowe elementy. Zdejmij biżuterię przed kąpielą i załóż ją, gdy skóra będzie sucha." },
  "pielegnacja.zasada2.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 2 - mały napis", tresc: "Plaża i basen" },
  "pielegnacja.zasada2.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 2 - hasło (kursywa w gwiazdkach)", tresc: "Unikaj *wody morskiej.*" },
  "pielegnacja.zasada2.opis": { strona: PIELEGNACJA, etykieta: "Zasada 2 - opis", tresc: "Sól z morza i chlor z basenu nie służą kamieniom, perłom ani zapięciom. Na plażę i na basen najlepiej wybrać się bez biżuterii." },
  "pielegnacja.zasada3.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 3 - mały napis", tresc: "Na co dzień" },
  "pielegnacja.zasada3.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 3 - hasło (kursywa w gwiazdkach)", tresc: "Chroń *przed zarysowaniem.*" },
  "pielegnacja.zasada3.opis": { strona: PIELEGNACJA, etykieta: "Zasada 3 - opis", tresc: "Kamienie i perły mogą się porysować albo obić o twarde przedmioty. Zdejmuj biżuterię do sprzątania, prac w ogrodzie i noszenia ciężkich rzeczy." },
  "pielegnacja.zasada4.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 4 - mały napis", tresc: "Kosmetyki i perfumy" },
  "pielegnacja.zasada4.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 4 - hasło (kursywa w gwiazdkach)", tresc: "Unikaj kontaktu *z kosmetykami.*" },
  "pielegnacja.zasada4.opis": { strona: PIELEGNACJA, etykieta: "Zasada 4 - opis", tresc: "Najpierw krem, balsam, perfumy i lakier do włosów - biżuteria na samym końcu, gdy wszystko wyschnie. Dzięki temu kamienie i perły nie stracą blasku." },
  "pielegnacja.zasada5.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 5 - mały napis", tresc: "Trening" },
  "pielegnacja.zasada5.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 5 - hasło (kursywa w gwiazdkach)", tresc: "Zdejmuj *podczas ćwiczeń.*" },
  "pielegnacja.zasada5.opis": { strona: PIELEGNACJA, etykieta: "Zasada 5 - opis", tresc: "Pot, gwałtowne ruchy i sprzęt do ćwiczeń to dla biżuterii za dużo. Na trening zostaw ją w domu - poczeka na Ciebie." },
  "pielegnacja.zasada6.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 6 - mały napis", tresc: "Wieczorem" },
  "pielegnacja.zasada6.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 6 - hasło (kursywa w gwiazdkach)", tresc: "Zdejmuj *do snu.*" },
  "pielegnacja.zasada6.opis": { strona: PIELEGNACJA, etykieta: "Zasada 6 - opis", tresc: "W nocy biżuteria łatwo się plącze, zaczepia o pościel i niepotrzebnie naciąga. Zdejmij ją przed snem i odłóż w jedno, stałe miejsce." },
  "pielegnacja.zasada7.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 7 - mały napis", tresc: "Regulacja" },
  "pielegnacja.zasada7.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 7 - hasło (kursywa w gwiazdkach)", tresc: "Reguluj *delikatnie.*" },
  "pielegnacja.zasada7.opis": { strona: PIELEGNACJA, etykieta: "Zasada 7 - opis", tresc: "Zakładając, zapinając i regulując biżuterię, trzymaj ją za zapięcie, a nie za koraliki. Nie ciągnij na siłę - spokojny ruch wystarczy." },
  "pielegnacja.zasada8.etykieta": { strona: PIELEGNACJA, etykieta: "Zasada 8 - mały napis", tresc: "Przechowywanie" },
  "pielegnacja.zasada8.tytul": { strona: PIELEGNACJA, etykieta: "Zasada 8 - hasło (kursywa w gwiazdkach)", tresc: "Przechowuj *w pudełku.*" },
  "pielegnacja.zasada8.opis": { strona: PIELEGNACJA, etykieta: "Zasada 8 - opis", tresc: "Każdą pracę trzymaj osobno - w pudełku, woreczku albo przegródce szkatułki. Tak kamienie nie obijają się o siebie, a naszyjniki się nie plączą." },
  "pielegnacja.koniec.nadtytul": { strona: PIELEGNACJA, etykieta: "Rolka, ostatni slajd - mały napis", tresc: "Dzięki temu" },
  "pielegnacja.koniec.tytul": { strona: PIELEGNACJA, etykieta: "Rolka, ostatni slajd - hasło", tresc: "*dłużej lśni.*" },
  "pielegnacja.tak.tytul": { strona: PIELEGNACJA, etykieta: "„Co wolno” - tytuł", tresc: "Co *wolno*" },
  "pielegnacja.tak1": { strona: PIELEGNACJA, etykieta: "„Co wolno” - punkt 1", tresc: "Zakładaj biżuterię na końcu - po kremie, perfumach i lakierze do włosów." },
  "pielegnacja.tak2": { strona: PIELEGNACJA, etykieta: "„Co wolno” - punkt 2", tresc: "Po noszeniu przetrzyj ją miękką, suchą ściereczką." },
  "pielegnacja.tak3": { strona: PIELEGNACJA, etykieta: "„Co wolno” - punkt 3", tresc: "Przechowuj każdą pracę osobno, w pudełku lub woreczku." },
  "pielegnacja.tak4": { strona: PIELEGNACJA, etykieta: "„Co wolno” - punkt 4", tresc: "Zapinaj i rozpinaj ją, trzymając za zapięcie." },
  "pielegnacja.tak5": { strona: PIELEGNACJA, etykieta: "„Co wolno” - punkt 5", tresc: "Noś ją z przyjemnością - na co dzień i od święta." },
  "pielegnacja.nie.tytul": { strona: PIELEGNACJA, etykieta: "„Czego unikać” - tytuł", tresc: "Czego *unikać*" },
  "pielegnacja.nie1": { strona: PIELEGNACJA, etykieta: "„Czego unikać” - punkt 1", tresc: "Nie noś jej pod prysznicem, w basenie ani w morzu." },
  "pielegnacja.nie2": { strona: PIELEGNACJA, etykieta: "„Czego unikać” - punkt 2", tresc: "Nie śpij i nie ćwicz w biżuterii." },
  "pielegnacja.nie3": { strona: PIELEGNACJA, etykieta: "„Czego unikać” - punkt 3", tresc: "Nie psikaj perfum bezpośrednio na koraliki." },
  "pielegnacja.nie4": { strona: PIELEGNACJA, etykieta: "„Czego unikać” - punkt 4", tresc: "Nie czyść jej detergentami ani środkami chemicznymi i nie zostawiaj jej długo w wodzie." },
  "pielegnacja.nie5": { strona: PIELEGNACJA, etykieta: "„Czego unikać” - punkt 5", tresc: "Nie zostawiaj jej na długo w pełnym słońcu ani przy kaloryferze." },
  "pielegnacja.kroki.tytul": { strona: PIELEGNACJA, etykieta: "Kroki - tytuł", tresc: "Codzienna *pielęgnacja*" },
  "pielegnacja.krok1.tytul": { strona: PIELEGNACJA, etykieta: "Krok 1 - tytuł", tresc: "Zdejmij" },
  "pielegnacja.krok1.tekst": { strona: PIELEGNACJA, etykieta: "Krok 1 - tekst", tresc: "Po całym dniu zdejmij biżuterię, trzymając ją za zapięcie." },
  "pielegnacja.krok2.tytul": { strona: PIELEGNACJA, etykieta: "Krok 2 - tytuł", tresc: "Przetrzyj" },
  "pielegnacja.krok2.tekst": { strona: PIELEGNACJA, etykieta: "Krok 2 - tekst", tresc: "Przetrzyj koraliki miękką, suchą ściereczką - zbierzesz kurz i ślady kosmetyków." },
  "pielegnacja.krok3.tytul": { strona: PIELEGNACJA, etykieta: "Krok 3 - tytuł", tresc: "Osusz" },
  "pielegnacja.krok3.tekst": { strona: PIELEGNACJA, etykieta: "Krok 3 - tekst", tresc: "Jeśli biżuteria się zamoczyła, osusz ją od razu i zostaw rozłożoną, aż całkiem wyschnie." },
  "pielegnacja.krok4.tytul": { strona: PIELEGNACJA, etykieta: "Krok 4 - tytuł", tresc: "Odłóż" },
  "pielegnacja.krok4.tekst": { strona: PIELEGNACJA, etykieta: "Krok 4 - tekst", tresc: "Odłóż ją do pudełka lub woreczka, osobno od innych prac." },
  "pielegnacja.kamienie.tytul": { strona: PIELEGNACJA, etykieta: "Karta o kamieniach - tytuł", tresc: "Każdy kamień *ma swoje potrzeby*" },
  "pielegnacja.kamienie.tekst": { strona: PIELEGNACJA, etykieta: "Karta o kamieniach - tekst", tresc: "Jedne kamienie nie lubią słońca, inne wody albo uderzeń. Na karcie każdego kamienia w Mocy kamieni znajdziesz osobną wskazówkę, jak o niego dbać." },
  "pielegnacja.cta.tytul": { strona: PIELEGNACJA, etykieta: "Zachęta na dole - tytuł", tresc: "Masz pytanie o *swoją biżuterię?*" },
  "pielegnacja.cta.tekst": { strona: PIELEGNACJA, etykieta: "Zachęta na dole - tekst", tresc: "Napisz do mnie - podpowiem, jak dbać o konkretną pracę." },

  // ---------- Kontakt ----------
  "kontakt.wstep": {
    strona: KONTAKT,
    etykieta: "Tekst pod tytułem",
    tresc: "Najłatwiej złapiesz mnie na Instagramie lub Facebooku. Napisz wiadomość, a razem znajdziemy biżuterię, która będzie naprawdę Twoja.",
  },
  "kontakt.instagram.tekst": {
    strona: KONTAKT,
    etykieta: "Karta Instagram - tekst",
    tresc: "Tu pokazuję nowe prace i kulisy mojej pracowni. Napisz do mnie w wiadomości prywatnej.",
  },
  "kontakt.facebook.tekst": { strona: KONTAKT, etykieta: "Karta Facebook - tekst", tresc: "Wolisz Messengera? Napisz do mnie na Facebooku." },
  "kontakt.tematy.tytul": { strona: KONTAKT, etykieta: "„O co zapytać” - tytuł", tresc: "W wiadomości możesz zapytać *na przykład o:*" },
  "kontakt.faq1.pytanie": { strona: KONTAKT, etykieta: "Pytanie 1", tresc: "Jak zamówić biżuterię Caramel?" },
  "kontakt.faq1.odpowiedz": {
    strona: KONTAKT,
    etykieta: "Odpowiedź 1",
    tresc: "Napisz do mnie w wiadomości prywatnej na Instagramie (@cara.mel.jewelry) albo na Facebooku (Caramel Jewelry). Innego kontaktu nie prowadzę.",
  },
  "kontakt.faq2.pytanie": { strona: KONTAKT, etykieta: "Pytanie 2", tresc: "Czy robisz biżuterię na zamówienie?" },
  "kontakt.faq2.odpowiedz": {
    strona: KONTAKT,
    etykieta: "Odpowiedź 2",
    tresc: "Tak. Biżuterię na zamówienie projektuję razem z Tobą - napisz do mnie, a razem znajdziemy biżuterię, która będzie naprawdę Twoja.",
  },
  "kontakt.faq3.pytanie": { strona: KONTAKT, etykieta: "Pytanie 3", tresc: "Jaką biżuterię robisz?" },
  "kontakt.faq3.odpowiedz": {
    strona: KONTAKT,
    etykieta: "Odpowiedź 3",
    tresc: "Naszyjniki, bransoletki i zestawy z koralików i kamieni naturalnych. Każdy koralik nawlekam ręcznie - nie znajdziesz tu masowej produkcji.",
  },
  "kontakt.faq4.pytanie": { strona: KONTAKT, etykieta: "Pytanie 4", tresc: "Jak sprawdzić, czy wybrana praca jest dostępna?" },
  "kontakt.faq4.odpowiedz": {
    strona: KONTAKT,
    etykieta: "Odpowiedź 4",
    tresc: "Napisz do mnie i podaj nazwę pracy, na przykład „Poziomka” albo „Czerń i perła”. Na stronie nie podaję cen ani stanów - o dostępność zapytaj w wiadomości.",
  },
  "kontakt.faq5.pytanie": { strona: KONTAKT, etykieta: "Pytanie 5", tresc: "Nie wiem, który kamień wybrać. Co wtedy?" },
  "kontakt.faq5.odpowiedz": {
    strona: KONTAKT,
    etykieta: "Odpowiedź 5",
    tresc: "Na stronie Moc kamieni opisuję {liczba_kamieni} kamieni: ich symbolikę, znaki zodiaku, ciekawostki i pielęgnację. Kamień możesz wybrać według tego, czego szukasz, albo według swojego znaku. Jeśli nadal nie wiesz, który wybrać - napisz do mnie, pomogę.",
  },
  "kontakt.faq6.pytanie": { strona: KONTAKT, etykieta: "Pytanie 6", tresc: "Gdzie zobaczę wszystkie prace?" },
  "kontakt.faq6.odpowiedz": {
    strona: KONTAKT,
    etykieta: "Odpowiedź 6",
    tresc: "Na stronie Moje prace jest galeria wszystkich moich prac ze zdjęciami i opisami - osobno naszyjniki, bransoletki i zestawy. Nowe prace pokazuję też na Instagramie.",
  },

  // ---------- Komunikat świąteczny (okno przy wejściu na stronę) ----------
  "swieta.pokaz": { strona: SWIETA, etykieta: "Pokazywać komunikat? (tak / nie)", tresc: "tak" },
  "swieta.do": { strona: SWIETA, etykieta: "Pokazuj do dnia (RRRR-MM-DD, włącznie)", tresc: "2026-12-24" },
  "swieta.nadtytul": { strona: SWIETA, etykieta: "Mały napis nad tytułem", tresc: "Święta tuż-tuż" },
  "swieta.tytul": { strona: SWIETA, etykieta: "Tytuł", tresc: "Biżuteria *na prezent* pod choinkę" },
  "swieta.tekst": {
    strona: SWIETA,
    etykieta: "Tekst",
    tresc:
      "Przed świętami zamówień jest najwięcej, a każdą pracę robię ręcznie, więc czas realizacji może się wydłużyć. Jeśli chcesz zdążyć z prezentem, napisz do mnie jak najszybciej.",
  },
  "swieta.dopisek": { strona: SWIETA, etykieta: "Dopisek pod tekstem", tresc: "Im wcześniej napiszesz, tym większa szansa, że zdążę przed Wigilią." },

  // ---------- Wspólne ----------
  "wspolne.o_mnie": {
    strona: WSPOLNE,
    etykieta: "Opis marki (stopka, dane dla wyszukiwarek)",
    tresc: "Caramel Jewelry to ręcznie robiona biżuteria z koralików i kamieni naturalnych. Nawlekam naszyjniki, bransoletki i zestawy, a na zamówienie projektuję biżuterię specjalnie dla Ciebie.",
  },
};
