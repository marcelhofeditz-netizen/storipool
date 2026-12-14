-- Alte Connector-RPCs (erster Connector mit buch_id + schluessel) nur noch für den Server (service_role).
-- Aufrufer: supabase/functions/herkunft (Service-Key). Supabase-Advisor 0028/0029, Marcel 14.12.2026.
revoke execute on function public.spb_buch_anlegen(text, text, text) from public, anon, authenticated;
revoke execute on function public.spb_buch_daten(uuid, text) from public, anon, authenticated;
revoke execute on function public.spb_kapitel_speichern(uuid, text, integer, text, text) from public, anon, authenticated;
revoke execute on function public.spb_regal() from public, anon, authenticated;
revoke execute on function public.spb_rohtext(uuid, text, text, text) from public, anon, authenticated;
grant execute on function public.spb_buch_anlegen(text, text, text) to service_role;
grant execute on function public.spb_buch_daten(uuid, text) to service_role;
grant execute on function public.spb_kapitel_speichern(uuid, text, integer, text, text) to service_role;
grant execute on function public.spb_regal() to service_role;
grant execute on function public.spb_rohtext(uuid, text, text, text) to service_role;
