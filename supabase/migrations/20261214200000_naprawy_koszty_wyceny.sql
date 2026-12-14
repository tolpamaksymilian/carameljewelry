-- Notes zamówień, ciąg dalszy: status „do naprawy” i historia statusów, link do projektu z kreatora,
-- koszty (osobno od zamówień) i prośby o wycenę z kreatora z ochroną przed botami.

-- ---------- zamówienia: naprawa i link do projektu ----------
alter table public.zamowienia drop constraint zamowienia_status_check;
alter table public.zamowienia add constraint zamowienia_status_check
  check (status in ('nowe', 'przyjete', 'w_trakcie', 'wykonane', 'wydane', 'do_naprawy', 'anulowane'));
alter table public.zamowienia add column link_projektu text not null default ''
  check (char_length(link_projektu) <= 2000 and (link_projektu = '' or link_projektu ~* '^https?://[^[:space:]]+$'));

-- Naprawa nie kasuje daty wykonania: sztuka była już policzona i po naprawie nie liczy się drugi raz.
create or replace function public.zamowienia_data_wykonania()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status in ('wykonane', 'wydane') then
    new.data_wykonania := coalesce(new.data_wykonania, (now() at time zone 'Europe/Warsaw')::date);
  elsif new.status <> 'do_naprawy' then
    new.data_wykonania := null;
  end if;
  return new;
end;
$$;

-- ---------- historia statusów: wpis dodaje się sam, dopisać można tylko notatkę ----------
create table public.zamowienia_historia (
  id bigint generated always as identity primary key,
  zamowienie_id bigint not null references public.zamowienia (id) on delete cascade,
  status text not null,
  kiedy timestamptz not null default now(),
  notatka text not null default '' check (char_length(notatka) <= 500)
);
create index zamowienia_historia_zamowienie_idx on public.zamowienia_historia (zamowienie_id, id);
alter table public.zamowienia_historia enable row level security;
revoke all on public.zamowienia_historia from anon, authenticated;
grant select, update (notatka) on public.zamowienia_historia to authenticated;
create policy "admin widzi historię zamówień" on public.zamowienia_historia
  for select to authenticated using ((select prywatne.jest_adminem()));
create policy "admin dopisuje notatki w historii" on public.zamowienia_historia
  for update to authenticated using ((select prywatne.jest_adminem())) with check ((select prywatne.jest_adminem()));

create function prywatne.zapisz_historie_zamowienia()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' or new.status is distinct from old.status then
    insert into public.zamowienia_historia (zamowienie_id, status) values (new.id, new.status);
  end if;
  return null;
end;
$$;
revoke all on function prywatne.zapisz_historie_zamowienia() from public, anon, authenticated;
create trigger zamowienia_historia after insert or update on public.zamowienia
  for each row execute function prywatne.zapisz_historie_zamowienia();

-- zamówienia sprzed historii zaczynają ją od obecnego statusu
insert into public.zamowienia_historia (zamowienie_id, status, kiedy) select id, status, zmieniono from public.zamowienia;

