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
