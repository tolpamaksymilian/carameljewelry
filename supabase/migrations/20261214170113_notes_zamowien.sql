-- Notes zamówień (panel → Zamówienia): zamówienie z danymi klienta, pozycje i zestawienie wykonanych sztuk.
-- Są tu dane osobowe, więc czytać i zapisywać mogą tylko konta z tabeli public.admini; klucz anon nie ma dostępu wcale.

create table public.zamowienia (
  -- numer zamówienia
  id bigint generated always as identity primary key,
  nazwa text not null check (char_length(trim(nazwa)) between 1 and 200),
  status text not null default 'nowe' check (status in ('nowe', 'przyjete', 'w_trakcie', 'wykonane', 'wydane', 'anulowane')),
  data_przyjecia date not null default (now() at time zone 'Europe/Warsaw')::date,
  termin date,
  -- według tej daty liczy się zestawienie; ustawia się sama przy statusie „wykonane” albo „wydane”
  data_wykonania date,
  klient text not null default '' check (char_length(klient) <= 200),
  klient_email text not null default '' check (char_length(klient_email) <= 200),
  klient_telefon text not null default '' check (char_length(klient_telefon) <= 40),
  klient_adres text not null default '' check (char_length(klient_adres) <= 500),
  zaplacono numeric(10, 2) not null default 0 check (zaplacono >= 0),
  uwagi text not null default '' check (char_length(uwagi) <= 5000),
  utworzono timestamptz not null default now(),
  zmieniono timestamptz not null default now()
);
create index zamowienia_wykonano_idx on public.zamowienia (data_wykonania) where data_wykonania is not null;
create trigger zamowienia_zmieniono before update on public.zamowienia
  for each row execute function public.ustaw_zmieniono();

create table public.zamowienia_pozycje (
  id bigint generated always as identity primary key,
  zamowienie_id bigint not null references public.zamowienia (id) on delete cascade,
  lp integer not null,
  rodzaj text not null check (rodzaj in ('naszyjnik', 'bransoletka', 'komplet', 'inne')),
  nazwa text not null default '' check (char_length(nazwa) <= 300),
  kamienie text[] not null default '{}',
  dlugosc text not null default '' check (char_length(dlugosc) <= 60),
  ilosc integer not null default 1 check (ilosc between 1 and 999),
  -- cena za sztukę; puste = jeszcze nieustalona
  cena numeric(10, 2) check (cena >= 0),
  uwagi text not null default '' check (char_length(uwagi) <= 2000)
);
create index zamowienia_pozycje_zamowienie_idx on public.zamowienia_pozycje (zamowienie_id, lp);

-- ---------- data wykonania idzie za statusem ----------
create function public.zamowienia_data_wykonania()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.status in ('wykonane', 'wydane') then
    new.data_wykonania := coalesce(new.data_wykonania, (now() at time zone 'Europe/Warsaw')::date);
  else
    new.data_wykonania := null;
  end if;
  return new;
end;
$$;
revoke all on function public.zamowienia_data_wykonania() from public, anon, authenticated;
create trigger zamowienia_wykonanie before insert or update on public.zamowienia
  for each row execute function public.zamowienia_data_wykonania();

-- ---------- dostęp: tylko admin ----------
alter table public.zamowienia enable row level security;
alter table public.zamowienia_pozycje enable row level security;
revoke all on public.zamowienia, public.zamowienia_pozycje from anon, authenticated;
grant select, insert, update, delete on public.zamowienia, public.zamowienia_pozycje to authenticated;

create policy "admin prowadzi zamówienia" on public.zamowienia
  for all to authenticated using ((select prywatne.jest_adminem())) with check ((select prywatne.jest_adminem()));
create policy "admin prowadzi pozycje zamówień" on public.zamowienia_pozycje
  for all to authenticated using ((select prywatne.jest_adminem())) with check ((select prywatne.jest_adminem()));

-- ---------- zapis zamówienia razem z pozycjami: wszystko albo nic ----------
create function public.zapisz_zamowienie(p_id bigint, p_dane jsonb, p_pozycje jsonb)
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
    insert into public.zamowienia (nazwa) values (p_dane ->> 'nazwa') returning id into v_id;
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
    uwagi = coalesce(p_dane ->> 'uwagi', '')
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
revoke all on function public.zapisz_zamowienie(bigint, jsonb, jsonb) from public, anon;
grant execute on function public.zapisz_zamowienie(bigint, jsonb, jsonb) to authenticated;

-- ---------- zestawienie: wykonane sztuki w kolejnych miesiącach (kwartały i lata sumuje panel) ----------
create function public.zamowienia_zestawienie()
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
  where z.status in ('wykonane', 'wydane')
  group by 1
  order by 1;
$$;
revoke all on function public.zamowienia_zestawienie() from public, anon;
grant execute on function public.zamowienia_zestawienie() to authenticated;