-- ---------- zapis zamówienia: doszedł link i status od razu przy dodawaniu (żeby historia nie miała zbędnego „nowe”) ----------
create or replace function public.zapisz_zamowienie(p_id bigint, p_dane jsonb, p_pozycje jsonb)
returns bigint
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id bigint := p_id;
begin
  if not (select prywatne.jest_adminem()) then
    raise exception 'permission denied';
  end if;

  if v_id is null then
    insert into public.zamowienia (nazwa, status) values (p_dane ->> 'nazwa', p_dane ->> 'status') returning id into v_id;
  end if;

  update public.zamowienia set
    nazwa = trim(p_dane ->> 'nazwa'),
    status = p_dane ->> 'status',
    data_przyjecia = (p_dane ->> 'data_przyjecia')::date,
    termin = (p_dane ->> 'termin')::date,
    data_wykonania = (p_dane ->> 'data_wykonania')::date,
    klient = coalesce(p_dane ->> 'klient', ''),
    klient_email = coalesce(p_dane ->> 'klient_email', ''),
    klient_telefon = coalesce(p_dane ->> 'klient_telefon', ''),
    klient_adres = coalesce(p_dane ->> 'klient_adres', ''),
    zaplacono = coalesce((p_dane ->> 'zaplacono')::numeric, 0),
    uwagi = coalesce(p_dane ->> 'uwagi', ''),
    link_projektu = coalesce(p_dane ->> 'link_projektu', '')
  where id = v_id;
  if not found then
    raise exception 'nie ma zamówienia nr %', v_id;
  end if;

  delete from public.zamowienia_pozycje where zamowienie_id = v_id;
  insert into public.zamowienia_pozycje (zamowienie_id, lp, rodzaj, nazwa, kamienie, dlugosc, ilosc, cena, uwagi)
  select
    v_id,
    nr,
    p ->> 'rodzaj',
    coalesce(p ->> 'nazwa', ''),
    coalesce((select array_agg(k) from jsonb_array_elements_text(p -> 'kamienie') k), '{}'),
    coalesce(p ->> 'dlugosc', ''),
    coalesce((p ->> 'ilosc')::integer, 1),
    (p ->> 'cena')::numeric,
    coalesce(p ->> 'uwagi', '')
  from jsonb_array_elements(p_pozycje) with ordinality as t (p, nr);

  return v_id;
end;
$$;

