-- Launch-Kit (KI, kostenlos) und Übersetzung als bestellbares Produkt (Marcel 10.12.2026).
create table if not exists public.spb_launchkits (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  buch_id uuid not null references public.spb_buecher (id) on delete cascade,
  daten jsonb not null,
  prompt_version text not null,
  created_at timestamptz not null default now()
);
create index if not exists spb_launchkits_buch_idx on public.spb_launchkits (user_id, buch_id, created_at desc);
alter table public.spb_launchkits enable row level security;
revoke all on public.spb_launchkits from anon, authenticated;

alter table public.spb_bestellungen add column if not exists sprache text;
alter table public.spb_bestellungen drop constraint if exists spb_bestellungen_produkt_check;
alter table public.spb_bestellungen add constraint spb_bestellungen_produkt_check
  check (produkt in ('ebook', 'hoerbuch', 'komplett', 'korrektorat', 'lektorat', 'uebersetzung'));
