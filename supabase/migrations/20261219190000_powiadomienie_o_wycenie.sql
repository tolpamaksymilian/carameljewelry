-- E-mail do adminów zaraz po nowej prośbie o wycenę. Wysyła funkcja nowa-wycena, po błędzie próbuje znowu co 5 minut.

alter table public.zapytania add column powiadomiono timestamptz;
alter table public.zapytania add column powiadomienia_proby smallint not null default 0;
-- dotychczasowe prośby są już znane
update public.zapytania set powiadomiono = now();
grant select (id), update (powiadomiono) on public.zapytania to service_role;

-- Czeka prośba z ostatniej doby, najwyżej 10 prób.
create index zapytania_powiadomienia_idx on public.zapytania (kiedy) where powiadomiono is null;

-- Dane dla funkcji nowa-wycena: prośby do zgłoszenia i adresy adminów. Każde pobranie liczy się jako próba.
create function public.nowe_wyceny(p_token text)
returns jsonb
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  v_prosby jsonb;
begin
  if p_token is null or p_token is distinct from (select wartosc from prywatne.ustawienia where klucz = 'raport_token') then
    raise exception 'brak uprawnień';
  end if;
  with q as (
    update public.zapytania set powiadomienia_proby = powiadomienia_proby + 1
    where powiadomiono is null and powiadomienia_proby < 10 and kiedy > now() - interval '1 day'
    returning id, kiedy, imie, email, telefon, wiadomosc, projekt, opis
  )
  select coalesce(jsonb_agg(to_jsonb(q) order by q.id), '[]'::jsonb) into v_prosby from q;
  return jsonb_build_object(
    'prosby', v_prosby,
    'admini', coalesce(
      (select jsonb_agg(jsonb_build_object('id', u.id, 'email', u.email) order by u.id)
       from public.admini a join auth.users u on u.id = a.user_id where coalesce(u.email, '') <> ''),
      '[]'::jsonb)
  );
end;
$$;
revoke all on function public.nowe_wyceny(text) from public, anon, authenticated;
grant execute on function public.nowe_wyceny(text) to service_role;

create function prywatne.zglos_wyceny()
returns void
language sql
volatile
security definer
set search_path = ''
as $$
  select net.http_post(
    url := 'https://lgamicpzemmrtbylmpiv.supabase.co/functions/v1/nowa-wycena',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-raport-token', (select wartosc from prywatne.ustawienia where klucz = 'raport_token')),
    body := '{}'::jsonb,
    timeout_milliseconds := 30000
  );
$$;
revoke all on function prywatne.zglos_wyceny() from public, anon, authenticated;

-- Kłopot z powiadomieniem nie może zablokować zapisania prośby.
create function prywatne.po_nowej_wycenie()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  begin
    perform prywatne.zglos_wyceny();
  exception when others then
    raise warning 'powiadomienie o wycenie: %', sqlerrm;
  end;
  return null;
end;
$$;
revoke all on function prywatne.po_nowej_wycenie() from public, anon, authenticated;
create trigger powiadom_o_wycenie after insert on public.zapytania
  for each row execute function prywatne.po_nowej_wycenie();

select cron.schedule(
  'wycena-powiadomienia',
  '*/5 * * * *',
  $cron$
  select prywatne.zglos_wyceny()
  where exists (
    select 1 from public.zapytania
    where powiadomiono is null and powiadomienia_proby < 10 and kiedy between now() - interval '1 day' and now() - interval '2 minutes'
  );
  $cron$
);
