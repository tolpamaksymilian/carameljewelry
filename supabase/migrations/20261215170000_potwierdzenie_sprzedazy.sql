-- Nowy rodzaj wiadomości w dzienniku: potwierdzenie sprzedaży. Istniejące wpisy bez zmian.
alter table public.zamowienia_wyslane drop constraint zamowienia_wyslane_rodzaj_check;
alter table public.zamowienia_wyslane add constraint zamowienia_wyslane_rodzaj_check
  check (rodzaj in ('przyjecie', 'wykonanie', 'naprawa', 'sprzedaz'));
