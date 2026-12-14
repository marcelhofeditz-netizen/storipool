-- Hörbuch automatisch erzeugen nach bezahltem Paket Hörbuch/Komplett (Marcel 13.12.2026).
-- Muster wie Leserunde: Textteile als Jobs, Worker aus pg_cron spricht sie (Gemini TTS über AI Gateway),
-- fertige Kapitel als MP3 im privaten Bucket, Download über Token-Link. RLS an, nur Service-Rolle.
create table if not exists public.spb_hoerbuch_auftraege (
  id uuid primary key default gen_random_uuid(),
  bestellung_id uuid not null unique references public.spb_bestellungen (id) on delete cascade,
  user_id uuid not null references auth.users (id) on delete cascade,
  buch_id uuid not null references public.spb_buecher (id) on delete cascade,
  email text,
  status text not null default 'laeuft' check (status in ('laeuft', 'fertig', 'fehler')),
  kapitel_anzahl integer not null default 0,
  teile_anzahl integer not null default 0,
  download_token text not null unique default encode(extensions.gen_random_bytes(24), 'hex'),
  fehler text,
  created_at timestamptz not null default now(),
  fertig_at timestamptz,
  mail_at timestamptz
);
create index if not exists spb_hoerbuch_auftraege_status_idx on public.spb_hoerbuch_auftraege (status, created_at);
alter table public.spb_hoerbuch_auftraege enable row level security;
revoke all on public.spb_hoerbuch_auftraege from anon, authenticated;

create table if not exists public.spb_hoerbuch_kapitel (
  auftrag_id uuid not null references public.spb_hoerbuch_auftraege (id) on delete cascade,
  nr integer not null,
  titel text,
  pfad text,
  primary key (auftrag_id, nr)
);
alter table public.spb_hoerbuch_kapitel enable row level security;
revoke all on public.spb_hoerbuch_kapitel from anon, authenticated;

create table if not exists public.spb_hoerbuch_teile (
  id bigint generated always as identity primary key,
  auftrag_id uuid not null references public.spb_hoerbuch_auftraege (id) on delete cascade,
  kapitel_nr integer not null,
  teil_nr integer not null,
  text text,
  status text not null default 'offen' check (status in ('offen', 'laeuft', 'fertig', 'fehler')),
  pfad text,
  versuche integer not null default 0,
  fehler text,
  updated_at timestamptz not null default now(),
  unique (auftrag_id, kapitel_nr, teil_nr)
);
create index if not exists spb_hoerbuch_teile_status_idx on public.spb_hoerbuch_teile (status, updated_at);
alter table public.spb_hoerbuch_teile enable row level security;
revoke all on public.spb_hoerbuch_teile from anon, authenticated;

create or replace function public.spb_hb_teile_holen(p_anzahl int)
returns setof public.spb_hoerbuch_teile
language sql
security definer
set search_path = ''
as $$
  update public.spb_hoerbuch_teile t set status = 'laeuft', versuche = t.versuche + 1, updated_at = now()
  where t.id in (
    select id from public.spb_hoerbuch_teile
    where status = 'offen'
       or (status = 'laeuft' and updated_at < now() - interval '10 minutes')
       or (status = 'fehler' and versuche < 4 and updated_at < now() - interval '2 minutes')
    order by auftrag_id, kapitel_nr, teil_nr
    limit p_anzahl
    for update skip locked
  )
  returning t.*;
$$;
revoke all on function public.spb_hb_teile_holen(int) from public, anon, authenticated;
grant execute on function public.spb_hb_teile_holen(int) to service_role;

insert into storage.buckets (id, name, public) values ('hoerbuecher-autoren', 'hoerbuecher-autoren', false)
on conflict (id) do nothing;

-- Worker jede Minute aus pg_cron (Header x-job-key = Vault spb_hoerbuch_key)
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'spb_hoerbuch_key', 'Hörbuch-Erzeugung: Aufruf aus pg_cron – nie ändern')
where not exists (select 1 from vault.secrets where name = 'spb_hoerbuch_key');
create extension if not exists pg_net;
select cron.unschedule('spb-hoerbuch-erzeugen') where exists (select 1 from cron.job where jobname = 'spb-hoerbuch-erzeugen');
select cron.schedule('spb-hoerbuch-erzeugen', '* * * * *', $job$
  select net.http_post(
    url := 'https://www.selfpublishbot.de/api/hoerbuch/erzeugen',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-job-key', (select decrypted_secret from vault.decrypted_secrets where name = 'spb_hoerbuch_key' order by created_at desc limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 300000
  )
  where exists (select 1 from public.spb_hoerbuch_auftraege where status = 'laeuft')
$job$);
