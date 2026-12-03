-- Meldungen aus dem öffentlichen Regal (App Store Guideline 1.2: nutzergenerierte Inhalte melden)
create table if not exists public.spb_meldungen (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null,
  user_id uuid,
  grund text,
  status text not null default 'offen',
  created_at timestamptz not null default now()
);
alter table public.spb_meldungen enable row level security;
-- nur service_role (Server) schreibt und liest
revoke all on public.spb_meldungen from anon, authenticated;
