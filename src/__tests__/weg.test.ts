import { describe, expect, it } from 'vitest';
import { wegFehler, wegStand } from '../lib/weg';
import { BUCH_WEG, buchArten } from '../lib/buch-weg';

describe('Weg-Leiste Selfpublishbot', () => {
  it('Konfiguration ist gültig', () => { expect(wegFehler(BUCH_WEG, ['chat', 'werkstatt', 'buecher', 'konto'])).toEqual([]); });
  it('Preise kommen aus den Paketen', () => { expect(BUCH_WEG.schritte[3].preis).toBe('E-Book 29 € · Hörbuch 79 € · Komplett 199 €'); });
  it('Stand', () => {
    expect(wegStand(BUCH_WEG, buchArten({ buch: true, kapitel: true, eingereicht: false, paket: false }))!.zeile).toBe('Schritt 3 von 4');
  });
});
