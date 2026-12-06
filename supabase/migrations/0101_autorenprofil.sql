-- Autorenprofil: Stil, Leseranrede, Begriffe und Tabus des Autors – gilt für Lektorat und Interview in allen Büchern.
-- Nur der Autor selbst legt fest; KI-Vorschläge werden erst nach seiner Bestätigung gespeichert.
create table if not exists public.spb_autorenprofil (
  user_id uuid primary key references auth.users(id) on delete cascade,
  stil text not null default '' check (char_length(stil) <= 2000),
  anrede text not null default '' check (char_length(anrede) <= 200),
  begriffe jsonb not null default '[]'::jsonb,
  tabu text[] not null default '{}',
  notizen text not null default '' check (char_length(notizen) <= 2000),
  quelle text not null default 'autor' check (quelle in ('autor', 'vorschlag_bestaetigt')),
  updated_at timestamptz not null default now()
);
alter table public.spb_autorenprofil enable row level security;
