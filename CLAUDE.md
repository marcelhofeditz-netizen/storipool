# Selfpublishbot – Arbeitsregeln für Agenten

## App-Release (Playbook)
Claude-Sitzungen starten Workflows nicht direkt, sondern über Tags in der Commit-Nachricht auf `main`:
- `[app-build]` – baut iOS + Android bei EAS und reicht iOS automatisch ein (ASC-Schlüssel aus den Secrets).
- `[app-einreichen]` – reicht den neuesten iOS-Build bei App Store Connect ein.
- `[play]` – holt den neuesten Android-Build und gibt ihn direkt in die Play-Produktion.
Immer beide Stores (iOS und Android, Android direkt in Produktion). PRs direkt mergen, Migrationen selbst einspielen.

## Login
- **Anmeldung: nur die E-Mail** (Marcel 22.12.2026, wie im Offmarketpool): E-Mail → Einmal-Code → angemeldet, gleiche Eingabe für neue und bestehende Konten; kein Passwort, kein Name, kein AGB-Haken. AGB und Datenschutz stehen als Hinweis mit Links direkt an den Knöpfen, die Fassung wird nach der Anmeldung in den Zustimmungen gespeichert. „Weiter mit Google/Apple“ (`src/lib/anbieter.ts`, `/auth/anbieter`, `/auth/callback`) erscheint von selbst, sobald der Anbieter im Supabase-Projekt aktiv ist; Google nie in eingebetteten Browsern. Keine neuen Pflichtfelder oder Haken ohne Marcels Ok.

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

- **Erinnerung im Oma-Modus (Marcel 13.12.2026):** Ruht ein aktiver Erzähler-Link 7 Tage (bzw. nie genutzt), bekommt die Buch-Besitzerin eine Mail mit WhatsApp-Link zum erneuten Schicken (`erzaehlErinnerungFaellig`/`erzaehlErinnerungMail` rein/getestet in `erzaehlen.ts`, Lauf `erzaehlErinnerungen` in `erzaehlen-dienst.ts`, im stündlichen `/api/cron/vorgaenge`). Höchstens 3 je Link, frühestens alle 14 Tage, nicht bei eingereichten Büchern, gleiche Abmeldung wie die offenen Vorgänge (`spb_mail_abmeldung`). Spalten `spb_erzaehl_links.erinnert/erinnert_at` (Migration 0109). Nie Inhalte der Erzählungen in der Mail.

- **Leserunde-Abgleich mit Kostenbremse (Marcel 13.12.2026):** `/api/leserunde/abgleich` sucht Kapitelanfänge im Hörbuch per Whisper (AI Gateway). Früher brach ein Lauf bei schwer auffindbaren Kapiteln ohne Speichern ab und der nächste fing von vorn an – Endlosschleife (≈ 2,66 $/Std.). Jetzt höchstens `MAX_SEK_JE_AUFRUF` (900 s Audio) je Aufruf, je Kapitel höchstens `MAX_VERSUCHE` (2) abgebrochene Läufe, danach gilt die Schätzung (`audio_genau = false`). Der pg_cron-Job `leserunde-abgleich` ist pausiert – nur auf Marcels Wunsch wieder einschalten (`select cron.alter_job(3, active := true)`). **Neu gebaut 14.12.2026** (Anlass: Job lief trotzdem 5 h für ~14 $, weil abgebrochene Läufe nie als Versuch gespeichert wurden): Versuch wird **vor** dem Transkribieren gezählt, nach 2 Versuchen gilt die Schätzung ohne weitere Kosten, je Aufruf höchstens 600 s Audio und 200 s Laufzeit, dazu ein **Tagesbudget von 3600 s Audio (~0,36 $) über alle Bücher** (`spb_stt_budget`, atomar in `spb_config`, Migration 0114). Regeln rein/getestet in `src/lib/leserunde/bremse.ts`. **Entscheidung Marcel 14.12.2026: Die Schätzung reicht – der Job bleibt dauerhaft aus und wird nicht wieder eingeschaltet.**

