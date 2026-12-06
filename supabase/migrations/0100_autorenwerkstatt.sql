-- Autorenwerkstatt (P0): Abschnitte, Fassungen, Aufnahmen, Ereignisprotokoll, Verbrauch.
-- Muster wie bisher: RLS an, keine Policies → nur der Server (Service-Rolle) liest und schreibt, immer an user_id gebunden.
-- Rückwärtskompatibel: nur neue Tabellen und neue Spalten mit Standardwert.

alter table public.spb_buecher
  add column if not exists verlagsmodus boolean not null default false,
  add column if not exists stufe smallint not null default 2 check (stufe between 1 and 4),
  add column if not exists werkstatt boolean not null default false,
  add column if not exists anforderungen text;

-- Arbeitseinheit des Manuskripts. Originaltext ist unveränderlich (Trigger unten).
create table if not exists public.spb_abschnitte (
  id uuid primary key default gen_random_uuid(),
  buch_id uuid not null references public.spb_buecher(id) on delete cascade,
  user_id uuid not null,
  kapitel_nr integer not null default 0,
  kapitel_titel text,
  pos integer not null,
  original text not null,
  original_hash text not null,
  herkunft_ursprung text not null default 'bestand' check (herkunft_ursprung in ('bestand','diktiert','geschrieben','ki_vorschlag','gemischt','unklar')),
  eltern_ids uuid[] not null default '{}',
  status text not null default 'offen' check (status in ('offen','begonnen','diktiert','lektoriert','freigegeben','archiviert')),
  aktuelle_fassung uuid,
  offene_fragen integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists spb_abschnitte_buch on public.spb_abschnitte (buch_id, kapitel_nr, pos);
alter table public.spb_abschnitte enable row level security;

create or replace function public.spb_abschnitt_original_fix() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.original is distinct from old.original or new.original_hash is distinct from old.original_hash then
    raise exception 'Originaltext eines Abschnitts ist unveränderlich';
  end if;
  return new;
end $$;
drop trigger if exists spb_abschnitt_original_fix on public.spb_abschnitte;
create trigger spb_abschnitt_original_fix before update on public.spb_abschnitte
  for each row execute function public.spb_abschnitt_original_fix();

-- Jede Textebene ist eine eigene Fassung; nichts wird überschrieben.
create table if not exists public.spb_fassungen (
  id uuid primary key default gen_random_uuid(),
  abschnitt_id uuid not null references public.spb_abschnitte(id) on delete cascade,
  buch_id uuid not null references public.spb_buecher(id) on delete cascade,
  user_id uuid not null,
  art text not null check (art in ('rohtranskript','korrigiertes_transkript','geschrieben','lektorat','ki_vorschlag','autorenfassung','freigabe')),
  text text not null,
  text_hash text not null,
  basis_id uuid references public.spb_fassungen(id),
  aufnahme_id uuid,
  stufe smallint check (stufe between 1 and 4),
  verlagsmodus boolean,
  aenderungen jsonb,
  fragen jsonb,
  modell text,
  prompt_version text,
  created_at timestamptz not null default now()
);
create index if not exists spb_fassungen_abschnitt on public.spb_fassungen (abschnitt_id, created_at);
alter table public.spb_fassungen enable row level security;

create or replace function public.spb_fassung_unveraenderlich() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Fassungen sind unveränderlich – neue Fassung anlegen';
end $$;
drop trigger if exists spb_fassung_unveraenderlich on public.spb_fassungen;
create trigger spb_fassung_unveraenderlich before update on public.spb_fassungen
  for each row execute function public.spb_fassung_unveraenderlich();

-- Originalaudio liegt im privaten Bucket „werkstatt“.
create table if not exists public.spb_aufnahmen (
  id uuid primary key default gen_random_uuid(),
  abschnitt_id uuid references public.spb_abschnitte(id) on delete set null,
  buch_id uuid not null references public.spb_buecher(id) on delete cascade,
  user_id uuid not null,
  pfad text not null,
  format text not null,
  dauer_s numeric,
  bytes bigint,
  sha256 text not null,
  transkript_status text not null default 'offen' check (transkript_status in ('offen','laeuft','fertig','fehler')),
  zeitmarken jsonb,
  created_at timestamptz not null default now()
);
create index if not exists spb_aufnahmen_buch on public.spb_aufnahmen (buch_id, created_at);
alter table public.spb_aufnahmen enable row level security;

-- Authorship Trail: append-only, Hash-Kette je Buch.
create table if not exists public.spb_ereignisse (
  id bigint generated always as identity primary key,
  buch_id uuid not null references public.spb_buecher(id) on delete cascade,
  user_id uuid not null,
  abschnitt_id uuid,
  art text not null,
  daten jsonb not null default '{}',
  vorgaenger_hash text,
  hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists spb_ereignisse_buch on public.spb_ereignisse (buch_id, id);
alter table public.spb_ereignisse enable row level security;

create or replace function public.spb_ereignis_kette() returns trigger language plpgsql set search_path = '' as $$
declare v text;
begin
  select e.hash into v from public.spb_ereignisse e where e.buch_id = new.buch_id order by e.id desc limit 1;
  new.vorgaenger_hash := v;
  new.created_at := now();
  new.hash := encode(extensions.digest(coalesce(v,'') || '|' || new.buch_id::text || '|' || coalesce(new.abschnitt_id::text,'') || '|' || new.art || '|' || new.daten::text || '|' || new.created_at::text, 'sha256'), 'hex');
  return new;
end $$;
drop trigger if exists spb_ereignis_kette on public.spb_ereignisse;
create trigger spb_ereignis_kette before insert on public.spb_ereignisse
  for each row execute function public.spb_ereignis_kette();

create or replace function public.spb_ereignis_append_only() returns trigger language plpgsql set search_path = '' as $$
begin
  raise exception 'Ereignisprotokoll ist append-only';
end $$;
drop trigger if exists spb_ereignis_append_only on public.spb_ereignisse;
create trigger spb_ereignis_append_only before update on public.spb_ereignisse
  for each row execute function public.spb_ereignis_append_only();

-- Usage Metering mit kalkulierten Kosten; idempotent über schluessel.
create table if not exists public.spb_verbrauch (
  id bigint generated always as identity primary key,
  user_id uuid not null,
  buch_id uuid,
  funktion text not null,
  anbieter text not null,
  modell text,
  input_tokens integer not null default 0,
  output_tokens integer not null default 0,
  minuten numeric not null default 0,
  zeichen integer not null default 0,
  kosten_cent numeric not null default 0,
  preis_version text,
  ok boolean not null default true,
  schluessel text unique,
  created_at timestamptz not null default now()
);
create index if not exists spb_verbrauch_user on public.spb_verbrauch (user_id, created_at);
alter table public.spb_verbrauch enable row level security;

insert into storage.buckets (id, name, public) values ('werkstatt', 'werkstatt', false)
on conflict (id) do nothing;
