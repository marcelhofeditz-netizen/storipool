import { describe, expect, it } from 'vitest';
import { anfuegen, zeilenZuText, type Zeile } from '../lib/werkstatt/pdf';

const z = (text: string, groesse: number, seite: number, y: number, schrift = 'body', x = 50, breite = 400): Zeile => ({ text, groesse, schrift, x, y, breite, seite });

describe('PDF-Import', () => {
  it('löst Silbentrennung am Zeilenende auf', () => {
    expect(anfuegen('die Illusi‐', 'on des Wertes')).toBe('die Illusion des Wertes');
    expect(anfuegen('der Anker-', 'Effekt')).toBe('der Anker-Effekt');
    expect(anfuegen('Eigen-', 'und Fremdkapital')).toBe('Eigen- und Fremdkapital');
    expect(anfuegen('ein Satz', 'geht weiter')).toBe('ein Satz geht weiter');
  });

  it('erkennt Kapitel, Zwischenüberschriften, Absätze und entfernt Kopfzeilen', () => {
    const seiten: Zeile[][] = [];
    const namen = ['Anna', 'Bernd', 'Clara', 'Dora', 'Emil'];
    for (let s = 1; s <= 5; s++) {
      seiten.push([
        z('Psychologie beim Immobilienkauf', 7, s, 800, 'kopf', 50, 150),
        ...(s === 2 ? [z('Kapitel Eins', 15, s, 760, 'titel', 50, 200)] : []),
        ...(s === 3 ? [z('Aus meiner Praxis', 9.6, s, 740, 'fett', 50, 120)] : []),
        z(`Seite ${s}: Das ist eine lange Zeile Fließtext, die fast die ganze Breite füllt und`, 9.6, s, 720),
        z(`hier endet der Absatz ${s}.`, 9.6, s, 708, 'body', 50, 120),
        z(`Ein neuer Absatz über ${namen[s - 1]} beginnt nach einer kurzen Zeile.`, 9.6, s, 696, 'body', 50, 300),
        z(String(s), 7, s, 40, 'kopf', 300, 10),
      ]);
    }
    seiten[3].splice(1, 0, z('Aus meiner Praxis', 9.6, 4, 740, 'fett', 50, 120));
    seiten[4].splice(1, 0, z('Noch ein Fall', 9.6, 5, 740, 'fett', 50, 120));
    const r = zeilenZuText(seiten);
    expect(r.text).toContain('# Kapitel Eins');
    expect(r.text).toContain('### Aus meiner Praxis');
    expect(r.text).not.toContain('Psychologie beim Immobilienkauf');
    expect(r.text).toContain('füllt und hier endet der Absatz 2.\n\nEin neuer Absatz über Bernd');
    expect(r.text).not.toMatch(/^\d$/m);
  });

  it('meldet PDFs ohne Text (Scans)', () => {
    expect(zeilenZuText([[], []]).hinweise[0]).toMatch(/Scan/);
  });
});
