import { describe, expect, it } from 'vitest';
import { abschnittsGroesse, kapitelErkennen, segmentieren, ueberschrift, woerter } from '@/lib/werkstatt/segmente';

const satz = (n: number, w = 'Wort') => Array.from({ length: n }, (_, i) => `${w}${i}`).join(' ') + '.';

describe('Autorenwerkstatt: Segmentierung', () => {
  it('erkennt Markdown- und Wort-Überschriften, aber keine normalen Sätze', () => {
    expect(ueberschrift('# Die Psychologie des Kaufs')).toBe('Die Psychologie des Kaufs');
    expect(ueberschrift('Kapitel 3: Der Anker')).toBe('Kapitel 3: Der Anker');
    expect(ueberschrift('Kapitel drei beginnt mit einem Satz, der endet.')).toBeNull();
    expect(ueberschrift('Ein ganz normaler Absatz')).toBeNull();
  });

  it('fasst „Teil I“ + „Kapitel 1“ zu einem Kapitel und nummeriert ab 1', () => {
    const k = kapitelErkennen(`# Teil I\n\n## Kapitel 1\n\n${satz(50)}\n\n## Kapitel 2\n\n${satz(50)}`);
    expect(k.map((x) => [x.nr, x.titel])).toEqual([[1, 'Teil I – Kapitel 1'], [2, 'Kapitel 2']]);
  });

  it('Text vor der ersten Überschrift wird Kapitel 0', () => {
    const k = kapitelErkennen(`${satz(20)}\n\n# Eins\n\n${satz(20)}`);
    expect(k[0]).toMatchObject({ nr: 0, titel: null });
    expect(k[1]).toMatchObject({ nr: 1, titel: 'Eins' });
  });

  it('bildet Sachbuch-Abschnitte an Absatzgrenzen in der Zielgröße', () => {
    const text = '# K\n\n' + Array.from({ length: 30 }, () => satz(100)).join('\n\n');
    const s = segmentieren(text, 'sachbuch');
    expect(s.woerter).toBe(3000);
    for (const a of s.abschnitte) {
      expect(a.woerter).toBeGreaterThanOrEqual(150);
      expect(a.woerter).toBeLessThanOrEqual(600);
    }
    expect(s.abschnitte.map((a) => a.pos)).toEqual(s.abschnitte.map((_, i) => i));
  });

  it('verliert keinen Text: alle Absätze kommen genau einmal vor', () => {
    const absaetze = Array.from({ length: 40 }, (_, i) => satz(37 + (i % 9) * 11, `a${i}x`));
    const s = segmentieren(`# A\n\n${absaetze.slice(0, 20).join('\n\n')}\n\n* * *\n\n${absaetze.slice(20).join('\n\n')}`, 'roman');
    const zusammen = s.abschnitte.map((a) => a.text).join('\n\n');
    expect(zusammen).toBe(absaetze.join('\n\n'));
  });

  it('beendet einen Abschnitt am Szenenwechsel', () => {
    const s = segmentieren(`# A\n\n${satz(300)}\n\n***\n\n${satz(300)}`, 'roman');
    expect(s.abschnitte).toHaveLength(2);
  });

  it('schafft 100.000 Wörter schnell', () => {
    const kap = Array.from({ length: 20 }, (_, k) => `# Kapitel ${k + 1}\n\n` + Array.from({ length: 50 }, () => satz(100)).join('\n\n')).join('\n\n');
    const t0 = Date.now();
    const s = segmentieren(kap, 'sachbuch');
    expect(woerter(kap)).toBeGreaterThanOrEqual(100_000);
    expect(s.kapitel).toBe(20);
    expect(s.abschnitte.length).toBeGreaterThan(150);
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it('gibt einen Hinweis, wenn keine Kapitel erkannt wurden, und prüft Größen', () => {
    expect(segmentieren(satz(100), 'sachbuch').hinweise[0]).toMatch(/Kapitel/);
    expect(() => abschnittsGroesse('sachbuch', { min: 700 })).toThrow();
    expect(abschnittsGroesse('roman')).toEqual({ min: 400, ziel: 700, max: 1000 });
  });
});

describe('Autorenwerkstatt: Zwischenüberschriften', () => {
  it('Unterkapitel (###) sind kein neues Kapitel, aber bevorzugte Abschnittsgrenze', () => {
    const t = `# Kapitel 1: Eins\n\n### 1.1 Erstens\n\n${satz(250)}\n\n${satz(100)}\n\n### 1.2 Zweitens\n\n${satz(200)}\n\n# Kapitel 2: Zwei\n\n${satz(300)}`;
    const s = segmentieren(t, 'sachbuch');
    expect(s.kapitel).toBe(2);
    expect(s.abschnitte.filter((a) => a.kapitel_nr === 1).map((a) => a.text.split('\n\n')[0])).toEqual(['1.1 Erstens', '1.2 Zweitens']);
    expect(s.abschnitte.some((a) => a.text.includes('###'))).toBe(false);
  });
});
