# Autorenwerkstatt – Fortschritt

Nur Abgeschlossenes als „fertig“ markieren.

| # | Schritt | Status | Notiz |
| --- | --- | --- | --- |
| 1 | Konzeptpapier, Spezifikation, Migration 0100 im Repo | fertig (06.12.2026) | Migration eingespielt; Hash-Kette und Unveränderlichkeit per SQL geprüft |
| 2 | Import MD/TXT + Abschnittsbildung, Connector-Werkzeuge | fertig (06.12.2026) | `src/lib/werkstatt/`, Werkzeuge _werkstatt_import/_uebersicht/_abschnitt/_struktur, 8 Tests; DOCX/PDF-Upload kommt mit Schritt 3 (Web-App) |
| 3 | Werkstatt-Ansicht Web-App (Vorlesen, Aufnahme, Transkript, Vergleich, Freigabe) | fertig (06.12.2026) | /app#werkstatt: Import DOCX/MD/TXT, Dashboard, 3 Spalten (mobil Tabs), Aufnahme direkt in privaten Bucket, Vorlesen über /api/speak |
| 4 | Bernd-Interview + Lektorat Stufe 1–4 mit Verlagsmodus | fertig (06.12.2026) | `lektorat.ts` (Prompt v1, Zod-Schema), `arbeit.ts`; Connector: _fassung, _lektorat, _pruefen, _freigeben |
| 5 | Ereignisprotokoll, Usage Metering, DOCX- und Entstehungs-Export | fertig (06.12.2026) | Preise in `verbrauch.ts` sind Schätzwerte (Version 2026-12-06-schaetzung) |
| 6 | App: Werkstatt-Tab, beide Stores | eingereicht (06.12.2026): iOS 1.3.0 (8) in App Review, Android 1.3.0 (8) erstmals in Produktion (DE/AT/CH) bei Google in Prüfung | App 1.3.0: Tab „Werkstatt“ (Dashboard, Kapitel, Weiterarbeiten) und Abschnitt (Original/Vorlesen, Bernd-Interview, Aufnahme → privater Speicher → Transkript, Lektorat 1–4, Prüfen, Freigeben). iOS nimmt bei gesperrtem Bildschirm weiter auf; Android hält den Bildschirm wach (kein Vordergrunddienst, keine Play-Deklaration). Datenschutz und Store-Datenangaben um Audio ergänzt; Konto-Löschung entfernt Werkstatt-Aufnahmen |
| 7 | Pilot: 10 Abschnitte „Die Immobilienlüge“ | läuft | Buch neu segmentiert (59 Kapitel, 173 Abschnitte, Text per Hash geprüft); erste Aufnahme steht aus |

## Pilot-Log

- 06.12.2026: Erster Import „Psychologie beim Immobilienkauf“ (Arbeitsfassung 14.11.2026) ergab 340 Kapitel – Word-Überschrift 2 wurde als Kapitel gelesen. Behoben: nur Überschrift 1 = Kapitel, Überschrift 2+ = bevorzugte Abschnittsgrenze; Wort-Heuristik nur ohne echte Überschriften; Inhaltsverzeichnis ignoriert. Neu-Import: 59 Kapitel, 173 Abschnitte (Median 320 Wörter).

## Bekannte Einschränkungen

- Hash-Kette erkennt nachträgliche Änderungen in der Datenbank, beweist aber weder Zeitpunkt noch Identität.
- Transkription über ElevenLabs Scribe (`ELEVENLABS_API_KEY`); live erst mit erster echter Aufnahme getestet. Ohne Schlüssel bleibt die Aufnahme gespeichert, Transkript fehlt.
- PDF-Import seit 06.12.2026 (`pdf.ts`, unpdf): Kapitel aus Schriftgröße, Zwischenüberschriften aus eigener Schrift, Kopf-/Fußzeilen und Seitenzahlen am Seitenrand entfernt, Silbentrennung aufgelöst. Test mit „Psychologie beim Immobilienkauf“ (PDF, 279 Seiten): 60 Kapitel, 194 Abschnitte. Scans ohne Textebene werden abgelehnt. ZIP-Autorenarchiv seit 06.12.2026 (`archiv.ts`: Hauptarchiv mit Manuskript, Entstehung, Abschnitten als Markdown, Protokoll, Profil; Aufnahmen in Teilen à 45 MB, bis 600 MB je Export; im privaten Speicher, Links 1 Stunde; Web und Connector)., Autorenprofil seit 06.12.2026 (Migration 0101, `profil.ts`, Prompt v2: fließt als Material in Lektorat und Interview ein; KI-Vorschlag aus Manuskript-Stichprobe, gespeichert nur nach Bestätigung; Web-App und Connector, App folgt). Herkunft pro Absatz seit 06.12.2026 (bei Prüfung und Freigabe gespeichert, in Web-App, App ab nächstem Build, Connector und Entstehungsdokumentation).
- Mobile Browser stoppen Aufnahmen bei gesperrtem Bildschirm. Native App: iOS nimmt im Hintergrund weiter auf, Android nur bei eingeschaltetem Bildschirm (Hintergrund bräuchte Vordergrunddienst + Play-Deklaration mit Video).
- Datenschutztext zu ElevenLabs/Anthropic (Standardvertragsklauseln) ist anwaltlich noch nicht geprüft.
- Kostenwerte sind kalkuliert, nicht mit Rechnungen abgeglichen.

## 11.12.2026 – Siegel „Eigene Worte · KI als Hilfsmittel“
- Viertes, höchstes Herkunftssiegel `eigene_worte` nur für Werkstatt-Bücher im Verlagsmodus, wenn alle Abschnitte freigegeben sind (`src/lib/werkstatt/siegel.ts`, in `herkunftPruefen`).
- Website: Abschnitt „Die Zukunft des Schreibens“ (zwei Wege), Labels je Buch im Regal (Art, Herkunft, Arbeitsfassung).
- Pilot „Psychologie beim Immobilienkauf“: 0 von 517 Abschnitten freigegeben – Label ohne Häkchen, Hinweis „Nachweis läuft“.
