-- Statystyki wizyt bez ciasteczek + codzienny raport e-mail.
--   wizyty            - jedna odsłona strony: ścieżka, czy to wejście na stronę, źródło, rodzaj urządzenia
--                       (bez adresów IP i bez identyfikatorów osób)
--   raport_odbiorcy   - adresy e-mail, na które idzie codzienny raport (edycja w panelu → Statystyki)
--   prywatne.ustawienia - token, którym harmonogram (pg_cron) uwierzytelnia się w funkcji raport-wizyt

create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

-- ---------- wizyty ----------
create table public.wizyty (
  id bigint generated always as identity primary key,
  kiedy timestamptz not null default now(),
  sciezka text not null check (char_length(sciezka) between 1 and 200),
  wejscie boolean not null default false,
  zrodlo text not null default 'bezpośrednie',
  urzadzenie text not null default 'komputer' check (urzadzenie in ('telefon', 'tablet', 'komputer'))
);
create index wizyty_kiedy_idx on public.wizyty (kiedy desc);
alter table public.wizyty enable row level security;
-- zapis tylko przez funkcję zapisz_wizyte(); czytać może tylko admin
create policy "admin widzi wizyty" on public.wizyty for select to authenticated using ((select prywatne.jest_adminem()));

-- ---------- odbiorcy raportu ----------
create table public.raport_odbiorcy (
  id bigint generated always as identity primary key,
  email text not null unique check (char_length(email) <= 200 and email ~* '^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$'),
  dodano timestamptz not null default now()
);
alter table public.raport_odbiorcy enable row level security;
create policy "admin widzi odbiorców raportu" on public.raport_odbiorcy for select to authenticated using ((select prywatne.jest_adminem()));
create policy "admin dodaje odbiorców raportu" on public.raport_odbiorcy for insert to authenticated with check ((select prywatne.jest_adminem()));
create policy "admin usuwa odbiorców raportu" on public.raport_odbiorcy for delete to authenticated using ((select prywatne.jest_adminem()));