## Releases (Marcel 13.12.2026)
- **Direkte Updates (expo-updates):** Reine Code-Änderungen der App (`mobile/src`, Texte, Bilder im JS-Bundle) gehen bei jedem Push auf `main` automatisch per `.github/workflows/app-update.yml` (`eas update --channel production`) auf die Handys – ohne Store-Version und ohne Prüfung. `runtimeVersion` = `fingerprint`: Ein Update erreicht nur Builds mit passendem nativen Stand, sonst bleibt es liegen. Adresse `updates.url` setzt `mobile/scripts/updates-url.mjs` nach `eas init` (in Build und Update gleich). Wirkt erst ab dem ersten Store-Build mit expo-updates.
- **Store-Releases gesammelt:** einmal pro Woche donnerstags für alle Bots zusammen (App Store und Google Play, Android direkt in Produktion) – und nur, wenn sich Natives geändert hat (neue Pakete mit nativem Code, Berechtigungen, Icon/Splash, `app.json`-Plugins, Expo-SDK) oder Store-Texte/Screenshots neu sind.
- **Sofort-Release** nur bei kritischen Fehlern (Absturz, Login kaputt, falsche Zahlen, Daten betroffen) – betroffener Bot einzeln.

- **Stimmenwahl Hörbuch (Marcel 13.12.2026):** Vor dem Kauf von Hörbuch/Komplett wählt der Kunde in der Web-App eine von sechs Stimmen (`src/lib/pakete/stimmen.ts`, Gemini-TTS-IDs mit deutschen Namen) und hört je Stimme eine kurze Probe (`/api/hoerbuch/stimmprobe?stimme=…`, einmal erzeugt, dann aus dem Bucket `hoerbuecher-autoren/stimmproben/`). Gespeichert in `spb_bestellungen.stimme` → `spb_hoerbuch_auftraege.stimme` (Migration 0111); nur Stimmen aus der Liste, sonst Standard Charon („Karl“). Dateien gelöschter Bücher räumt der stündliche `/api/cron/vorgaenge` weg (`verwaisteHoerbuecherLoeschen`, max. 20 Ordner je Lauf).

## Chat wie Claude (Marcel 13.12.2026)
- **Streaming:** `/api/app/chat` und `/api/web/chat` antworten mit `stream: true` im Body als NDJSON (`src/lib/chat-stream.ts`, `src/lib/chat-antwort.ts`): `text` (Textstück), `werkzeug` (Statuszeile „… läuft“), `runde` (neue Antwortrunde nach Werkzeugen), am Ende `ende` mit denselben Feldern wie die JSON-Antwort bzw. `fehler`. Ohne `stream` bleibt es JSON. Stopp-Knopf bricht den Lauf ab (`signal`).
- **Anzeige:** ruhig Wort für Wort (ca. 12 Wörter/s, holt bei Rückstand auf), keine halben Markdown-Zeichen, Mitscrollen nur bis der Anfang der Antwort oben steht, „Nach unten“-Pfeil. Antworten ohne Blase über die volle Breite, nur die eigene Nachricht in einer Blase.
- **Unter jeder Antwort:** Kopieren · Neu generieren (nur die letzte) · Daumen hoch/runter (`POST /api/feedback`, speichert nichts außer einer Log-Zeile mit Bewertung und Quelle).
- **Markdown:** Tabellen mit rechtsbündigen Zahlen, Überschriften, nummerierte Listen, Code. Neue Chat-Oberflächen (Website, Web-App, App) bekommen alles davon.
- **Mehrere Chats, Bearbeiten, Fehler (Marcel 13.12.2026):** Chats nur auf dem Gerät (Browser: localStorage mit Liste, max. 25; App: `chats.json` + `chat-<id>.json`, max. 40) – Liste mit Heute/Gestern/Letzte 7 Tage/Älter, Neuer Chat, Löschen. Eigene Nachricht bearbeiten (Stift bzw. langes Drücken, Pfeil hoch im leeren Feld, Esc bricht ab) – Verlauf ab dort wird neu erzeugt, Belege bleiben. Startbildschirm grüßt nach Tageszeit. Fehler stehen im Chat mit „Nochmal versuchen“. Code-Blöcke und Tabellen haben Kopieren (Tabelle als TSV für Excel + CSV), externe Links erscheinen als Quellen-Karten. Bilder per Einfügen oder Ziehen landen als Vorschau über dem Eingabefeld. Kein Server-Speicher für Chats.
- **Runde 3 (Marcel 13.12.2026, „alles wie Claude“):** Das Modell hängt `[[VORSCHLAEGE: a | b | c]]` an (`VORSCHLAG_REGEL` in `src/lib/gedaechtnis.ts`); `chatLauf` nimmt die Zeile aus der Antwort und liefert `vorschlaege` (Knöpfe unter der letzten Antwort, beim Strömen ausgeblendet). Suche in der Chat-Liste, Teilen als Text und als PDF (Druckdialog), Vorlesen je Antwort und Sprachmodus (zuhören → senden → vorlesen → zuhören; Browser: Web Speech, App: expo-speech-recognition + expo-speech, keine Audiodaten an uns). **Gedächtnis** und **Chats auf allen Geräten** sind opt-in im Konto, Standard aus, mit Einwilligungstext und Version (`GEDAECHTNIS_VERSION`, `SYNC_VERSION`); Ausschalten löscht die Daten sofort. Tabellen `<slug>_optionen`, `_gedaechtnis` (max. 60 Einträge à 300 Zeichen, Ausweis-/Steuer-/Kontonummern abgewiesen), `_chats` (max. 100, ohne Bilder/PDFs), Dienst `src/lib/gedaechtnis-dienst.ts`, Routen `/api/gedaechtnis` und `/api/chats` (Cookie bzw. Bearer), Connector-Werkzeug `<slug>_gedaechtnis` (wirkt nur, wenn eingeschaltet). App-Teil braucht den nächsten Donnerstags-Store-Build (expo-speech ist nativ). Bilder einfügen geht in der App nicht (React Native).

