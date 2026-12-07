import { describe, expect, it } from 'vitest';
import { exposePruefen, interesseNachrichtPruefen, leseprobeWaehlen, passtZumProgramm, verlageEinwilligungText } from '../lib/verlage';

describe('Verlagsvorschläge', () => {
  it('prüft das Exposé', () => {
    expect(exposePruefen('kurz').fehler).toMatch(/zu kurz/);
    expect(exposePruefen('x'.repeat(5000)).fehler).toMatch(/zu lang/);
    expect(exposePruefen('a'.repeat(250) + ' schreib mir an max@test.de').fehler).toMatch(/E-Mail/);
    expect(exposePruefen('a'.repeat(250) + ' Tel 0151 50467537').fehler).toMatch(/Telefon/);
    const ok = exposePruefen('Ein Roman über '.repeat(20));
    expect(ok.fehler).toBeNull();
  });

  it('wählt die Leseprobe', () => {
    expect(leseprobeWaehlen(undefined, [3, 1, 2, 4])).toEqual({ kapitel: [1, 2, 3], fehler: null });
    expect(leseprobeWaehlen([4, 2], [1, 2, 3, 4])).toEqual({ kapitel: [2, 4], fehler: null });
    expect(leseprobeWaehlen([9], [1, 2]).fehler).toMatch(/9/);
    expect(leseprobeWaehlen([1, 2, 3, 4], [1, 2, 3, 4]).fehler).toMatch(/3/);
    expect(leseprobeWaehlen(undefined, []).fehler).toMatch(/keine Kapitel/);
  });

  it('gleicht Genre und Programm ab', () => {
    expect(passtZumProgramm('Krimi', [])).toBe(true);
    expect(passtZumProgramm('Regionalkrimi', ['Krimi', 'Thriller'])).toBe(true);
    expect(passtZumProgramm('Biografie', ['Krimi'])).toBe(false);
    expect(passtZumProgramm(null, ['Krimi'])).toBe(false);
    expect(passtZumProgramm('Sachbuch Wirtschaft', ['Wirtschaft'])).toBe(true);
    expect(passtZumProgramm('Erinnerungen', ['Biografie, Erinnerungen'])).toBe(true);
  });

  it('Einwilligung nennt Titel und Rechte', () => {
    const t = verlageEinwilligungText('Die Rückkehr');
    expect(t).toContain('„Die Rückkehr“');
    expect(t).toMatch(/Rechte an meinem Buch bleiben bei mir/);
    expect(interesseNachrichtPruefen('hi').fehler).not.toBeNull();
  });
});
