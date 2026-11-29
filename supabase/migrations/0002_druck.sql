-- Gedrucktes Geschenkbuch (Lulu Print API). Adressen werden nicht gespeichert – sie kommen beim Druck aus der Stripe-Session.
create table if not exists public.spb_druckauftraege (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  buch_id uuid not null references public.spb_buecher (id) on delete cascade,
  seiten integer not null,
  innen_pfad text not null,
  umschlag_pfad text,
  menge integer,
  preis_cent integer,
  stripe_session text unique,
  status text not null default 'vorschau' check (status in ('vorschau', 'bezahlt', 'im_druck', 'versendet', 'fehler')),
  lulu_job_id bigint,
  fehler text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists spb_druckauftraege_user_idx on public.spb_druckauftraege (user_id, created_at desc);
alter table public.spb_druckauftraege enable row level security;
revoke all on public.spb_druckauftraege from anon, authenticated;

insert into storage.buckets (id, name, public) values ('druck', 'druck', false) on conflict (id) do nothing;
