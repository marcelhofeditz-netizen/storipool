-- Leserunden (05.12.2026): Arbeitsfassungen privat mit Freunden teilen – lesen, hören, Feedback an der Stelle.
-- Zugriff nur über die Next-Routen mit Service-Role; anon/authenticated haben keine Rechte.

create table if not exists public.spb_lr_runden (
  id uuid primary key default gen_random_uuid(),
  token text not null unique,            -- privater Leselink
  admin_token text not null unique,      -- Auswertung für den Autor
  buch text not null,                    -- z. B. 'die-linie'
  titel text not null,
  untertitel text,
  autor text,
  fassung text not null,                 -- z. B. 'Fassung 3 – 5.12.2026'
  hinweis text,
  aktiv boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.spb_lr_kapitel (
  id bigint generated always as identity primary key,
  runde_id uuid not null references public.spb_lr_runden(id) on delete cascade,
  nr int not null,
  titel text not null,
  teil text,                             -- z. B. 'Erster Teil: Hinfahrt'
  text text,                             -- Absätze getrennt durch Leerzeile
  audio_pfad text,                       -- Pfad im Bucket 'leserunde'
  audio_status text not null default 'keins', -- keins | offen | fertig | fehler
  unique (runde_id, nr)
);

create table if not exists public.spb_lr_feedback (
  id bigint generated always as identity primary key,
  runde_id uuid not null references public.spb_lr_runden(id) on delete cascade,
  kapitel_nr int,
  name text not null,
  art text not null check (art in ('stelle','hoeren','kapitel','allgemein')),
  zitat text,
  sekunde int,
  text text,
  antworten jsonb,
  ip_hash text,
  created_at timestamptz not null default now()
);
create index if not exists spb_lr_feedback_runde_idx on public.spb_lr_feedback (runde_id, kapitel_nr, created_at);

create table if not exists public.spb_lr_tts_jobs (
  id bigint generated always as identity primary key,
  runde_id uuid not null references public.spb_lr_runden(id) on delete cascade,
  kapitel_nr int not null,
  teil_nr int not null,
  text text not null,
  status text not null default 'offen',  -- offen | laeuft | fertig | fehler
  pfad text,
  fehler text,
  versuche int not null default 0,
  updated_at timestamptz not null default now(),
  unique (runde_id, kapitel_nr, teil_nr)
);
create index if not exists spb_lr_tts_jobs_status_idx on public.spb_lr_tts_jobs (status, runde_id, kapitel_nr, teil_nr);

alter table public.spb_lr_runden enable row level security;
alter table public.spb_lr_kapitel enable row level security;
alter table public.spb_lr_feedback enable row level security;
alter table public.spb_lr_tts_jobs enable row level security;
revoke all on public.spb_lr_runden, public.spb_lr_kapitel, public.spb_lr_feedback, public.spb_lr_tts_jobs from anon, authenticated;

-- Privater Bucket für die Hörbuch-Dateien (signierte Links)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('leserunde', 'leserunde', false, 52428800, array['audio/mpeg'])
on conflict (id) do nothing;

-- Jobs sicher übernehmen (mehrere Worker gleichzeitig)
create or replace function public.spb_lr_jobs_holen(p_anzahl int)
returns setof public.spb_lr_tts_jobs
language sql
security definer
set search_path = ''
as $$
  update public.spb_lr_tts_jobs j set status = 'laeuft', versuche = j.versuche + 1, updated_at = now()
  where j.id in (
    select id from public.spb_lr_tts_jobs
    where status = 'offen'
       or (status = 'laeuft' and updated_at < now() - interval '10 minutes')
       or (status = 'fehler' and versuche < 4 and updated_at < now() - interval '2 minutes')
    order by runde_id, kapitel_nr, teil_nr
    limit p_anzahl
    for update skip locked
  )
  returning j.*;
$$;
revoke all on function public.spb_lr_jobs_holen(int) from public, anon, authenticated;
grant execute on function public.spb_lr_jobs_holen(int) to service_role;
