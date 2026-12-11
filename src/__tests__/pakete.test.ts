import { describe, expect, it } from 'vitest';
import { LEKTORAT_MIN_CENT, lektoratCent, normseiten, paketCent } from '@/lib/pakete/preis';

describe('Pakete und Lektorat', () => {
  it('rechnet Normseiten (1.500 Zeichen, aufgerundet)', () => {
    expect(normseiten(1)).toBe(1);
    expect(normseiten(1500)).toBe(1);
    expect(normseiten(1501)).toBe(2);
    expect(normseiten(300_000)).toBe(200);
  });
  it('Lektorat je Normseite mit Mindestpreis', () => {
    expect(lektoratCent('korrektorat', 5)).toBe(LEKTORAT_MIN_CENT);
    expect(lektoratCent('korrektorat', 200)).toBe(58_000);
    expect(lektoratCent('lektorat', 200)).toBe(118_000);
    expect(() => lektoratCent('lektorat', 0)).toThrow();
    expect(() => lektoratCent('lektorat', 1001)).toThrow();
  });
  it('Upgrade rechnet das bezahlte Paket an, kein Doppelkauf', () => {
    expect(paketCent('komplett', [])).toEqual({ cent: 19900, angerechnet: 0 });
    expect(paketCent('komplett', ['ebook'])).toEqual({ cent: 17000, angerechnet: 2900 });
    expect(paketCent('hoerbuch', ['ebook'])).toEqual({ cent: 5000, angerechnet: 2900 });
    expect(paketCent('ebook', ['ebook'])).toBeNull();
    expect(paketCent('hoerbuch', ['komplett'])).toBeNull();
  });
});
