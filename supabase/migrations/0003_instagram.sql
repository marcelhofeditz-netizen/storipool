-- Instagram-Verbindung je Konto: nur Benutzername, Prüfcode und (Weg 2) Token bis zum Ablauf. Beiträge werden nie gespeichert.
create table if not exists public.spb_instagram (
  user_id uuid primary key references auth.users (id) on delete cascade,
  benutzername text not null,
  code text,
  code_at timestamptz,
  geprueft_at timestamptz,
  token text,
  token_bis timestamptz,
  updated_at timestamptz not null default now()
);
alter table public.spb_instagram enable row level security;
revoke all on public.spb_instagram from anon, authenticated;
