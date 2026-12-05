-- Leserunde: durchgehendes Hörbuch (mehrere MP3-Teile) statt Kapitel-MP3s
alter table spb_lr_runden add column if not exists hoerbuch jsonb;           -- [{pfad, start, dauer, kbps}]
alter table spb_lr_kapitel add column if not exists audio_start numeric;     -- Sekunde im Gesamt-Hörbuch
alter table spb_lr_kapitel add column if not exists audio_genau boolean;     -- true = per Transkript gefunden, false = geschätzt
alter table spb_lr_kapitel add column if not exists audio_abgleich jsonb;    -- Nachweis des Abgleichs
