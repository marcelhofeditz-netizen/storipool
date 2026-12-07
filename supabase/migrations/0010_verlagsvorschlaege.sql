-- Manuskripte an Verlage vorschlagen (07.12.2026, Marcel): nur mit Einwilligung des Autors.
-- Verlage (spb_partner, aktiv) sehen Exposé + gewählte Leseprobe; Interesse geht per Mail an den Autor.
create table if not exists public.spb_verlagsfreigaben (
  id uuid primary key default gen_random_uuid(),
  buch_id uuid not null unique references public.spb_buecher (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  expose text not null check (char_length(expose) <= 4000),
  leseprobe integer[] not null default '{}',
  einwilligung_version text not null,
  einwilligung_at timestamptz not null default now(),
  aktiv boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists spb_verlagsfreigaben_aktiv on public.spb_verlagsfreigaben (aktiv, updated_at desc);

create table if not exists public.spb_verlagsinteressen (
  id uuid primary key default gen_random_uuid(),
  freigabe_id uuid not null references public.spb_verlagsfreigaben (id) on delete cascade,
  partner_id uuid not null references public.spb_partner (id) on delete cascade,
  nachricht text not null check (char_length(nachricht) <= 1500),
  created_at timestamptz not null default now(),
  unique (freigabe_id, partner_id)
);

do $$
declare t text;
begin
  foreach t in array array['spb_verlagsfreigaben', 'spb_verlagsinteressen'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to service_role', t);
  end loop;
end $$;
