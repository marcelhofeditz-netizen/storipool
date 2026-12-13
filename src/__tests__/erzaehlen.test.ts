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
