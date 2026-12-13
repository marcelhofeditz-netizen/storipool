-- Geschenkgutscheine (Marcel 13.12.2026): Kauf ohne Konto per Stripe Checkout, nach Zahlung einmaliger
-- Stripe-Promotion-Code über den Wert des Pakets, PDF-Gutschein per Mail an den Käufer.
create table if not exists public.spb_gutscheine (
  id uuid primary key default gen_random_uuid(),
  paket text not null check (paket in ('ebook', 'hoerbuch', 'komplett')),
  wert_cent integer not null check (wert_cent > 0),
  fuer text,
  von text,
  nachricht text,
  email text,
  stripe_session text unique,
  status text not null default 'offen' check (status in ('offen', 'bezahlt', 'fehler')),
  code text unique,
  stripe_coupon text,
  stripe_promo text,
  mail_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists spb_gutscheine_offen on public.spb_gutscheine (status, updated_at);
alter table public.spb_gutscheine enable row level security;
revoke all on public.spb_gutscheine from anon, authenticated;
