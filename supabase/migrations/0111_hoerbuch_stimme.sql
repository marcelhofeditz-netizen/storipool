-- Stimmenwahl fürs Autoren-Hörbuch (Marcel 13.12.2026)
alter table public.spb_bestellungen add column if not exists stimme text;
alter table public.spb_hoerbuch_auftraege add column if not exists stimme text;
