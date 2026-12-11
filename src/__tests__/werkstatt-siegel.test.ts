import { describe, expect, it } from 'vitest';
import { werkstattSiegel, EIGENE_WORTE } from '@/lib/werkstatt/siegel';
import herkunft from '@/legacy/_lib/herkunft.js';

describe('Werkstatt-Siegel „Eigene Worte · KI als Hilfsmittel“', () => {
  const buch = { werkstatt: true, verlagsmodus: true };
  it('alle Abschnitte freigegeben → Siegel', () => {
    expect(werkstattSiegel(buch, { abschnitte: 10, freigegeben: 10 }).siegel).toBe(EIGENE_WORTE);
  });
  it('offene Abschnitte → kein Siegel, Anzahl offen', () => {
    const w = werkstattSiegel(buch, { abschnitte: 517, freigegeben: 0 });
    expect(w.siegel).toBeNull();
    expect(w.offen).toBe(517);
  });
  it('ohne Abschnitte → kein Siegel', () => {
    expect(werkstattSiegel(buch, { abschnitte: 0, freigegeben: 0 }).siegel).toBeNull();
  });
  it('ohne Verlagsmodus → kein Siegel', () => {
    expect(werkstattSiegel({ werkstatt: true, verlagsmodus: false }, { abschnitte: 3, freigegeben: 3 }).siegel).toBeNull();
  });
  it('Name ist hinterlegt', () => {
    expect((herkunft.NAMEN as Record<string, string>)[EIGENE_WORTE]).toBe('Eigene Worte · KI als Hilfsmittel');
  });
});
