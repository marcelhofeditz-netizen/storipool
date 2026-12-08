import { describe, expect, it } from 'vitest';
import { abstandOk, erinnerungsMail, faelligeErinnerung, ORIGIN, sichererLink, sichererTitel } from '../lib/offene-vorgaenge';

const start = '2026-12-01T10:00:00Z';
const tag = (d: number) => new Date(Date.parse(start) + d * 864e5);

describe('offene Vorgänge', () => {
  it('erinnert nach 2 und 7 Tagen, höchstens zweimal', () => {
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 0 }, tag(1))).toBeNull();
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 0 }, tag(2))).toBe(1);
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 1 }, tag(3))).toBeNull();
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 1 }, tag(7))).toBe(2);
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 0 }, tag(9))).toBe(2);
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 2 }, tag(30))).toBeNull();
  });
  it('nie bei erledigt oder abgemeldet', () => {
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 0, erledigt_at: start }, tag(5))).toBeNull();
    expect(faelligeErinnerung({ gestartet_at: start, erinnert: 0 }, tag(5), true)).toBeNull();
  });
  it('20 Stunden Abstand je Nutzer', () => {
    expect(abstandOk(null, tag(1))).toBe(true);
    expect(abstandOk(start, new Date(Date.parse(start) + 19 * 3600e3))).toBe(false);
    expect(abstandOk(start, new Date(Date.parse(start) + 21 * 3600e3))).toBe(true);
  });
  it('Links nur auf die eigene Website', () => {
    expect(sichererLink('/app#x')).toBe(`${ORIGIN}/app#x`);
    expect(sichererLink('https://evil.example/x')).toBe(`${ORIGIN}/app`);
    expect(sichererLink('//evil.example')).toBe(`${ORIGIN}/app`);
    expect(sichererLink(null)).toBe(`${ORIGIN}/app`);
  });
  it('Titel kurz und einzeilig, Mail mit Abmeldelink', () => {
    expect(sichererTitel('a\nb  c')).toBe('a b c');
    expect(sichererTitel('x'.repeat(200))).toHaveLength(80);
    const m = erinnerungsMail([{ titel: 'Test', link: '/app' }], 'https://abmelden');
    expect(m.betreff).toContain('Test');
    expect(m.text).toContain('https://abmelden');
    expect(erinnerungsMail([{ titel: 'A', link: null }, { titel: 'B', link: null }], 'u', true).text).toContain('letzte Erinnerung');
  });
});
