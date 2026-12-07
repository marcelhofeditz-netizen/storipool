-- Partnerbereich (07.12.2026, Marcel): Verlage und Literaturagenturen melden sich selbst an (/partner),
-- freigeschaltet erst nach Prüfung durch das Team. Zugriff nur serverseitig (service_role).
create table if not exists public.spb_partner (
  id uuid primary key default gen_random_uuid(),
  art text not null check (art in ('verlag', 'agentur')),
  name text not null,
  firma text,
  email text not null,
  erlaubnis text not null,
  aktiv boolean not null default false,
  telefon text, website text, region text, beschreibung text,
  leistungen text[] not null default '{}',
  preise jsonb not null default '[]'::jsonb,
  eingeladen_at timestamptz, profil_aktualisiert_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists spb_partner_email on public.spb_partner (lower(email));
alter table public.spb_partner enable row level security;
revoke all on public.spb_partner from anon, authenticated;
grant select, insert, update, delete on public.spb_partner to service_role;
create table if not exists public.spb_partner_dateien (
  id uuid primary key default gen_random_uuid(),
  partner_id uuid not null references public.spb_partner(id) on delete cascade,
  art text not null check (art in ('kostenvoranschlag', 'preisliste', 'foto', 'logo', 'nachweis', 'sonstiges')),
  name text not null,
  pfad text not null unique,
  groesse integer,
  created_at timestamptz not null default now()
);
create index if not exists spb_partner_dateien_partner on public.spb_partner_dateien (partner_id, created_at desc);

alter table public.spb_partner_dateien enable row level security;
revoke all on public.spb_partner_dateien from anon, authenticated;
grant select, insert, update, delete on public.spb_partner_dateien to service_role;

-- Privater Speicher für Partner-Unterlagen (nur service_role; Upload über signierte Links aus /api/partner/dateien).
insert into storage.buckets (id, name, public, file_size_limit)
values ('spb-partner', 'spb-partner', false, 26214400)
on conflict (id) do nothing;
