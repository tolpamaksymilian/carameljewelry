-- Wiadomość napisana w zakładce „Wiadomość”: nie należy do zamówienia ani prośby, więc dziennik pamięta jej tytuł i treść.
alter table public.zamowienia_wyslane add column temat text not null default '' check (char_length(temat) <= 200);
alter table public.zamowienia_wyslane add column tresc text not null default '' check (char_length(tresc) <= 5000);
alter table public.zamowienia_wyslane drop constraint zamowienia_wyslane_rodzaj_check;
alter table public.zamowienia_wyslane add constraint zamowienia_wyslane_rodzaj_check
  check (rodzaj in ('przyjecie', 'wykonanie', 'naprawa', 'sprzedaz', 'wycena', 'wiadomosc'));
alter table public.zamowienia_wyslane drop constraint zamowienia_wyslane_czyje_check;
alter table public.zamowienia_wyslane add constraint zamowienia_wyslane_czyje_check
  check (num_nonnulls(zamowienie_id, zapytanie_id) = case when rodzaj = 'wiadomosc' then 0 else 1 end);
