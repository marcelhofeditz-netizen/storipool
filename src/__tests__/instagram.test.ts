import { describe, expect, it } from 'vitest';
import { benutzername, codeInBio, neuerCode } from '@/lib/instagram';

describe('Instagram-Verbindung', () => {
  it('säubert Benutzernamen und Profil-Links', () => {
    expect(benutzername('@Marcel_Hofeditz')).toBe('marcel_hofeditz');
    expect(benutzername('https://www.instagram.com/selfpublishbot/?hl=de')).toBe('selfpublishbot');
    expect(() => benutzername('kein name!')).toThrow();
  });
  it('erzeugt gut abtippbare Codes', () => {
    const c = neuerCode();
    expect(c).toMatch(/^SPB-[A-HJ-NP-Z2-9]{5}$/);
  });
  it('findet den Code in der Bio, auch mit Leerzeichen und Kleinschreibung', () => {
    expect(codeInBio('Autor aus Hamburg · spb-ab 3cd ✍️', 'SPB-AB3CD')).toBe(true);
    expect(codeInBio('Autor aus Hamburg', 'SPB-AB3CD')).toBe(false);
    expect(codeInBio(null, 'SPB-AB3CD')).toBe(false);
  });
});

import { beschreibungenLesen, momenteText } from '@/lib/bildbeschreibung';
describe('Fotos', () => {
  it('liest die Beschreibungen tolerant', () => {
    expect(beschreibungenLesen('Hier: {"1":"Strand bei Sonnenuntergang","2":"Küche","x":"nein"} fertig')).toEqual({ 1: 'Strand bei Sonnenuntergang', 2: 'Küche' });
    expect(beschreibungenLesen('kein json')).toEqual({});
  });
  it('baut den Chat-Text mit deutschem Datum', () => {
    const t = momenteText([{ datum: '2019-06-12', szene: 'Altstadtgasse am Abend' }, { datum: null, szene: null }]);
    expect(t).toContain('12.06.2019 – Altstadtgasse am Abend');
    expect(t).toContain('ohne Datum – nicht erkennbar');
  });
});
