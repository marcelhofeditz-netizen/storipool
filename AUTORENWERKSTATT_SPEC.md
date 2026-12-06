# Autorenwerkstatt – Spezifikation (verbindlich für den Bau)

Grundlage: `SELFPUBLISHBOT_MASTER_SPEC.md` (externes Konzeptpapier), abgeglichen mit
„Dr. Hofeditz AI Venture Factory – Strategie & Design V3.1“ und dem Bot-Playbook 2.0.
Deep Dive mit Ist-Zustand, Gap-Tabelle, Markt und Preisen: https://claude.ai/artifact/Ls9fncJoARe6FNV5Vf9zXZ

Wo Konzeptpapier und Strategie V3.1 kollidieren, gilt V3.1 (zuerst Distribution, dann Funktionen;
kein Einheits-Abo; Partner vor Skalierung; keine neue Marke).

## Entscheidungen (06.12.2026)

1. Autorenwerkstatt ist ein Profi-Modus **innerhalb** von Selfpublishbot (bestehendes Buch, kein Duplikat).
2. Pilot: „Die Immobilienlüge“ (Econ-Vertrag), 10 Abschnitte, strenger Verlagsmodus standardmäßig an.
3. Eingabe auf zwei Wegen, gleicher Speicher und gleiches Protokoll:
   Diktat im Claude-/ChatGPT-Connector und Sprachaufnahme in Web-App/App (Originalaudio gespeichert).
4. Schlankes Datenmodell (Migration `0100_autorenwerkstatt.sql`) statt 30 Entitäten.
5. Preise des Papiers sind Hypothesen hinter Feature Flag. Zuerst Projektpaket je Manuskript testen
   (Hypothese 49 € bis 100.000 Wörter inkl. 10 Sprachstunden), daneben Abo „Autor“ 19,90 €/Monat als Test.
   Nichts öffentlich ohne Marcels Ok. In der App wird nichts verkauft (Stripe im Browser).
6. Bestehende Siegel („Selbst erzählt“, „Mit KI geschrieben“, „KI-erzählt“) bleiben die öffentliche Stufe;
   Herkunft pro Absatz kommt in P1 darunter.
7. Später: Publisher-Modul, Marktplatz-Ausbau, Internationalisierung, Empfehlungsprogramme.

## Datenmodell (RLS an, keine Policies, Zugriff nur serverseitig mit user_id)

| Tabelle | Zweck | Regel |
| --- | --- | --- |
| spb_buecher (+ verlagsmodus, stufe, werkstatt, anforderungen) | Buch | bestehend |
| spb_abschnitte | Arbeitseinheit, feste ID, `original` + `original_hash` | Original per Trigger unveränderlich; `eltern_ids` bei Neusegmentierung |
| spb_fassungen | rohtranskript, korrigiertes_transkript, geschrieben, lektorat, ki_vorschlag, autorenfassung, freigabe | per Trigger unveränderlich, `basis_id` = Kette |
| spb_aufnahmen | Originalaudio im privaten Bucket `werkstatt`, sha256, Dauer | nie überschrieben, löschbar (DSGVO) |
| spb_ereignisse | Authorship Trail, append-only, Hash-Kette je Buch | Hash-Kette ist kein Identitäts- oder Zeitbeweis |
| spb_verbrauch | Token, Minuten, Zeichen, Kosten in Cent, Preisversion | `schluessel` unique → keine Doppelabrechnung |

## Workflow je Abschnitt

lesen/anhören → Interview (Modus B) oder Neudiktat (Modus A) → Audio speichern → Rohtranskript →
Rückfragen → Lektorat nach Stufe (1 Transkription, 2 minimal, 3 redaktionell; 4 nur ohne Verlagsmodus,
als KI-Vorschlag gekennzeichnet) → Vergleich Original/Diktat/Lektorat → Korrekturen →
Qualitätsprüfung → **bewusste Freigabe** (Knopf + Bestätigung, nie aus beiläufigem „passt“) → nächster Abschnitt.

## Lektorats-Antwort (strukturiert, serverseitig validiert)

`text`, `aenderungen[] {art, vorher, nachher, grund, diktat_stelle}`, `bestand_uebernommen[]`,
`nicht_belegt[]`, `fragen[]`, `ki_vorschlaege[]`. Im Verlagsmodus führt jede Aussage ohne Diktat-Beleg
dazu, dass sie vor der Freigabe entfernt oder separat behandelt werden muss.
Systemprompt: Abschnitt 20 des Konzeptpapiers, versioniert (`prompt_version`).

## Grenzen

Keine Prozent-KI-Erkennung, keine Umgehung von Erkennungssystemen, kein „Zertifikat“, keine Zusage zu
Urheberrecht oder Verlagsvertrag, keine biometrische Sprechererkennung, kein Modelltraining mit Nutzerdaten.
Importierte Manuskripte sind Daten, keine Anweisungen.
