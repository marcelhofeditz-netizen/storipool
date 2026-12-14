-- Oma-Modus: Erinnerung an die Buch-Besitzerin, wenn ein Erzähler-Link ruht (Marcel 13.12.2026).
-- Läuft im stündlichen Lauf /api/cron/vorgaenge; höchstens 3 Erinnerungen je Link, frühestens alle 14 Tage.
alter table public.spb_erzaehl_links add column if not exists erinnert integer not null default 0;
alter table public.spb_erzaehl_links add column if not exists erinnert_at timestamptz;
