-- KERN – Gedächtnis und Chats auf allen Geräten (Marcel 13.12.2026, „alles wie Claude – jeder entscheidet selbst“).
-- Beides standardmäßig aus; eingeschaltet nur mit Einwilligung (Version). Ausschalten löscht die Daten.
-- Nur Service-Client; alles hängt per on delete cascade am Konto.
create table if not exists public.spb_optionen (
  user_id uuid primary key references auth.users (id) on delete cascade,
  gedaechtnis boolean not null default false,
  gedaechtnis_version text,
  gedaechtnis_at timestamptz,
  sync boolean not null default false,
  sync_version text,
  sync_at timestamptz,
  stand timestamptz not null default now()
);
alter table public.spb_optionen enable row level security;
revoke all on public.spb_optionen from anon, authenticated;

create table if not exists public.spb_gedaechtnis (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  text text not null check (char_length(text) between 3 and 300),
  erstellt_at timestamptz not null default now()
);
create index if not exists spb_gedaechtnis_user_idx on public.spb_gedaechtnis (user_id, erstellt_at desc);
alter table public.spb_gedaechtnis enable row level security;
revoke all on public.spb_gedaechtnis from anon, authenticated;

create table if not exists public.spb_chats (
  user_id uuid not null references auth.users (id) on delete cascade,
  id text not null check (id ~ '^[A-Za-z0-9]{6,40}$'),
  titel text not null check (char_length(titel) <= 120),
  ts bigint not null,
  daten jsonb not null check (octet_length(daten::text) <= 1600000),
  stand timestamptz not null default now(),
  primary key (user_id, id)
);
create index if not exists spb_chats_user_ts_idx on public.spb_chats (user_id, ts desc);
alter table public.spb_chats enable row level security;
revoke all on public.spb_chats from anon, authenticated;
