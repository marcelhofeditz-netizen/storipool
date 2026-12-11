-- Publishing-Pakete und Lektorat (Marcel 10.12.2026). Bezahlt wird per Stripe Checkout im Browser.
-- Muster wie bisher: RLS an, keine Policies → nur der Server (Service-Rolle).
create table if not exists public.spb_bestellungen (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  buch_id uuid not null references public.spb_buecher (id) on delete cascade,
  produkt text not null check (produkt in ('ebook', 'hoerbuch', 'komplett', 'korrektorat', 'lektorat')),
  normseiten integer,
  preis_cent integer not null,
  angerechnet_cent integer not null default 0,
  stripe_session text unique,
  status text not null default 'offen' check (status in ('offen', 'bezahlt', 'in_arbeit', 'erledigt', 'storniert')),
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists spb_bestellungen_user_idx on public.spb_bestellungen (user_id, buch_id, created_at desc);
create index if not exists spb_bestellungen_offen_idx on public.spb_bestellungen (status, updated_at) where status = 'offen';
alter table public.spb_bestellungen enable row level security;
revoke all on public.spb_bestellungen from anon, authenticated;
