-- Kostenbremse Spracherkennung (Marcel 14.12.2026): Tagesbudget in Sekunden Audio, atomar auch bei parallelen Aufrufen.
-- Zähler in spb_config unter k = 'stt_tag:YYYY-MM-DD' (Berliner Datum).
create or replace function public.spb_stt_budget(p_sek integer, p_max integer)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  schluessel text := 'stt_tag:' || to_char(now() at time zone 'Europe/Berlin', 'YYYY-MM-DD');
  neu integer;
begin
  if p_sek <= 0 then return true; end if;
  insert into spb_config(k, v) values (schluessel, '0') on conflict (k) do nothing;
  update spb_config set v = (v::integer + p_sek)::text
   where k = schluessel and v::integer + p_sek <= p_max
   returning v::integer into neu;
  return neu is not null;
end $$;

revoke all on function public.spb_stt_budget(integer, integer) from public, anon, authenticated;
grant execute on function public.spb_stt_budget(integer, integer) to service_role;
