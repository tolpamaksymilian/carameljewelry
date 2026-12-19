# Panel admina - carameljewelry.pl/admin

## Jak z niego korzystać

1. Wejdź na **carameljewelry.pl/admin** i zaloguj się kontem z Supabase.
2. Zmieniaj, co chcesz. Każdy zapis od razu trafia do bazy, ale **jeszcze nie na stronę**.
   - **Prace** - dodawanie, edycja, kolejność w „Mojej pracowni” i na stronie głównej, zdjęcia (tylko `.webp`, do 10 MB), praca wyróżniona, ukrywanie.
   - **Kamienie** - dodawanie, edycja wszystkich pól karty, ilustracja (`.webp`), kolejność w grupie, ukrywanie.
   - **Teksty** - teksty strony głównej, „Mojej pracowni”, kontaktu (z FAQ) i opis marki w stopce.
     Fragment w `*gwiazdkach*` jest kursywą w kolorze akcentu.
3. Na końcu kliknij **Zapisz stronę**. Netlify przebuduje stronę - zmiany będą widoczne po ok. 2-3 minutach.
   Przycisk działa najwyżej raz na minutę.

**Zamówienia** to prywatny notes: zapisują się od razu, nie trafiają na stronę i nie wymagają „Zapisz stronę”.
Każde zamówienie ma status, dane osoby i tabelę pozycji. „Zestawienie” liczy sztuki z zamówień „Wykonane” i „Wydane”
według daty wykonania.

- **Historia** - każda zmiana statusu dopisuje się sama z datą (np. nowe → wykonane → do naprawy → wykonane), do każdej możesz dopisać notatkę.
- **Link do projektu** - osobne pole, np. na link z kreatora.
- **Wybierz z bazy klientów** - szuka po imieniu, telefonie i e-mailu w dotychczasowych zamówieniach i uzupełnia dane.
- **Dla klienta** - PDF, e-mail i SMS. Nic nie wysyła się samo, każde działa osobno i tylko po kliknięciu.
  E-mail ma podgląd; zmienić można początek wiadomości, reszta (dane, tabelka, kwoty) bierze się z zamówienia.
  SMS: kliknij na telefonie „Otwórz w Wiadomościach” - numer i treść są już wpisane, zostaje wysłać. Idzie z Twojego numeru, bez kluczy i opłat dla pośrednika.
- **Potwierdzenie sprzedaży** (w „Dla klienta”) - e-mail i PDF z tabelką produktów. Wpisz sprzedawcę, sposób płatności i datę zapłaty; produkty i kwoty biorą się z zamówienia. Każda pozycja musi mieć cenę.
- **Wyceny** (prośby o wycenę) - to, co ktoś wysłał z kreatora, razem z linkiem do projektu. Jednym kliknięciem robisz z tego zamówienie.
  „Odpowiedz e-mailem” wysyła wycenę: wpisujesz cenę (i czas, jeśli chcesz), opis projektu i link dopisują się same. Data odpowiedzi zostaje przy prośbie.
  O każdej nowej prośbie przychodzi e-mail na adresy kont, które mają dostęp do panelu. Przycisk w nim otwiera od razu „Wyceny”.

**Wiadomość** - e-mail albo SMS do dowolnej osoby, także bez zamówienia. Osobę wybierasz z bazy klientów albo wpisujesz adres.
Piszesz tytuł i treść, możesz dołączyć zdjęcie albo PDF, a ramkę z Instagramem włączasz i wyłączasz. Wysłane e-maile są na liście pod formularzem.

**Koszty** - wydatki na koraliki i resztę: opis i kwota, kilka naraz. Nie łączą się z zamówieniami. Pod spodem sumy za miesiące, kwartały i lata.

**E-maile** - stałe teksty wiadomości do klientów (wycena, przyjęcie, wykonanie, naprawa, sprzedaż) i ramka z prośbą o kontakt na Instagramie.
Działają od razu po zapisaniu, bez „Zapisz stronę”. `{nr}` zamienia się na numer, `{imie}` na imię. W „Sprzedaż” jest podstawa prawna i limit - sprawdź je na początku roku.

**Statystyki → Codzienny raport e-mail** - przychodzi o 7:00. Gdy wysyłka się nie uda, powtarza się co 10 minut do 12:00.
„Ostatnie wysyłki” pokazują, czy raport wyszedł i co poszło nie tak. „Wyślij raport teraz” wysyła go od razu.

Na telefonie zakładki są na dole ekranu, a Prace, Kamienie, Teksty, E-maile i wylogowanie - pod „Więcej”.

### Klucze do wysyłki e-maili (i SMS-ów przez SMSAPI, nieobowiązkowo)

Klucze wkleja się w Supabase → Edge Functions → Secrets. Po dodaniu działają od razu, bez publikowania strony.

