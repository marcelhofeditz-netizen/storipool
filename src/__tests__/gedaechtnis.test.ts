import { describe, expect, it } from 'vitest';
import { chatPruefen, eintragBereinigen, gedaechtnisBlock, ohneVorschlagMarker, vorschlaegeAus } from '../lib/gedaechtnis';

describe('Gedächtnis', () => {
  it('nimmt normale Eckdaten an', () => {
    expect(eintragBereinigen('  Arbeitet als Vermieter mit 3 Wohnungen in Hamburg ')).toEqual({ ok: true, text: 'Arbeitet als Vermieter mit 3 Wohnungen in Hamburg' });
  });
  it('lehnt Nummern und Zugangsdaten ab', () => {
    for (const t of ['IBAN DE89 3704 0044 0532 0130 00', 'Steuer-ID 12345678901', 'Steuernummer 22/815/08151', 'Karte 4111 1111 1111 1111', 'PIN: 1234']) {
      expect(eintragBereinigen(t).ok).toBe(false);
    }
    expect(eintragBereinigen('x').ok).toBe(false);
    expect(eintragBereinigen('a'.repeat(301)).ok).toBe(false);
  });
  it('baut den Block für den System-Prompt', () => {
    expect(gedaechtnisBlock([{ text: 'Duzt gern' }])).toContain('- Duzt gern');
    expect(gedaechtnisBlock([])).toContain('Noch nichts gespeichert');
  });
});

describe('Vorschläge', () => {
  it('liest den Marker und entfernt ihn aus dem Text', () => {
    const r = vorschlaegeAus('Das ist die Antwort.\n\n[[VORSCHLAEGE: Rechne 2026 | Was kostet das? | x]]');
    expect(r.text).toBe('Das ist die Antwort.');
    expect(r.vorschlaege).toEqual(['Rechne 2026', 'Was kostet das?']);
    expect(vorschlaegeAus('Ohne Marker').vorschlaege).toEqual([]);
  });
  it('blendet einen angefangenen Marker beim Streamen aus', () => {
    expect(ohneVorschlagMarker('Antwort.\n\n[[VORS')).toBe('Antwort.');
    expect(ohneVorschlagMarker('Antwort.\n\n[[VORSCHLAEGE: a | b')).toBe('Antwort.');
    expect(ohneVorschlagMarker('Liste [[x]] bleibt')).toBe('Liste [[x]] bleibt');
  });
});

describe('Chats auf dem Server', () => {
  it('prüft und ersetzt Anhänge durch Platzhalter', () => {
    const r = chatPruefen({ id: 'abc123', titel: 'Test', ts: 5, anzeige: [{ rolle: 'u', text: 'hi' }], verlauf: [{ role: 'user', content: [{ type: 'image', source: { data: 'xx' } }, { type: 'text', text: 'hi' }] }] });
    expect(r.ok).toBe(true);
    if (r.ok) expect(JSON.stringify(r.chat.verlauf)).not.toContain('"image"');
    expect(chatPruefen({ id: '../x', ts: 1, verlauf: [], anzeige: [] }).ok).toBe(false);
  });
});
