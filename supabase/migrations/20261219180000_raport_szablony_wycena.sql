-- 1. Raport o 7:00 z ponawianiem i dziennikiem. 2. Szablony e-maili edytowane w panelu. 3. Odpowiedzi na prośby o wycenę w dzienniku.

-- ---------- raport: co komu wysłano ----------
create table public.raport_wysylki (
  dzien date not null,
  odbiorca_id bigint not null references public.raport_odbiorcy (id) on delete cascade,
  kiedy timestamptz not null default now(),
  proby smallint not null default 1,
  wyslano boolean not null default false,
  resend_id text not null default '',
  -- ostatnia wiadomość od Resend, np. delivered albo bounced
  stan text not null default '',
  blad text not null default '',
  primary key (dzien, odbiorca_id)
);
create index raport_wysylki_odbiorca_idx on public.raport_wysylki (odbiorca_id);
alter table public.raport_wysylki enable row level security;
revoke all on public.raport_wysylki from anon, authenticated;
grant select on public.raport_wysylki to authenticated;
grant select, insert, update on public.raport_wysylki to service_role;
grant select on public.raport_odbiorcy to service_role;
create policy "admin widzi wysyłki raportu" on public.raport_wysylki
  for select to authenticated using ((select prywatne.jest_adminem()));

-- Czy między 7:00 a 12:00 czasu polskiego ktoś nadal czeka na dzisiejszy raport.
create function prywatne.raport_czeka()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (now() at time zone 'Europe/Warsaw')::time between time '07:00' and time '11:59:59'
    and exists (
      select 1
      from public.raport_odbiorcy o
      left join public.raport_wysylki w
        on w.odbiorca_id = o.id and w.dzien = (now() at time zone 'Europe/Warsaw')::date
      where w.odbiorca_id is null or (not w.wyslano and w.proby < 10)
    );
$$;
revoke all on function prywatne.raport_czeka() from public, anon, authenticated;

-- Ta sama nazwa zadania zastępuje dotychczasowe. Godziny są w UTC z zapasem, o 7:00 pilnuje raport_czeka(),
-- więc raport przychodzi o 7:00 także latem, a po błędzie próbuje znowu co 10 minut.
select cron.schedule(
  'raport-wizyt-codziennie',
  '*/10 5-10 * * *',
  $cron$
  select net.http_post(
    url := 'https://lgamicpzemmrtbylmpiv.supabase.co/functions/v1/raport-wizyt',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-raport-token', (select wartosc from prywatne.ustawienia where klucz = 'raport_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  )
  where prywatne.raport_czeka();
  $cron$
);

-- ---------- szablony e-maili ----------
-- Tylko teksty zmienione w panelu; domyślne są w lib/szablony.ts.
create table public.szablony (
  klucz text primary key check (char_length(klucz) <= 60),
  tresc text not null check (char_length(tresc) <= 5000)
);
alter table public.szablony enable row level security;
revoke all on public.szablony from anon, authenticated;
grant select, insert, update, delete on public.szablony to authenticated;
create policy "admin zarządza szablonami" on public.szablony
  for all to authenticated using ((select prywatne.jest_adminem())) with check ((select prywatne.jest_adminem()));

-- ---------- odpowiedź na prośbę o wycenę ----------
-- Wpis w dzienniku należy albo do zamówienia, albo do prośby. Istniejące wpisy bez zmian.
alter table public.zamowienia_wyslane alter column zamowienie_id drop not null;
alter table public.zamowienia_wyslane add column zapytanie_id bigint references public.zapytania (id) on delete cascade;
alter table public.zamowienia_wyslane add constraint zamowienia_wyslane_czyje_check
  check (num_nonnulls(zamowienie_id, zapytanie_id) = 1);
create index zamowienia_wyslane_zapytanie_idx on public.zamowienia_wyslane (zapytanie_id) where zapytanie_id is not null;
alter table public.zamowienia_wyslane drop constraint zamowienia_wyslane_rodzaj_check;
alter table public.zamowienia_wyslane add constraint zamowienia_wyslane_rodzaj_check
  check (rodzaj in ('przyjecie', 'wykonanie', 'naprawa', 'sprzedaz', 'wycena'));