| Nazwa | Co wpisać | Potrzebne do |
| --- | --- | --- |
| `RESEND_API_KEY` | klucz z resend.com | e-mail |
| `KLIENT_NADAWCA` | `Caramel Jewelry <zamowienia@carameljewelry.pl>` (domenę trzeba najpierw potwierdzić w Resend) | e-mail |
| `KLIENT_ODPOWIEDZ` | adres, na który mają przychodzić odpowiedzi | e-mail, nieobowiązkowe |
| `SMSAPI_TOKEN` | token API ze smsapi.pl | SMS |
| `SMSAPI_NADAWCA` | nazwa nadawcy zatwierdzona w SMSAPI | SMS, nieobowiązkowe |
| `SMSAPI_TEST` | `1` = próba bez prawdziwego SMS-a i opłaty; usuń, gdy wszystko działa | SMS, nieobowiązkowe |

Adres w linku (np. `poziomka`) też można zmieniać - stary link przestanie wtedy działać.

## Jak to działa (dla programisty)

- Dane: Supabase (projekt „Caramel Jewelry”) - tabele `prace`, `prace_zdjecia`, `kamienie`, `teksty`, `publikacje`, `admini`;
  zdjęcia w bucketach `prace` i `kamienie` (publiczne, tylko `image/webp`, do 10 MB).
- Uprawnienia (RLS): czytać może każdy (tylko widoczne prace i kamienie), zapisywać tylko konta z tabeli `admini`.
  Nowego admina dodaje się w SQL: `insert into public.admini (user_id) select id from auth.users where email = '…';`
- Notes zamówień: tabele `zamowienia` i `zamowienia_pozycje` (dane osobowe - bez dostępu dla klucza anon, tylko admini),
  zapis całości funkcją `zapisz_zamowienie`, zestawienie `zamowienia_zestawienie`; kod: `components/admin/Zamowieni*.tsx`, `lib/zamowienia.ts`.
  Historia statusów: `zamowienia_historia` (wpisuje ją wyzwalacz), koszty: `koszty`, wysłane wiadomości: `zamowienia_wyslane`.
- PDF dla klienta powstaje w przeglądarce (`components/admin/dokument.ts`); e-mail i SMS wysyła funkcja `supabase/functions/wiadomosc-klienta`
  (tylko dla admina, Resend i SMSAPI).
- Wspólny wygląd e-maili: `lib/email.ts`, układ: `lib/wiadomosci.ts`, `lib/wycena.ts`, `lib/sprzedaz.ts`, `lib/wlasna.ts`.
- Teksty e-maili: domyślne w `lib/szablony.ts`, zmienione w panelu w tabeli `szablony`.
- E-mail o nowej prośbie: `supabase/functions/nowa-wycena`, wywołuje go wyzwalacz na `zapytania`, a po błędzie pg_cron co 5 minut (do 10 prób).
- Raport: `supabase/functions/raport-wizyt`, harmonogram pg_cron co 10 minut, o 7:00 pilnuje `prywatne.raport_czeka()`, wyniki w `raport_wysylki`.
- Treść potwierdzenia sprzedaży: `lib/sprzedaz.ts`; podstawa prawna i limit na 2026 rok to szablon `sprzedaz.podstawa` - sprawdź je przy zmianie roku.
- Prośby o wycenę z `/kreator`: tabela `zapytania`, zapis tylko funkcją `zapytaj_o_wycene`. Ochrona przed botami bez captchy: jednorazowy bilet
  z bazy, krótkie obliczenie w przeglądarce (`components/kreator/zagadka.ts`), ukryte pole, zakaz linków i limity (3 na godzinę i 5 na dzień z jednego łącza, 60 dziennie razem).
- Schemat bazy: `supabase/migrations/`.
- Build: `scripts/dane.mjs` (uruchamia się przed `npm run dev` i `npm run build`) pobiera dane z Supabase,
  robi warianty zdjęć (480/800/1200/1600 px + rozmyty podgląd) do `public/zdjecia/p` i `public/zdjecia/k`
  i zapisuje `lib/dane/*.json`. Przetworzone zdjęcia trzyma w `node_modules/.cache/caramel-zdjecia`.
  Gdy Supabase nie odpowiada, build na Netlify się przerywa i zostaje poprzednia wersja strony.
- „Zapisz stronę”: `netlify/functions/publikuj.mts` (`POST /api/publikuj`) sprawdza sesję i uprawnienia admina,
  a potem wywołuje build hook z `NETLIFY_BUILD_HOOK`.
- Zmienne środowiskowe (lokalnie `.env.local`, na Netlify w ustawieniach projektu):
  `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NETLIFY_BUILD_HOOK`.
- Teksty domyślne i lista edytowalnych tekstów: `lib/teksty-domyslne.ts` (nowy klucz pojawi się w panelu sam).
- Zdjęcia dekoracyjne (hero, pasek Instagrama, zdjęcia pracowni) nadal generuje `scripts/zdjecia.mjs` - nie są w panelu.
