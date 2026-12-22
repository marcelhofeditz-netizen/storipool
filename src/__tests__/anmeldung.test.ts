import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { anbieterAus, anbieterFuer, inAppBrowser, istAnbieter } from '@/lib/anbieter';

describe('Anmeldung: nur die E-Mail (Marcel 22.12.2026)', () => {
  it('zeigt nur Anbieter, die im Projekt aktiv sind', () => {
    expect(anbieterAus({ external: { google: true, apple: false, github: true } })).toEqual(['google']);
    expect(anbieterAus({ external: { google: false, apple: true } })).toEqual(['apple']);
    expect(anbieterAus(null)).toEqual([]);
    expect(anbieterAus({})).toEqual([]);
    expect(anbieterAus({ external: { google: 'true' } })).toEqual([]);
  });
  it('blendet Google in eingebetteten Browsern aus', () => {
    const insta = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Instagram 350.0';
    const safari = 'Mozilla/5.0 (iPhone; CPU iPhone OS 19_0 like Mac OS X) AppleWebKit/605.1.15 Version/19.0 Mobile/15E148 Safari/604.1';
    expect(inAppBrowser(insta)).toBe(true);
    expect(inAppBrowser(safari)).toBe(false);
    expect(inAppBrowser(null)).toBe(false);
    expect(anbieterFuer(['google', 'apple'], insta)).toEqual(['apple']);
    expect(anbieterFuer(['google', 'apple'], safari)).toEqual(['google', 'apple']);
  });
  it('nimmt nur bekannte Anbieter an', () => {
    expect(istAnbieter('google')).toBe(true);
    expect(istAnbieter('github')).toBe(false);
  });
  it('die Anmeldeseite verlangt nur die E-Mail: kein Passwort, kein AGB-Haken', () => {
    const seite = readFileSync('src/app/login/page.tsx', 'utf8');
    expect(seite).not.toContain('type="password"');
    expect(seite).not.toContain('name="zustimmung"');
    expect(readFileSync('src/app/login/aktion/route.ts', 'utf8')).not.toContain('fehler=zustimmung');
  });
});
