import { describe, expect, it } from 'vitest';
import { STIMMEN, STANDARD_STIMME, istStimme, probePfad, stimmeOderStandard } from '@/lib/pakete/stimmen';

describe('Stimmen', () => {
  it('Standard ist in der Liste', () => expect(istStimme(STANDARD_STIMME)).toBe(true));
  it('freie Werte fallen auf Standard zurück', () => {
    expect(stimmeOderStandard('Kore')).toBe('Kore');
    expect(stimmeOderStandard('böse"; drop')).toBe(STANDARD_STIMME);
    expect(stimmeOderStandard(null)).toBe(STANDARD_STIMME);
  });
  it('eindeutige IDs und Namen', () => {
    expect(new Set(STIMMEN.map((s) => s.id)).size).toBe(STIMMEN.length);
    expect(new Set(STIMMEN.map((s) => s.name)).size).toBe(STIMMEN.length);
  });
  it('Probe-Pfad', () => expect(probePfad('Kore')).toBe('stimmproben/Kore.mp3'));
});
