-- Dziennik wiadomości do klientów. Wpisy dodaje tylko funkcja wiadomosc-klienta po udanej wysyłce.
create table public.zamowienia_wyslane (
  id bigint generated always as identity primary key,
  zamowienie_id bigint not null references public.zamowienia (id) on delete cascade,
  kiedy timestamptz not null default now(),
  kanal text not null check (kanal in ('email', 'sms')),
  rodzaj text not null check (rodzaj in ('przyjecie', 'wykonanie', 'naprawa')),
  adres text not null check (char_length(adres) <= 200)
);
create index zamowienia_wyslane_zamowienie_idx on public.zamowienia_wyslane (zamowienie_id, id);
alter table public.zamowienia_wyslane enable row level security;
revoke all on public.zamowienia_wyslane from anon, authenticated;
grant select on public.zamowienia_wyslane to authenticated;
grant insert on public.zamowienia_wyslane to service_role;
create policy "admin widzi wysłane wiadomości" on public.zamowienia_wyslane
  for select to authenticated using ((select prywatne.jest_adminem()));
