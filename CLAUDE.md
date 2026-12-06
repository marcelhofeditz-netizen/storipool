# Selfpublishbot – Arbeitsregeln für Agenten

## App-Release (Playbook)
Claude-Sitzungen starten Workflows nicht direkt, sondern über Tags in der Commit-Nachricht auf `main`:
- `[app-build]` – baut iOS + Android bei EAS und reicht iOS automatisch ein (ASC-Schlüssel aus den Secrets).
- `[app-einreichen]` – reicht den neuesten iOS-Build bei App Store Connect ein.
- `[play]` – holt den neuesten Android-Build und gibt ihn direkt in die Play-Produktion.
Immer beide Stores (iOS und Android, Android direkt in Produktion). PRs direkt mergen, Migrationen selbst einspielen.

## Login
Login-Code kommt per eigener Mail über Resend (`src/lib/login-code.ts`, Schlüssel im Vault `selfpublishbot_resend_key`),
Absender `login@selfpublishbot.de`, solange die Domain bei Resend nicht verifiziert ist `login@offmarketpool.de`.
`SUPABASE_SERVICE_ROLE_KEY` in Vercel muss der geheime Schlüssel (`sb_secret_…`) sein, nie der Publishable Key.

## Regal in der App
Buchdetails (Klappentext, Leseprobe, Hörprobe, Kauf) aus `public/regal/katalog.json`. Neue Bücher dort ergänzen.
In-App-Kauf erst, wenn die vollen Hörbücher lieferbar sind (`kauf.lieferbar`) und die Produkte in App Store Connect/Play Console angelegt sind.

## Autorenwerkstatt
Vor jeder Arbeit daran `AUTORENWERKSTATT_SPEC.md` lesen und `AUTORENWERKSTATT_PROGRESS.md` aktualisieren.
Konzeptpapier: `SELFPUBLISHBOT_MASTER_SPEC.md`; bei Widerspruch gilt Strategie V3.1 (siehe Spec).
Originaltexte, Fassungen und Ereignisse sind unveränderlich (Trigger in Migration 0100) – nie umgehen.
Preise/Abos nur hinter Feature Flag, nichts öffentlich ohne Marcels Ok.