## Weg zum Ziel (Marcel 14.12.2026)
Weg-Leiste wie in der Bot-Vorlage: `src/lib/weg.ts` (Kopie), Konfiguration `src/lib/buch-weg.ts` (Buch anlegen → Erzählen & schreiben → Herkunft & einreichen → Veröffentlichen, Preise aus `pakete/preis.ts`), Stand über `GET /api/weg` (nur Zählungen, nie Buchinhalte). Web `src/app/app/weg-leiste.tsx`, App `mobile/src/components/MeinWeg.tsx` (Chat-Start, Meine Bücher) – in der App ohne Beträge („kostenpflichtig“, Store-Regeln).

## Schaufenster (Marcel 20.12.2026)
`/app?schaufenster=1` zeigt die echte Web-App ohne Login mit dem Beispielbuch „Lenas erstes Buch“ (Demo-Manuskript `src/lib/werkstatt/demo-text.ts`) – für Werbespots und neugierige Besucher. Daten rein und getestet in `src/lib/schaufenster.ts` (Preise aus `pakete/preis.ts`, nie erfunden), im Browser über `src/app/app/schaufenster-shim.ts`: lesende Aufrufe aus den Beispieldaten, jedes Schreiben 403 mit Hinweis „kostenlos anmelden“, unbekannte API-Aufrufe gehen nie ans Netz. Echt bleiben nur der anonyme Web-Chat (`/api/web/chat`, nur Beraten) und Feedback. Keine DB-Zugriffe, keine KI-Kosten außer dem anonymen Chat. Neue lesende API-Aufrufe der Web-App ⇒ Beispielantwort in `schaufensterDaten` ergänzen.

## Lesbare Seiten (Produkt-Wache 27.12.2026)
- Jede id auf der Startseite nur einmal: „Buch schreiben“ (`#start`) springt zum Chat oben, der Schlussabschnitt heißt `#schluss`.

## Kostenlose Werkzeuge ehrlich und mit nächstem Schritt (Bot-Wache 29.12.2026)
- `/api/bot` fragt Claude direkt (`ANTHROPIC_API_KEY`, Haiku 5.5 ohne Nachdenken), das AI Gateway ist nur Reserve. Fällt die KI aus, gibt es einen Fehler mit Weg in den Chat, nie wieder feste Textvorlagen als „KI-Vorschläge“. Nur Cover-Motive gehen auch ohne KI.
- Nach jedem Ergebnis führt ein Knopf mit `/#frage=…` in den Chat: Idee, Titel oder Gliederung stehen im Eingabefeld, abgeschickt wird erst vom Nutzer. `#bot` ist ausgeblendet, nie darauf verlinken. Test `werkzeuge.test.ts`.
- Am Handy steht das Eingabefeld des Chats über den Knöpfen (volle Breite).
- `build.py` ist veraltet: Seiten in `public/` direkt ändern, das Skript nicht laufen lassen.

## Vom Gast-Chat zum gespeicherten Buch (Bot-Wache 29.12.2026)
- Gäste sehen ab der zweiten Frage (oder sobald Bernd vom Anmelden spricht) unter der letzten Antwort „Speichern und weiterschreiben“ → `/login?next=/app`. Dort steht derselbe Chat mit „Buch anlegen und speichern“ (`weiterSpeichern` in `web-chat.js`). Vorher endete der Weg dort ohne nächsten Schritt, obwohl Bernd das Anlegen zugesagt hatte.
- Angelegt wird nur auf Tipp, nie von selbst. Bernds Hinweis (`WEB_LOGIN_HINWEIS`) nennt genau diese Knopftexte, Test `chat-zum-buch.test.ts`.
- Gemerkt wird nur die Chat-Kennung im Browser (`selfpublishbot-gast-chat`). Ereignisse nur mit Namen: `chat_speichern`, `chat_buch_anlegen`.

