# Selfpublishbot-App – Store-Einträge (Stand 29.11.2026)

**Name:** Selfpublishbot: Buch mit KI · **Untertitel (iOS, 30 Z.):** Erzähl dein Buch – es schreibt sich
**Bundle/Package:** de.selfpublishbot.app · **Kategorie:** Bücher (iOS) / Bücher & Nachschlagewerke (Play) · **Altersfreigabe:** 12+ / USK 12 (nutzergenerierte Texte, Altersempfehlung im Regal)
**Support-URL:** https://www.selfpublishbot.de · **Datenschutz:** https://www.selfpublishbot.de/datenschutz · **Konto löschen:** https://www.selfpublishbot.de/konto-loeschen

## Kurzbeschreibung (Play, 80 Z.)
Erzähl dein Leben oder deine Idee – der Bot macht ein Buch und Hörbuch daraus.

## Werbetext (iOS, 170 Z.)
In jedem Menschen wartet ein Buch. Drück aufs Mikro, erzähl – der Selfpublishbot fragt nach wie ein Lektor und schreibt Kapitel für Kapitel mit dir.

## Beschreibung
Der Selfpublishbot ist ein sprechendes Zauberbuch: Du erzählst, es schreibt.
• Erzählen statt tippen – drück aufs Mikro und erzähl deine Geschichte. Der Bot fragt nach wie ein guter Lektor.
• Roman, Sachbuch oder Erinnerungen – aus deinem Leben, deiner Idee oder als Geschenk für die Familie.
• Kapitel für Kapitel – alles liegt privat in deiner Bibliothek, bis du es veröffentlichst.
• Herkunftssiegel – jedes Buch zeigt ehrlich, wie viel Mensch drinsteckt: „Selbst erzählt“, „Eigene Geschichte · mit KI erzählt“ oder „KI-erzählt“.
• Das Regal der erzählten Leben – Bestenliste mit Sternen, Leseproben und Hörproben.
• Auch in Claude und ChatGPT nutzbar (Connector) – gleiches Konto, gleiche Bücher.
Schreiben ist kostenlos. Die Rechte an deinem Buch bleiben bei dir.
Mit KI erstellte Texte werden als solche gekennzeichnet.

## Neu in 1.3.0
Autorenwerkstatt: Arbeite dein Manuskript Abschnitt für Abschnitt durch – vorlesen lassen, selbst einsprechen (auf dem iPhone auch bei gesperrtem Bildschirm), lektorieren und bewusst freigeben. Dein Original bleibt unverändert.

## Schlüsselwörter (iOS, 100 Z.)
buch schreiben,ki,selfpublishing,autor,roman,biografie,lebensgeschichte,hörbuch,diktieren,geschenk

## Datenschutzangaben (Apple = Play-Datensicherheit)
- E-Mail-Adresse (Konto, verknüpft, kein Tracking)
- Sonstige Nutzerinhalte: Bücher, Kapitel, Rohtexte fürs Herkunftssiegel (verknüpft, kein Tracking, Zweck App-Funktion; Löschen jederzeit im Konto)
- Fotos: nur vom Nutzer ausgewählte, verkleinert zur Beschreibung an den Server/KI-Dienstleister, nicht gespeichert (Apple: „Fotos oder Videos“ – App-Funktionalität, nicht verknüpft, kein Tracking)
- Audio (seit 1.3.0): Chat-Diktat über die Spracherkennung des Geräts, nicht gespeichert. Autorenwerkstatt: Sprachaufnahmen werden privat im Konto gespeichert und zur Transkription an ElevenLabs übermittelt (Apple: „Audiodaten“ – App-Funktionalität, verknüpft, kein Tracking; Play: „Sprach- oder Tonaufnahmen“ – erfasst, App-Funktionalität, Löschen möglich)
- Chatverlauf nur auf dem Gerät

## Prüferzugang
E-Mail: pruefer@selfpublishbot.de · Code: wie `SELFPUBLISHBOT_REVIEW_LOGIN` (Marcel tippt ihn ins Passwortfeld). Anleitung: „Mit E-Mail starten“ → E-Mail eingeben → statt des zugeschickten Codes den Prüfer-Code eingeben.

## Tabu-Liste Werbung
Nie „Bestseller garantiert“, „Verlagsvertrag sicher“, „Geld verdienen“; keine fremden Marken (Harry Potter u. a.) in Texten oder Keywords; keine Preise in Store-Texten; in der App nichts verkaufen (Buchung im Browser).

## Bauen
Actions → „Selfpublishbot-App bauen“ (Repo-Secrets `EXPO_TOKEN`, `ASC_API_KEY_P8`, `ASC_KEY_ID`, `ASC_ISSUER_ID` wie bei Finanzenbot). Vorher einmal „iOS-Signierung einrichten“. App Store Connect: App-ID 6840763571 (in `eas.json` eingetragen). Releases immer für beide Stores, Android direkt in die Produktion.

## Review-Fassung (02.12.2026)
- Bücher im öffentlichen Regal lassen sich melden und ausblenden (Guideline 1.2), Meldungen landen in `spb_meldungen`.
- Keine Kauf-/Preis-Links in der App (Guideline 3.1.1).
- App-Icon im Familien-Stil (Bücherwurm im weißen Rahmen auf Schwarz).

## Stand 06.12.2026
- iOS 1.3.0 (8) zur Prüfung eingereicht; App-Datenschutz um „Audiodaten“ ergänzt (verknüpft, App-Funktion, kein Tracking).
- Android: erster Produktions-Release 1.3.0 (8), Länder Deutschland, Österreich, Schweiz; Datensicherheit um „Sprach- oder Tonaufnahmen“ ergänzt. Bundle 1.3.0 per Browser hochgeladen. Seit 06.12.2026 automatisch: [play] reicht den neuesten Build per EAS Submit in die Produktion ein (Play-Schlüssel play-publisher@offmarketpool-512315 in den Expo-Credentials).
- Prüfkonto bekommt beim ersten Öffnen der Werkstatt automatisch ein Demo-Manuskript (src/lib/werkstatt/demo.ts).

## Was ist neu – Version 1.3.3 (Sammel-Release 15.12.2026)
• Oma-Modus im Chat: Lass dir einen Erzähl-Link für Oma oder Opa geben – sie erzählen ohne Konto, Bernd liest die Fragen vor, die Antworten landen in deinem Buch
• Chat wie bei Claude: Antworten erscheinen Wort für Wort, mehrere Chats, eigene Nachricht bearbeiten, Vorschläge zum Antippen
• Sprachmodus: sprechen statt tippen, Antworten vorlesen lassen

iOS-Eintrag und Einreichung laufen über den Hub im Repo finanzenbot (`store-hub/selfpublishbot`).

Stand 15.12.2026: Android 1.3.3 (12) an Google Play übergeben; iOS-Build 1.3.3 (12) wird erneut an App Store Connect übergeben.
