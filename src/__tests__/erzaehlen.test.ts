import { describe, expect, it } from 'vitest';
import { randomInt } from 'node:crypto';
import { PHASEN, audioTyp, begruessung, interviewSystem, interviewUser, naechsteLeitfadenFrage, neuerToken, startFrage, tokenGueltig } from '../lib/erzaehlen';

describe('Oma-Modus', () => {
  it('Token ist 22 Zeichen und gültig', () => {
    const t = neuerToken(randomInt);
    expect(tokenGueltig(t)).toBe(true);
    expect(tokenGueltig('../etwas')).toBe(false);
  });
  it('Startfrage siezt bzw. duzt', () => {
    expect(startFrage('erzaehler', 'sie', 'Frau Meier').frage).toMatch(/Sie/);
    expect(startFrage('erzaehler', 'du', 'Oma').frage).toMatch(/du /);
    expect(startFrage('familie', 'du', 'Oma Hilde').frage).toMatch(/Oma Hilde/);
  });
  it('Leitfaden nimmt die nächste offene Phase', () => {
    expect(naechsteLeitfadenFrage('erzaehler', 'du', 'Oma', ['kindheit']).phase).toBe('eltern');
    expect(naechsteLeitfadenFrage('erzaehler', 'du', 'Oma', PHASEN.map((p) => p.id)).phase).toBe('frei');
  });
  it('Prompts enthalten Anrede, Regeln und Verlauf', () => {
    expect(interviewSystem('erzaehler', 'sie', 'Frau Meier', 'Frau Meier')).toMatch(/„Sie“/);
    const u = interviewUser([{ frage: 'Wo?', antwort: 'In Hameln.', phase: 'kindheit' }], 'Und dann?', 'Dann kam die Schule.', 'ein Foto am Strand');
    expect(u).toMatch(/kindheit/); expect(u).toMatch(/Foto am Strand/); expect(u).toMatch(/Dann kam die Schule/);
    expect(begruessung('erzaehler', 'du', 'Oma', 'Oma')).toMatch(/Bernd/);
  });
  it('Audioformate', () => {
    expect(audioTyp('audio/webm;codecs=opus')).toBe('audio/webm');
    expect(audioTyp('audio/mp4')).toBe('audio/mp4');
    expect(audioTyp('video/mp4')).toBeNull();
  });
});

import { erzaehlErinnerungFaellig, erzaehlErinnerungMail, whatsappLink } from '../lib/erzaehlen';

describe('Oma-Modus: Erinnerung an die Buch-Besitzerin', () => {
  const jetzt = new Date('2026-12-20T10:00:00Z');
  const basis = { name: 'Oma Hilde', rolle: 'erzaehler' as const, aktiv: true, created_at: '2026-12-01T10:00:00Z', zuletzt_at: '2026-12-10T10:00:00Z', erinnert: 0, erinnert_at: null };
  it('fällig nach 7 Tagen Ruhe, nicht vorher', () => {
    expect(erzaehlErinnerungFaellig(basis, jetzt)).toBe(true);
    expect(erzaehlErinnerungFaellig({ ...basis, zuletzt_at: '2026-12-15T10:00:00Z' }, jetzt)).toBe(false);
  });
  it('nie für Familie, inaktive Links, nach 3 Erinnerungen oder innerhalb von 14 Tagen', () => {
    expect(erzaehlErinnerungFaellig({ ...basis, rolle: 'familie' }, jetzt)).toBe(false);
    expect(erzaehlErinnerungFaellig({ ...basis, aktiv: false }, jetzt)).toBe(false);
    expect(erzaehlErinnerungFaellig({ ...basis, erinnert: 3 }, jetzt)).toBe(false);
    expect(erzaehlErinnerungFaellig({ ...basis, erinnert: 1, erinnert_at: '2026-12-12T10:00:00Z' }, jetzt)).toBe(false);
    expect(erzaehlErinnerungFaellig({ ...basis, erinnert: 1, erinnert_at: '2026-12-01T10:00:00Z' }, jetzt)).toBe(true);
  });
  it('nie benutzter Link zählt ab Anlage', () => {
    expect(erzaehlErinnerungFaellig({ ...basis, zuletzt_at: null }, jetzt)).toBe(true);
  });
  it('Mail ohne Inhalte, mit WhatsApp-Link und Abmeldung', () => {
    const m = erzaehlErinnerungMail({ name: 'Oma Hilde', tage: 9, antworten: 4, url: 'https://www.selfpublishbot.de/erzaehlen/abc', app: 'https://www.selfpublishbot.de/app#buecher', abmelden: 'https://x/aus' });
    expect(m.betreff).toBe('Oma Hilde hat seit 9 Tagen nicht erzählt');
    expect(m.text).toContain('https://wa.me/?text=');
    expect(m.text).toContain('4 Antworten');
    expect(m.text).toContain('https://x/aus');
    const neu = erzaehlErinnerungMail({ name: 'Opa', tage: 8, antworten: 0, url: 'u', app: 'a', abmelden: 'b' });
    expect(neu.betreff).toBe('Opa hat noch nicht angefangen zu erzählen');
    expect(neu.text).not.toContain('Kapitel schreiben');
    expect(decodeURIComponent(whatsappLink('Oma', 'https://l'))).toContain('https://l');
  });
});