## Werkstatt: erst der Text, dann die Aufnahme (Bot-Wache 30.12.2026)
- Ohne `ELEVENLABS_API_KEY` wird eine Aufnahme gespeichert, aber nicht in Text umgewandelt, und ohne Text gibt es kein Lektorat. Der rote Aufnehmen-Knopf führte dort in eine Sackgasse, die Meldung versprach ein späteres Transkript. `GET /api/werkstatt?abschnitt=` liefert jetzt `transkription`: Fehlt sie, steht das Textfeld vorn (Diktat über die Handy-Tastatur) und die Aufnahme ist freiwilliger Nachweis. Mit Schlüssel erscheint von selbst wieder der Aufnehmen-Knopf.
- Text aus dem Feld bleibt „Selbst geschrieben“, nie „Diktat“ (Herkunft). Die Spracherkennung des Browsers hier erst einbauen, wenn der Datenschutztext sie nennt.
- Links wie `/app#konto` wechseln den Bereich auch in der schon geöffneten App (`hashchange`). Kommt eine Frage, während Bernd noch schreibt, landet sie im Eingabefeld. Test `werkstatt-diktat.test.ts`.

## Ohne Konto nie vor einer leeren Anmeldung (Bot-Wache 30.12.2026)
- „Buch starten“ und „Meine Bücher“ führen Gäste über `/app` zur Anmeldung. Dort steht jetzt „Erst ohne Anmeldung mit Bernd reden“ (`/login?next=/app&gast=1` → `/#chat`). Wer aus dem Chat, von Claude/ChatGPT oder aus der App kommt, sieht den Link nicht.
- `/weiter` (Übergabe von Geschwister-Bots) führt Gäste in den Chat der Startseite, die Frage steht im Feld.
- Fragen aus der Web-App („Weiterschreiben“) warten in `window.selfpublishbotFrage`, bis der Chat geladen ist. Vorher gingen sie verloren, wenn man direkt auf „Meine Bücher“ eingestiegen war.
- `/geschenk` und `/preise` versprechen nichts mit Datum: „Kommt garantiert vor Weihnachten an“ stand nach dem Fest noch da. Saisontexte nur mit festem Enddatum. Test `gast-weg.test.ts`.

## Besucherzählung ohne persönliche Links (Produkt-Wache 30.12.2026, wie Offmarketpool)
- Next-Seiten zählen über `src/app/besucher-zaehlung.tsx` (Regeln rein in `src/lib/zaehlung.ts`), nie wieder über `t.js` im Layout: Das Skript schickt bei jedem Seitenwechsel die volle Adresse, bei `/partner/<token>` wäre das der Zugang selbst. `window.vlEvent` bleibt gleich. Statische Seiten in `public/` behalten `t.js`.
- Neue Seite mit Token im Pfad ⇒ in `PERSOENLICHE_BEREICHE` eintragen, sonst schlägt `besucherzaehlung.test.ts` fehl.
- `ignoreCommand` in `vercel.json` (Marcel 30.12.2026): Vercel baut nur `main` und `vorschau/*`. Vor dem Merge deshalb `npm run build` in der Sitzung.

## Startseite: Chat zuerst (Bot-Wache 30.12.2026)
- Das Eingabefeld lag am Handy bei rund 2.000 px, hinter Bild, Text und fünf Karten. Reihenfolge jetzt: Überschrift, Kurztext, Chat, dann die Produktkarten. Das Feld ist am Handy (390 × 844, auch 390 × 664 und 375 × 667) und am Computer (1366 × 768) ohne Scrollen zu sehen. Neues nie wieder davor einschieben, Test `chat-zuerst.test.ts`.
- „Buch starten“ springt in den Chat (`data-chat-start`), nicht zur Anmeldung. Angemeldete kommen über „Meine Bücher“ in die App.
- Der BETA-Hinweis steht im leeren Chat unter den Vorschlägen, sobald geschrieben wird wieder oben. Er bleibt immer sichtbar.
- Ereignis nur mit Namen: `chat_frage` (erste Frage auf der Website, nie der Inhalt).

