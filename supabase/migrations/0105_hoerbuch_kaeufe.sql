-- Hörbuch-Käufe: merkt sich, wem der Download-Link per Mail geschickt wurde (eine Mail je Kauf).
create table if not exists public.spb_hoerbuch_kaeufe (
  session_id text primary key,
  produkt text not null,
  email text,
  mail_at timestamptz,
  created_at timestamptz not null default now()
);
alter table public.spb_hoerbuch_kaeufe enable row level security;
revoke all on public.spb_hoerbuch_kaeufe from anon, authenticated;