-- ---------- ustawienia prywatne (niewidoczne przez API) ----------
create table prywatne.ustawienia (klucz text primary key, wartosc text not null);
alter table prywatne.ustawienia enable row level security;
revoke all on prywatne.ustawienia from public, anon, authenticated;
insert into prywatne.ustawienia (klucz, wartosc)
values ('raport_token', replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', ''));

-- ---------- zapis odsłony (wywołuje strona, klucz anon) ----------
create or replace function public.zapisz_wizyte(p_sciezka text, p_wejscie boolean default false, p_zrodlo text default 'bezpośrednie', p_urzadzenie text default 'komputer')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  s text := left(coalesce(p_sciezka, ''), 200);
  z text := coalesce(p_zrodlo, 'bezpośrednie');
  u text := coalesce(p_urzadzenie, 'komputer');
begin
  if s !~ '^/[a-z0-9/_-]*$' or s like '/admin%' then
    return;
  end if;
  if z not in ('bezpośrednie', 'instagram', 'facebook', 'google', 'bing', 'pinterest', 'tiktok', 'inne') then
    z := 'inne';
  end if;
  if u not in ('telefon', 'tablet', 'komputer') then
    u := 'komputer';
  end if;
  insert into public.wizyty (sciezka, wejscie, zrodlo, urzadzenie) values (s, coalesce(p_wejscie, false), z, u);
end;
$$;
revoke all on function public.zapisz_wizyte(text, boolean, text, text) from public;
grant execute on function public.zapisz_wizyte(text, boolean, text, text) to anon, authenticated;

-- ---------- zestawienie za okres (dni w czasie polskim) ----------
create or replace function prywatne.dane_wizyt(od date, do_dnia date)
returns jsonb
language sql
stable
security definer
set search_path = ''
as $$
  with w as (
    select (kiedy at time zone 'Europe/Warsaw')::date as dzien, sciezka, wejscie, zrodlo, urzadzenie
    from public.wizyty
    where kiedy >= (od::timestamp at time zone 'Europe/Warsaw')
      and kiedy < ((do_dnia + 1)::timestamp at time zone 'Europe/Warsaw')
  )
  select jsonb_build_object(
    'dni', coalesce((
      select jsonb_agg(jsonb_build_object('dzien', d::date, 'wizyty', coalesce(x.wizyty, 0), 'odslony', coalesce(x.odslony, 0)) order by d)
      from generate_series(od::timestamp, do_dnia::timestamp, interval '1 day') d
      left join (select dzien, count(*) filter (where wejscie) as wizyty, count(*) as odslony from w group by dzien) x on x.dzien = d::date
    ), '[]'::jsonb),
    'strony', coalesce((
      select jsonb_agg(jsonb_build_object('sciezka', sciezka, 'odslony', n) order by n desc)
      from (select sciezka, count(*) as n from w group by sciezka order by n desc limit 10) t
    ), '[]'::jsonb),
    'zrodla', coalesce((
      select jsonb_agg(jsonb_build_object('zrodlo', zrodlo, 'wizyty', n) order by n desc)
      from (select zrodlo, count(*) as n from w where wejscie group by zrodlo) t
    ), '[]'::jsonb),
    'urzadzenia', coalesce((
      select jsonb_agg(jsonb_build_object('urzadzenie', urzadzenie, 'wizyty', n) order by n desc)
      from (select urzadzenie, count(*) as n from w where wejscie group by urzadzenie) t
    ), '[]'::jsonb)
  );
$$;
revoke all on function prywatne.dane_wizyt(date, date) from public, anon, authenticated;

-- ---------- panel: statystyki z ostatnich p_dni dni (tylko admin) ----------
create or replace function public.statystyki_wizyt(p_dni integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  dzis date := (now() at time zone 'Europe/Warsaw')::date;
  dni integer := least(greatest(coalesce(p_dni, 30), 1), 366);
begin
  if not (select prywatne.jest_adminem()) then
    raise exception 'brak uprawnień';
  end if;
  return prywatne.dane_wizyt(dzis - (dni - 1), dzis) || jsonb_build_object('dzis', dzis);
end;
$$;
revoke all on function public.statystyki_wizyt(integer) from public, anon;
grant execute on function public.statystyki_wizyt(integer) to authenticated;

-- ---------- raport: wczoraj + 7 dni wcześniej do porównania, lista odbiorców ----------
-- Dostęp: harmonogram (token z prywatne.ustawienia) albo zalogowany admin (raport testowy z panelu).
create or replace function public.raport_wizyt_dane(p_token text default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  wczoraj date := (now() at time zone 'Europe/Warsaw')::date - 1;
begin
  if not (
    (p_token is not null and p_token = (select wartosc from prywatne.ustawienia where klucz = 'raport_token'))
    or (select prywatne.jest_adminem())
  ) then
    raise exception 'brak uprawnień';
  end if;
  return jsonb_build_object(
    'dzien', wczoraj,
    'wczoraj', prywatne.dane_wizyt(wczoraj, wczoraj),
    'poprzednie', prywatne.dane_wizyt(wczoraj - 7, wczoraj - 1),
    'odbiorcy', coalesce((select jsonb_agg(email order by id) from public.raport_odbiorcy), '[]'::jsonb)
  );
end;
$$;
revoke all on function public.raport_wizyt_dane(text) from public, anon;
grant execute on function public.raport_wizyt_dane(text) to authenticated, service_role;

-- ---------- harmonogram ----------
-- raport codziennie o 6:00 UTC (7:00 zimą, 8:00 latem w Polsce)
select cron.schedule(
  'raport-wizyt-codziennie',
  '0 6 * * *',
  $cron$
  select net.http_post(
    url := 'https://lgamicpzemmrtbylmpiv.supabase.co/functions/v1/raport-wizyt',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-raport-token', (select wartosc from prywatne.ustawienia where klucz = 'raport_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
  $cron$
);
-- wizyty starsze niż 400 dni nie są potrzebne
select cron.schedule('wizyty-sprzatanie', '30 3 1 * *', $cron$ delete from public.wizyty where kiedy < now() - interval '400 days'; $cron$);
