# Autorenwerkstatt – Fortschritt

Nur Abgeschlossenes als „fertig“ markieren.

| # | Schritt | Status | Notiz |
| --- | --- | --- | --- |
| 1 | Konzeptpapier, Spezifikation, Migration 0100 im Repo | fertig (06.12.2026) | Migration eingespielt; Hash-Kette und Unveränderlichkeit per SQL geprüft |
| 2 | Import MD/TXT + Abschnittsbildung, Connector-Werkzeuge | fertig (06.12.2026) | `src/lib/werkstatt/`, Werkzeuge _werkstatt_import/_uebersicht/_abschnitt/_struktur, 8 Tests; DOCX/PDF-Upload kommt mit Schritt 3 (Web-App) |
| 3 | Werkstatt-Ansicht Web-App (Vorlesen, Aufnahme, Transkript, Vergleich, Freigabe) | fertig (06.12.2026) | /app#werkstatt: Import DOCX/MD/TXT, Dashboard, 3 Spalten (mobil Tabs), Aufnahme direkt in privaten Bucket, Vorlesen über /api/speak |
| 4 | Bernd-Interview + Lektorat Stufe 1–4 mit Verlagsmodus | fertig (06.12.2026) | `lektorat.ts` (Prompt v1, Zod-Schema), `arbeit.ts`; Connector: _fassung, _lektorat, _pruefen, _freigeben |
| 5 | Ereignisprotokoll, Usage Metering, DOCX- und Entstehungs-Export | fertig (06.12.2026) | Preise in `verbrauch.ts` sind Schätzwerte (Version 2026-12-06-schaetzung) |
| 6 | App: Werkstatt-Tab, beide Stores | offen | |
| 7 | Pilot: 10 Abschnitte „Die Immobilienlüge“ | offen | |

## Pilot-Log

- 06.12.2026: Erster Import „Psychologie beim Immobilienkauf“ (Arbeitsfassung 14.11.2026) ergab 340 Kapitel – Word-Überschrift 2 wurde als Kapitel gelesen. Behoben: nur Überschrift 1 = Kapitel, Überschrift 2+ = bevorzugte Abschnittsgrenze; Wort-Heuristik nur ohne echte Überschriften; Inhaltsverzeichnis ignoriert. Neu-Import: 59 Kapitel, 173 Abschnitte (Median 320 Wörter).

## Bekannte Einschränkungen

- Hash-Kette erkennt nachträgliche Änderungen in der Datenbank, beweist aber weder Zeitpunkt noch Identität.
- Transkription über ElevenLabs Scribe (`ELEVENLABS_API_KEY`); live erst mit erster echter Aufnahme getestet. Ohne Schlüssel bleibt die Aufnahme gespeichert, Transkript fehlt.
- PDF-Import nicht unterstützt (Hinweis: als DOCX speichern). ZIP-Autorenarchiv, Autorenprofil, Herkunft pro Absatz: P1.
- Mobile Browser stoppen Aufnahmen bei gesperrtem Bildschirm – Hinweis in der Oberfläche, echte Hintergrundaufnahme nur in der nativen App (Schritt 6).
- Kostenwerte sind kalkuliert, nicht mit Rechnungen abgeglichen.
