import { describe, expect, it } from 'vitest';
import { findeStart, findeTitel, schaetze, titelKern, treffer, woerter } from '@/lib/leserunde/abgleich';

describe('Leserunde Abgleich', () => {
  it('normalisiert Wörter', () => {
    expect(woerter('## „Nennt mich Jona.“ – Nicht, weil…')).toEqual(['nennt', 'mich', 'jona', 'nicht', 'weil']);
  });
  it('Titelkern', () => {
    expect(titelKern('Kapitel 1 – Ein Mann, eine GmbH')).toBe('Ein Mann, eine GmbH');
    expect(titelKern('12. Das Gedächtnis')).toBe('Das Gedächtnis');
  });
  it('Treffer', () => {
    expect(treffer(['a', 'b', 'c', 'd'], ['x', 'b', 'a', 'd'])).toBe(0.75);
  });
  it('findet Kapitelbeginn mit Titel davor', () => {
    const seg = [
      { text: 'und so endete das letzte Kapitel mit einem Seufzer.', start: 0, end: 4 },
      { text: 'Zwölf. Das Gedächtnis.', start: 5, end: 7 },
      { text: 'Die Maschine vergisst alles, jeden Abend, sagte Marcel.', start: 8, end: 12 },
      { text: 'Ich habe das lange nicht verstanden.', start: 12, end: 15 },
    ];
    const r = findeStart(seg, '12. Das Gedächtnis', 'Die Maschine vergisst alles, jeden Abend, sagte Marcel. Ich habe das lange nicht verstanden.');
    expect(r?.start).toBe(5);
    expect(r?.mitTitel).toBe(true);
    expect(r!.score).toBeGreaterThan(0.8);
  });
  it('findet nur den Titel', () => {
    const seg = [
      { text: 'Heb beide auf. Wir brauchen sie wieder.', start: 0, end: 3 },
      { text: 'Kapitel 2. Das Jahr, in dem ich Programmierer wurde.', start: 4, end: 8 },
      { text: 'Ganz anderer Text als im Manuskript.', start: 8, end: 10 },
    ];
    expect(findeTitel(seg, 'Kapitel 2 – Das Jahr, in dem ich Programmierer wurde')?.start).toBe(4);
    expect(findeTitel(seg, '12. Das Gedächtnis')!.score).toBeLessThan(0.5);
  });
  it('schätzt anteilig', () => {
    expect(schaetze(100, 1100, 250, 1000)).toBe(350);
  });
});
