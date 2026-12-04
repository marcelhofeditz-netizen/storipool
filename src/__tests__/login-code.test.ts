import { describe, it, expect, vi } from 'vitest';
vi.mock('../lib/supabase', () => ({ createServiceClient: () => ({}) }));
vi.mock('../lib/mail', () => ({ mailEingerichtet: async () => false, mailSenden: async () => '' }));
import { darfSenden, codeMailText, MAX_PRO_STUNDE, ABSENDER } from '../lib/login-code';

const jetzt = new Date('2026-12-04T20:00:00Z');
const vor = (s: number) => new Date(jetzt.getTime() - s * 1000);

describe('Login-Code Sendebegrenzung', () => {
  it('erster Code geht immer', () => expect(darfSenden([], jetzt)).toBe(true));
  it('nicht innerhalb von 60 s erneut', () => expect(darfSenden([vor(30)], jetzt)).toBe(false));
  it('nach 60 s wieder erlaubt', () => expect(darfSenden([vor(61)], jetzt)).toBe(true));
  it('höchstens fünf pro Stunde', () => {
    const fuenf = Array.from({ length: MAX_PRO_STUNDE }, (_, i) => vor(120 + i * 300));
    expect(darfSenden(fuenf, jetzt)).toBe(false);
  });
  it('ältere als eine Stunde zählen nicht', () => {
    expect(darfSenden(Array.from({ length: 6 }, (_, i) => vor(3700 + i)), jetzt)).toBe(true);
  });
});

describe('Code-Mail', () => {
  it('enthält den Code in Betreff und Text', () => {
    const m = codeMailText('123456');
    expect(m.betreff).toContain('123456');
    expect(m.text).toContain('123456');
  });
  it('eigene Domain zuerst, Ausweich-Absender danach', () => {
    expect(ABSENDER[0]).toContain('selfpublishbot.de');
    expect(ABSENDER.length).toBe(2);
  });
});
