-- Hörprobe automatisch (Marcel 13.12.2026): ca. 3 Minuten vom Anfang des ersten Kapitels, Teilen-Link mit eigenem Token
-- (der Download-Token für das ganze Hörbuch wird nie geteilt).
alter table public.spb_hoerbuch_auftraege add column if not exists hoerprobe_pfad text;
alter table public.spb_hoerbuch_auftraege add column if not exists probe_token text not null default encode(extensions.gen_random_bytes(16), 'hex');
create unique index if not exists spb_hoerbuch_auftraege_probe_token_idx on public.spb_hoerbuch_auftraege (probe_token);