-- zestawienie: sztuka w naprawie zostaje w miesiącu, w którym powstała
create or replace function public.zamowienia_zestawienie()
returns table (miesiac text, naszyjnik bigint, bransoletka bigint, komplet bigint, inne bigint, zamowien bigint, wartosc numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    to_char(z.data_wykonania, 'YYYY-MM'),
    coalesce(sum(p.ilosc) filter (where p.rodzaj = 'naszyjnik'), 0),
    coalesce(sum(p.ilosc) filter (where p.rodzaj = 'bransoletka'), 0),
    coalesce(sum(p.ilosc) filter (where p.rodzaj = 'komplet'), 0),
    coalesce(sum(p.ilosc) filter (where p.rodzaj = 'inne'), 0),
    count(distinct z.id),
    coalesce(sum(p.ilosc * p.cena), 0)
  from public.zamowienia z
  left join public.zamowienia_pozycje p on p.zamowienie_id = z.id
  where z.status in ('wykonane', 'wydane', 'do_naprawy') and z.data_wykonania is not null
  group by 1
  order by 1;
$$;

-- ---------- koszty: na koraliki i inne zakupy, bez związku z zamówieniami ----------
create table public.koszty (
  id bigint generated always as identity primary key,
  data date not null default (now() at time zone 'Europe/Warsaw')::date,
  opis text not null check (char_length(trim(opis)) between 1 and 300),
  kwota numeric(10, 2) not null check (kwota > 0),
  utworzono timestamptz not null default now()
);
create index koszty_data_idx on public.koszty (data desc);
alter table public.koszty enable row level security;
revoke all on public.koszty from anon, authenticated;
grant select, insert, update, delete on public.koszty to authenticated;
create policy "admin prowadzi koszty" on public.koszty
  for all to authenticated using ((select prywatne.jest_adminem())) with check ((select prywatne.jest_adminem()));

create function public.koszty_miesiace()
returns table (miesiac text, wpisow bigint, kwota numeric)
language sql
stable
security invoker
set search_path = ''
as $$
  select to_char(k.data, 'YYYY-MM'), count(*), sum(k.kwota) from public.koszty k group by 1 order by 1;
$$;
revoke all on function public.koszty_miesiace() from public, anon;
grant execute on function public.koszty_miesiace() to authenticated;

-- ---------- prośby o wycenę z kreatora ----------
create table public.zapytania (
  id bigint generated always as identity primary key,
  kiedy timestamptz not null default now(),
  imie text not null check (char_length(imie) between 1 and 100),
  email text not null default '' check (char_length(email) <= 200),
  telefon text not null default '' check (char_length(telefon) <= 40),
  wiadomosc text not null default '' check (char_length(wiadomosc) <= 2000),
  -- zapis projektu z adresu kreatora („?typ=…”) i jego opis słowami
  projekt text not null default '' check (char_length(projekt) <= 1500),
  opis text not null default '' check (char_length(opis) <= 2000),
  zalatwione boolean not null default false,
  zamowienie_id bigint references public.zamowienia (id) on delete set null
);
create index zapytania_zamowienie_idx on public.zapytania (zamowienie_id);
alter table public.zapytania enable row level security;
revoke all on public.zapytania from anon, authenticated;
grant select, delete, update (zalatwione, zamowienie_id) on public.zapytania to authenticated;
create policy "admin widzi zapytania" on public.zapytania for select to authenticated using ((select prywatne.jest_adminem()));
create policy "admin usuwa zapytania" on public.zapytania for delete to authenticated using ((select prywatne.jest_adminem()));
create policy "admin oznacza zapytania" on public.zapytania
  for update to authenticated using ((select prywatne.jest_adminem())) with check ((select prywatne.jest_adminem()));

-- Ochrona przed botami, bez zewnętrznych usług i bez obrazków do klikania:
--   1. bilet podpisany w bazie, ważny od 4 sekund do 2 godzin i tylko na jedno wysłanie,
--   2. zadanie obliczeniowe: przeglądarka szuka liczby, przy której skrót biletu zaczyna się od 18 zer (bitów) -
--      dla człowieka to ułamek sekundy w tle, dla masowej wysyłki duży koszt,
--   3. ukryte pole, które wypełniają tylko boty,
--   4. limity: 3 zapytania na godzinę i 5 na dobę z jednego adresu, 3 na dobę na te same dane, 60 na dobę razem,
--   5. bez linków w treści.
-- Adres IP się nie zapisuje: zostaje skrót z kluczem zmienianym codziennie, usuwany po dwóch dniach.
insert into prywatne.ustawienia (klucz, wartosc) values ('wycena_klucz', encode(extensions.gen_random_bytes(32), 'hex'));

create table prywatne.wycena_bilety (
  los text primary key,
  slad text not null,
  kiedy timestamptz not null default now()
);
create index wycena_bilety_slad_idx on prywatne.wycena_bilety (slad, kiedy);
alter table prywatne.wycena_bilety enable row level security;
revoke all on prywatne.wycena_bilety from public, anon, authenticated;

create function prywatne.podpis_wyceny(p_tekst text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select encode(extensions.hmac(p_tekst, (select wartosc from prywatne.ustawienia where klucz = 'wycena_klucz'), 'sha256'), 'hex');
$$;
revoke all on function prywatne.podpis_wyceny(text) from public, anon, authenticated;

create function public.wycena_bilet()
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v text := floor(extract(epoch from now()))::bigint || '.' || encode(extensions.gen_random_bytes(12), 'hex');
begin
  return v || '.' || prywatne.podpis_wyceny(v);
end;
$$;
revoke all on function public.wycena_bilet() from public;
grant execute on function public.wycena_bilet() to anon, authenticated;

-- Zwraca „ok” albo powód: dane, linki, bilet (trzeba wziąć nowy), szybko, limit.
create function public.zapytaj_o_wycene(p_bilet text, p_liczba bigint, p_dane jsonb)
returns text
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  czesci text[] := string_to_array(coalesce(p_bilet, ''), '.');
  wiek numeric;
  skrot bytea;
  naglowki jsonb := coalesce(nullif(current_setting('request.headers', true), ''), '{}')::jsonb;
  v_slad text;
  v_imie text := trim(coalesce(p_dane ->> 'imie', ''));
  v_email text := lower(trim(coalesce(p_dane ->> 'email', '')));
  v_telefon text := trim(coalesce(p_dane ->> 'telefon', ''));
  v_wiadomosc text := trim(coalesce(p_dane ->> 'wiadomosc', ''));
  v_projekt text := coalesce(p_dane ->> 'projekt', '');
  v_opis text := coalesce(p_dane ->> 'opis', '');
begin
  -- pole niewidoczne na stronie: bot dostaje „ok” i nie wie, że nic się nie zapisało
  if coalesce(p_dane ->> 'strona_www', '') <> '' then
    return 'ok';
  end if;

  if char_length(v_imie) not between 1 and 100 or char_length(v_wiadomosc) > 2000 or char_length(v_opis) > 2000
    or (v_email = '' and v_telefon = '')
    or (v_email <> '' and (char_length(v_email) > 200 or v_email !~ '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]{2,}$'))
    or (v_telefon <> '' and v_telefon !~ '^\+?[0-9 ()-]{7,20}$')
    or char_length(v_projekt) > 1500 or v_projekt !~ '^(\?[A-Za-z0-9=&:,._-]*)?$' then
    return 'dane';
  end if;
  if (v_imie || ' ' || v_wiadomosc || ' ' || v_opis) ~* '(https?:|www\.|\[url|<[a-z/])' then
    return 'linki';
  end if;

  if cardinality(czesci) <> 3 or czesci[1] !~ '^[0-9]{1,12}$' or czesci[3] <> prywatne.podpis_wyceny(czesci[1] || '.' || czesci[2]) then
    return 'bilet';
  end if;
  wiek := extract(epoch from now()) - czesci[1]::bigint;
  if wiek > 7200 then
    return 'bilet';
  end if;
  if wiek < 4 then
    return 'szybko';
  end if;
  skrot := sha256(convert_to(p_bilet || ':' || coalesce(p_liczba, -1), 'UTF8'));
  if get_byte(skrot, 0) <> 0 or get_byte(skrot, 1) <> 0 or get_byte(skrot, 2) >= 64 then
    return 'bilet';
  end if;

  -- jedno zapytanie naraz, żeby równoległa wysyłka nie ominęła limitów
  perform pg_advisory_xact_lock(hashtext('zapytaj_o_wycene'));
  v_slad := prywatne.podpis_wyceny(
    coalesce(naglowki ->> 'cf-connecting-ip', split_part(coalesce(naglowki ->> 'x-forwarded-for', ''), ',', 1)) || current_date
  );
  if (select count(*) >= 3 from prywatne.wycena_bilety where slad = v_slad and kiedy > now() - interval '1 hour')
    or (select count(*) >= 5 from prywatne.wycena_bilety where slad = v_slad and kiedy > now() - interval '1 day')
    or (select count(*) >= 60 from public.zapytania where kiedy > now() - interval '1 day')
    or (
      select count(*) >= 3 from public.zapytania
      where kiedy > now() - interval '1 day' and ((v_email <> '' and email = v_email) or (v_telefon <> '' and telefon = v_telefon))
    ) then
    return 'limit';
  end if;

  insert into prywatne.wycena_bilety (los, slad) values (czesci[2], v_slad) on conflict do nothing;
  if not found then
    return 'bilet';
  end if;
  insert into public.zapytania (imie, email, telefon, wiadomosc, projekt, opis)
  values (v_imie, v_email, v_telefon, v_wiadomosc, v_projekt, v_opis);
  return 'ok';
end;
$$;
revoke all on function public.zapytaj_o_wycene(text, bigint, jsonb) from public;
grant execute on function public.zapytaj_o_wycene(text, bigint, jsonb) to anon, authenticated;

select cron.schedule('wycena-sprzatanie', '40 3 * * *', $cron$ delete from prywatne.wycena_bilety where kiedy < now() - interval '2 days'; $cron$);
