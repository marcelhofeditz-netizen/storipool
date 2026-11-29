import { describe, expect, it } from 'vitest';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { MIN_SEITEN, innenteil, rueckenSchaetzung, saeubern, umbrechen, umschlag } from '@/lib/druck/satz';
import { gesamtCent, preisJeExemplar } from '@/lib/druck/preis';

describe('Geschenkbuch', () => {
  it('Preisstaffel 49 € / ab 5 Stück 39 €', () => {
    expect(preisJeExemplar(1)).toBe(4900);
    expect(preisJeExemplar(5)).toBe(3900);
    expect(gesamtCent(2)).toBe(9800);
    expect(() => gesamtCent(0)).toThrow();
    expect(() => gesamtCent(51)).toThrow();
  });

  it('säubert Zeichen, die die PDF-Schrift nicht kennt', () => {
    expect(saeubern('Öl „Zitat“ – ✦ 🙂 ß…')).toBe('Öl „Zitat“ –   ß...');
  });

  it('bricht Absätze in die Satzbreite um', async () => {
    const f = await (await PDFDocument.create()).embedFont(StandardFonts.TimesRoman);
    const z = umbrechen('Ein sehr langer Satz '.repeat(20), f, 10, 200);
    expect(z.length).toBeGreaterThan(3);
    expect(z.every((x) => f.widthOfTextAtSize(x, 10) <= 200)).toBe(true);
  });

  it('erzeugt einen druckfähigen Innenteil mit gerader Seitenzahl', async () => {
    const r = await innenteil({ titel: 'Ein Koffer voll Mut', autor: 'Test Autor', kapitel: [{ nr: 1, titel: 'Am Gleis', text: 'Er war neunzehn. '.repeat(600) }, { nr: 2, titel: null, text: 'Zweites Kapitel.' }] });
    expect(r.seiten % 2).toBe(0);
    expect(r.seiten).toBeGreaterThanOrEqual(MIN_SEITEN);
    expect((await PDFDocument.load(r.pdf)).getPageCount()).toBe(r.seiten);
  });

  it('erzeugt einen Umschlag in den gelieferten Maßen', async () => {
    const pdf = await umschlag({ titel: 'Titel', autor: 'Autor', kapitel: [], klappentext: 'Klappentext' }, { breite: 1000, hoehe: 700 }, rueckenSchaetzung(120));
    const p = (await PDFDocument.load(pdf)).getPage(0);
    expect(Math.round(p.getWidth())).toBe(1000);
    expect(Math.round(p.getHeight())).toBe(700);
  });
});
