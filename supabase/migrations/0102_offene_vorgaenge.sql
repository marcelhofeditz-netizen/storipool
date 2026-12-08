-- Angefangene, nicht beendete Vorgänge und Erinnerungen daran (src/lib/offene-vorgaenge*.ts, Marcel 08.12.2026).
-- Nur Service-Client. Gespeichert wird nur ein festgelegter Titel und ein Link der eigenen Website – nie Inhalte.
create table if not exists public.spb_vorgaenge (
  user_id uuid not null references auth.users (id) on delete cascade,
  art text not null check (length(art) between 1 and 80),
  ref text not null default '' check (length(ref) <= 80),
  titel text not null check (length(titel) between 1 and 80),
  link text check (link is null or length(link) <= 500),
  gestartet_at timestamptz not null default now(),
  erledigt_at timestamptz,
  erinnert smallint not null default 0 check (erinnert between 0 and 2),
  erinnert_at timestamptz,
  primary key (user_id, art, ref)
);
create index if not exists spb_vorgaenge_offen_idx on public.spb_vorgaenge (gestartet_at) where erledigt_at is null and erinnert < 2;
create index if not exists spb_vorgaenge_nutzer_idx on public.spb_vorgaenge (user_id, erinnert_at desc);
alter table public.spb_vorgaenge enable row level security;
revoke all on public.spb_vorgaenge from anon, authenticated;

-- Abmeldung von Erinnerungen (ein Klick, Token je Nutzer)
create table if not exists public.spb_mail_abmeldung (
  user_id uuid primary key references auth.users (id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  abgemeldet_at timestamptz
);
alter table public.spb_mail_abmeldung enable row level security;
revoke all on public.spb_mail_abmeldung from anon, authenticated;

-- Stündlicher Lauf aus pg_cron (Header x-job-key = Vault spb_vorgaenge_key)
select vault.create_secret(encode(extensions.gen_random_bytes(32), 'hex'), 'spb_vorgaenge_key', 'Erinnerung offene Vorgänge: Aufruf aus pg_cron – nie ändern')
where not exists (select 1 from vault.secrets where name = 'spb_vorgaenge_key');
create extension if not exists pg_net;
select cron.unschedule('spb-offene-vorgaenge') where exists (select 1 from cron.job where jobname = 'spb-offene-vorgaenge');
select cron.schedule('spb-offene-vorgaenge', '23 * * * *', $job$
  select net.http_post(
    url := 'https://www.selfpublishbot.de/api/cron/vorgaenge',
    headers := jsonb_build_object('content-type', 'application/json',
      'x-job-key', (select decrypted_secret from vault.decrypted_secrets where name = 'spb_vorgaenge_key' order by created_at desc limit 1)),
    body := '{}'::jsonb,
    timeout_milliseconds := 60000
  )
$job$);
