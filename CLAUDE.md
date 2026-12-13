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
- **Offene Vorgänge (Marcel 08.12.2026, portiert aus der bot-vorlage):** `src/lib/offene-vorgaenge*.ts`, Tabellen `spb_vorgaenge` und `spb_mail_abmeldung` (Migration 0102). Gemeldet: angelegtes Buch (`buchAnlegen`, Titel bewusst nur „Dein Buch“), erledigt beim Einreichen (`herkunftPruefen` mit Status eingereicht). Stündlicher Lauf pg_cron → `POST /api/cron/vorgaenge` (Header `x-job-key` = Vault `spb_vorgaenge_key`), Erinnerung nach 2 und 7 Tagen, höchstens zwei je Buch, eine Mail je Nutzer in 20 h, Abmelden mit einem Klick (`GET /api/cron/vorgaenge?aus=<token>`). Nie Buchinhalte in Mails.

## Pakete & Lektorat (Marcel 10.12.2026)
`src/lib/pakete/` – E-Book/Hörbuch/Komplett (Upgrade rechnet bezahltes Paket an) und menschliches Korrektorat (2,90 €/NS) / Lektorat (5,90 €/NS, min. 49 €) per Stripe Checkout im Browser. Tabelle `spb_bestellungen` (Migration 0103). Schalter: Env `SPB_PAKETE_AKTIV=1` (aus = nichts sichtbar, Preisseite zeigt weiter „vormerken“). Bezahlte Bestellung → Mail an Marcel; Rücksprung `/api/pakete/zurueck`, Abgleich im stündlichen `/api/druck/abgleich`. Erfüllung (ISBN, Stores, Lektor:in) ist noch manuell.
- **Launch-Kit, Vorschau, Rechner, Übersetzung (Marcel 10.12.2026):** `src/lib/launch/kit.ts` (KI, kostenlos, Tabelle `spb_launchkits`, Migration 0104; Prompt `launch-v1`; Download als Markdown), Satz-Vorschau `/api/web/vorschau` (A5-PDF aus `druck/satz.ts`, auch für Werkstatt-Bücher über `buchtext.ts`), Tantiemenrechner `pakete/tantiemen.ts` (Händler-/Druckwerte = Schätzungen), Übersetzung als Produkt `uebersetzung` (1,90 €/NS, Zielsprache in `spb_bestellungen.sprache`, hinter demselben Schalter). Bestell-Mail an Marcel enthält die To-do-Liste (ISBN/VLB, DNB-Pflichtexemplar, KI-Angabe je Store).
- **Hörbuch-Shop (Marcel 10.12.2026):** Verkauf von Marcels Hörbüchern direkt im Selfpublishbot (nicht mehr über offmarketpool.de/api/buecher): `src/lib/hoerbuch-shop.ts`, Formular `#hoerbuecher` → `POST /api/hoerbuch/checkout` → Stripe → `/kauf.html?session_id=` → `GET /api/hoerbuch/download` (signierte Links, 1 h); Mail mit Link zur Download-Seite einmal je Kauf (Tabelle `spb_hoerbuch_kaeufe`, Migration 0105; beim ersten Download-Abruf oder im stündlichen Abgleich). Dateien: `leserunde/eingang/<buch>/` (Die Rückkehr, Das Ganze) und `hoerbuecher/die-linie/Die_Linie_NN_*.mp3`. Gekennzeichnet als Vorab-Fassung (`VORAB_HINWEIS`); Gutscheine über Stripe-Promotion-Codes (`allow_promotion_codes`, 100 % ⇒ `no_payment_required` gilt als bezahlt). Neues Buch: Eintrag in `HOERBUECHER` + `SHOP` und Angebot im Formular.
- **Labels und Zukunft des Schreibens (Marcel 11.12.2026):** Jedes Buch zeigt Art (Autobiografisch/Roman/Sachbuch), Herkunftssiegel und ggf. „Arbeitsfassung“. Höchstes Siegel „Eigene Worte · KI als Hilfsmittel“ (`eigene_worte`) nur aus der Autorenwerkstatt im Verlagsmodus, wenn jeder Abschnitt freigegeben ist – kein Zertifikat, sondern dokumentierte Entstehung. Häkchen erst nach Nachweis.
- **Geschenkgutscheine (Marcel 13.12.2026):** Landingpage `/geschenk` (`public/geschenk.html`, Weihnachts-Funnel „Schenk Oma ihr eigenes Hörbuch“), `src/lib/gutschein.ts`, Tabelle `spb_gutscheine` (Migration 0106). Kauf ohne Konto: `POST /api/gutschein/checkout` → Stripe → `/api/gutschein/zurueck` → einmaliger Stripe-Coupon (amount_off = Paketwert, 3 Jahre) + Promotion-Code `SPB-XXXX-XXXX` (Stripe-Version 2024-06-20) → PDF (`/api/gutschein/pdf?session=`) und Mail mit PDF-Anhang an den Käufer, Info an Marcel. Einlösen im Paket-Checkout (`allow_promotion_codes`, `no_payment_required` gilt als bezahlt). Abgleich im stündlichen `/api/druck/abgleich`. Hinter demselben Schalter wie die Pakete.
- **Oma-Modus / Erzählen lassen (Marcel 13.12.2026):** Lebensgeschichten von Menschen ohne Konto und Technik. `src/lib/erzaehlen.ts` (Leitfaden mit 10 Lebensphasen, Prompts, rein), `src/lib/erzaehlen-dienst.ts` (Server), Tabellen `spb_erzaehl_links` und `spb_erzaehlungen` (Migration 0107). Seite `/erzaehlen/[token]` (große Schrift, ein großer Knopf, Bernd liest vor über Gemini-TTS im AI Gateway, Browser-Stimme als Ersatz) → `POST /api/erzaehlen/[token]?aktion=antwort|foto|weiter|vorlesen`. Sprache → Whisper (Gateway) → Antwort in `spb_erzaehlungen` + Rohtext (Diktat) beim Buch; nächste Frage von Claude (`SPB_ERZAEHLEN_MODELL`), sonst Leitfaden. Audio und Fotos werden nie gespeichert. Rollen: `erzaehler` und `familie` („Lena erinnert sich: …“). Web-App: „Lebensgeschichte von Oma, Opa …“ legt Buch + zwei Links an, je Buch Panel „Erzählen lassen“ mit WhatsApp-Teilen und „Kapitel aus den Erzählungen schreiben“ (`kapitelBauen`, wörtlich, nichts erfinden). Connector: `selfpublishbot_erzaehlen`.

## Releases (Marcel 13.12.2026)
- **Direkte Updates (expo-updates):** Reine Code-Änderungen der App (`mobile/src`, Texte, Bilder im JS-Bundle) gehen bei jedem Push auf `main` automatisch per `.github/workflows/app-update.yml` (`eas update --channel production`) auf die Handys – ohne Store-Version und ohne Prüfung. `runtimeVersion` = `fingerprint`: Ein Update erreicht nur Builds mit passendem nativen Stand, sonst bleibt es liegen. Adresse `updates.url` setzt `mobile/scripts/updates-url.mjs` nach `eas init` (in Build und Update gleich). Wirkt erst ab dem ersten Store-Build mit expo-updates.
- **Store-Releases gesammelt:** einmal pro Woche donnerstags für alle Bots zusammen (App Store und Google Play, Android direkt in Produktion) – und nur, wenn sich Natives geändert hat (neue Pakete mit nativem Code, Berechtigungen, Icon/Splash, `app.json`-Plugins, Expo-SDK) oder Store-Texte/Screenshots neu sind.
- **Sofort-Release** nur bei kritischen Fehlern (Absturz, Login kaputt, falsche Zahlen, Daten betroffen) – betroffener Bot einzeln.
