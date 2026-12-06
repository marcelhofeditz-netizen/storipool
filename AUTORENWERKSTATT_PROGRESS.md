# Autorenwerkstatt – Fortschritt

Nur Abgeschlossenes als „fertig“ markieren.

| # | Schritt | Status | Notiz |
| --- | --- | --- | --- |
| 1 | Konzeptpapier, Spezifikation, Migration 0100 im Repo | fertig (06.12.2026) | Migration eingespielt; Hash-Kette und Unveränderlichkeit per SQL geprüft |
| 2 | Import MD/TXT + Abschnittsbildung, Connector-Werkzeuge | fertig (06.12.2026) | `src/lib/werkstatt/`, Werkzeuge _werkstatt_import/_uebersicht/_abschnitt/_struktur, 8 Tests; DOCX/PDF-Upload kommt mit Schritt 3 (Web-App) |
| 3 | Werkstatt-Ansicht Web-App (Vorlesen, Aufnahme, Transkript, Vergleich, Freigabe) | offen | |
| 4 | Bernd-Interview + Lektorat Stufe 1–3 mit Verlagsmodus | offen | |
| 5 | Ereignisprotokoll, Usage Metering, DOCX- und Entstehungs-Export | offen | Tabellen angelegt mit 1 |
| 6 | App: Werkstatt-Tab, beide Stores | offen | |
| 7 | Pilot: 10 Abschnitte „Die Immobilienlüge“ | offen | |

## Bekannte Einschränkungen

- Hash-Kette erkennt nachträgliche Änderungen in der Datenbank, beweist aber weder Zeitpunkt noch Identität.
- Transkriptionsanbieter und -kosten noch nicht getestet (ElevenLabs-Schlüssel vorhanden).