## Nach der ersten Frage (Bot-Wache 31.12.2026)
- Bernd nannte schon in der ersten Antwort den Knopf „Speichern und weiterschreiben“, der Knopf fehlte aber: „nicht angemeldet“ und „meldest dich an“ passten nicht auf die Suche nach „anmeld“. Muster `VOM_ANMELDEN` in `web-chat.js`, neue Formulierungen in `erste-antwort.test.ts` ergänzen.
- Bei der ersten Frage kommt der Chat nach oben, wenn er sonst nicht ganz zu sehen wäre. Am Handy passen Antwort und Eingabefeld zusammen auf den Bildschirm (`.fbc-log`, Höhe nach Bildschirm). Nicht in der Web-App.
- Unbekannte Adressen zeigen `src/app/not-found.tsx` auf Deutsch mit Weg zurück.

## Von der Preisseite zum Paket (Bot-Wache 31.12.2026)
- „Jetzt buchen“ führte Gäste kommentarlos zur Anmeldung, und der Anker `#buecher` ging beim Anmelden verloren: Danach stand man im Chat statt bei den Paketen. Jetzt `/app?bereich=buecher` → Anmeldung mit Erklärung (ein Paket gehört zu einem Buch) → „Meine Bücher“. Ohne Buch steht dort „Buch anlegen“. Ziele hinter der Anmeldung nie nur als `#…` verlinken. Preise und Bezahlung unverändert.
- Lädt `web-chat.js` nicht, holen Startseite und Web-App die Datei einmal neu und sagen sonst, was zu tun ist. Ereignis nur mit Namen: `chat_fehlt`. Test `preise-zum-paket.test.ts`.

## Ziele hinter # und Ratgeber-Knöpfe (Bot-Wache 01.01.2027)
- Links wie `/app#konto`, `/app#buecher` (Erinnerungsmail, Connector) und `/app#werkstatt` landeten nach der Anmeldung im Chat. `AnkerBehalten` auf der Anmeldeseite nimmt den Bereich mit; neue Reiter der Web-App in `ANKER` (`src/lib/redirect.ts`) ergänzen.
- Die Knöpfe der Ratgeber springen nie nur zum leeren Chat: `/#frage=…` mit einer passenden ersten Nachricht, abgeschickt wird erst vom Nutzer. Versprochen wird nur, was Bernd im Chat kann (keinen Einband). Test `ziel-nach-anmeldung.test.ts`.

## Bernds erste Antwort: erst die Frage (Produkt-Wache 01.01.2027)
- Die erste Antwort begann mit Sätzen zu Speichern, E-Mail-Code und Passwort, Bernds Frage lag am Handy unter dem Bildrand. `WEB_ERSTE_ANTWORT` (`src/lib/web-chat.ts`): höchstens 60 Wörter, genau eine Frage als letzter Satz, Anmelden nur auf Nachfrage. Ab der zweiten Antwort kommt der Hinweis einmal kurz, dort steht auch der Knopf. Neue Hinweise an Gäste nie in die erste Antwort.

## Gliederung im Chat lesbar (Bot-Wache 01.01.2027)
- Bernds Gliederung als Tabelle war am Handy 1.400 px hoch, mit Wörtern wie „Rüc/kbli/ck“, grau und fett. Zwei Ursachen in `web-chat.js`: `overflow-wrap:anywhere` in den Zellen und der Klassenname `tab`, den `site.css` für Reiter benutzt. Klassen im Chat immer mit `fbc-` beginnen, Tabellenzellen nie mit `anywhere` (gilt für Website und Web-App).
- `WEB_GLIEDERUNG` (`src/lib/web-chat.ts`): Gliederungen als nummerierte Liste, Tabellen nur auf Wunsch und mit höchstens drei Spalten. Test `gliederung-lesbar.test.ts`.

## Links im Chat und veraltete Aussagen (Bot-Wache 02.01.2027)
- „Schau auf …/geschenk.“: Der Punkt am Satzende gehörte zum Link, im Text und am Knopf, und führte auf „Diese Seite gibt es nicht“. Satzzeichen fallen jetzt weg (`inline` in `web-chat.js`, `linksAusText` in `src/lib/app-chat.ts`, gilt auch für die App).
- Knöpfe unter Bernds Antwort hießen nur „Öffnen“. Namen stehen in `LINK_NAMEN` (`web-chat.js`), neue Ziele dort ergänzen. Ohne Namen kein Knopf, der Link bleibt im Text. Neben „Speichern und weiterschreiben“ steht kein zweites „Anmelden“.
- `/connector` sagte „Dein Buch entsteht nicht auf dieser Website“, der Chat-zu-Buch nannte den Connector „bald“, die Preisseite vertröstete neben „Jetzt buchen“ auf den Alpha-Start. Ankündigungen entfernen, sobald es die Sache gibt. Test `knoepfe-mit-namen.test.ts`.
