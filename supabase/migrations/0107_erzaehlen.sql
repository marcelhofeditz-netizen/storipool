-- Oma-Modus (Marcel 13.12.2026): Erzähl-Links ohne Login. Wer das Buch angelegt hat (z. B. die Enkelin),
-- lädt die erzählende Person (Oma) und die Familie per Link ein. Bernd stellt Fragen, die Antworten werden
-- transkribiert und als Rohtext (Diktat) im Buch gesichert. Audio und Fotos werden nicht gespeichert.
create table if not exists public.spb_erzaehl_links (
  id uuid primary key default gen_random_uuid(),
  buch_id uuid not null references public.spb_buecher(id) on delete cascade,
  user_id uuid not null,
  token text not null unique,
  rolle text not null default 'erzaehler' check (rolle in ('erzaehler', 'familie')),
  name text not null,
  anrede text not null default 'du' check (anrede in ('du', 'sie')),
  aktiv boolean not null default true,
  letzte_frage text,
  letzte_phase text,
  foto_beschreibung text,
  zuletzt_at timestamptz,
  created_at timestamptz not null default now()
);
create index if not exists spb_erzaehl_links_buch on public.spb_erzaehl_links (buch_id);

create table if not exists public.spb_erzaehlungen (
  id uuid primary key default gen_random_uuid(),
  buch_id uuid not null references public.spb_buecher(id) on delete cascade,
  link_id uuid references public.spb_erzaehl_links(id) on delete set null,
  von text not null,
  rolle text not null,
  frage text,
  phase text,
  antwort text not null,
  quelle text not null default 'sprache' check (quelle in ('sprache', 'text')),
  foto_beschreibung text,
  sekunden integer,
  kapitel_nr integer,
  created_at timestamptz not null default now()
);
create index if not exists spb_erzaehlungen_buch on public.spb_erzaehlungen (buch_id, created_at);
create index if not exists spb_erzaehlungen_link on public.spb_erzaehlungen (link_id, created_at);

alter table public.spb_erzaehl_links enable row level security;
alter table public.spb_erzaehlungen enable row level security;
revoke all on public.spb_erzaehl_links from anon, authenticated;
revoke all on public.spb_erzaehlungen from anon, authenticated;
