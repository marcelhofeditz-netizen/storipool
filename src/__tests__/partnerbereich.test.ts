import { describe, expect, it } from 'vitest';
import { dateiPfad, dateiPruefen, pfadGehoertPartner, preiseAlsText, preiseAusText, preiseBereinigen, preisZahl, profilBereinigen, profilCheckliste } from '../lib/partnerbereich';

describe('Partnerbereich', () => {
  it('liest Preise in deutscher und englischer Schreibweise', () => {
    expect(preisZahl('45')).toBe(45);
    expect(preisZahl('45,50 €')).toBe(45.5);
    expect(preisZahl('1.250,00')).toBe(1250);
    expect(preisZahl('1.250 €')).toBe(1250);
    expect(preisZahl('45.50')).toBe(45.5);
    expect(preisZahl('1,250.5')).toBe(1250.5);
    expect(preisZahl(12.345)).toBe(12.35);
    expect(preisZahl('-3')).toBeNull();
    expect(preisZahl('abc')).toBeNull();
    expect(preisZahl('')).toBeNull();
  });

  it('übernimmt Preiszeilen aus dem Formular und meldet kaputte Zeilen', () => {
    const r = preiseAusText('Stundensatz Geselle; Std; 58\n# Kommentar\nFliesen verlegen; m²; 65,00; Bad\nOhne Preis; m²;\nAnfahrt;; 35');
    expect(r.preise).toEqual([
      { position: 'Stundensatz Geselle', einheit: 'Std', preis_netto: 58 },
      { position: 'Fliesen verlegen', einheit: 'm²', preis_netto: 65, bereich: 'Bad' },
      { position: 'Anfahrt', einheit: 'pauschal', preis_netto: 35 },
    ]);
    expect(r.fehler).toHaveLength(1);
    expect(preiseAusText(preiseAlsText(r.preise)).preise).toEqual(r.preise);
  });

  it('begrenzt Preislisten', () => {
    expect(preiseBereinigen('x').fehler[0]).toMatch(/Liste/);
    const viele = Array.from({ length: 305 }, (_, i) => ({ position: `P${i}`, einheit: 'Std', preis_netto: 1 }));
    const r = preiseBereinigen(viele);
    expect(r.preise).toHaveLength(300);
    expect(r.fehler.at(-1)).toMatch(/300/);
  });

  it('prüft Dateien und säubert Namen', () => {
    expect(dateiPruefen('KVA Müller 2026.pdf', 1000)).toEqual({ ok: true, name: 'KVA_Mueller_2026.pdf' });
    expect(dateiPruefen('foto.HEIC', 1000)).toMatchObject({ ok: false });
    expect(dateiPruefen('virus.exe', 1000)).toMatchObject({ ok: false });
    expect(dateiPruefen('gross.pdf', 30 * 1024 * 1024)).toMatchObject({ ok: false });
    expect(dateiPruefen('leer.pdf', 0)).toMatchObject({ ok: false });
    expect(dateiPruefen('../../x.pdf', 10)).toEqual({ ok: true, name: 'x.pdf' });
  });

  it('erlaubt nur Pfade im eigenen Ordner', () => {
    const p = dateiPfad('abc', '1234abcd', 'a.pdf');
    expect(pfadGehoertPartner(p, 'abc')).toBe(true);
    expect(pfadGehoertPartner(p, 'abd')).toBe(false);
    expect(pfadGehoertPartner('abc/../xyz/a.pdf', 'abc')).toBe(false);
    expect(pfadGehoertPartner('abc/x/a.pdf', 'abc')).toBe(false);
  });

  it('säubert Profile', () => {
    const r = profilBereinigen({ website: 'www.firma.de', leistungen: 'Bad, Trockenbau, Bad, ', region: '  Hamburg ' });
    expect(r.fehler).toBeNull();
    expect(r.profil).toEqual({ website: 'https://www.firma.de', leistungen: ['Bad', 'Trockenbau'], region: 'Hamburg' });
    expect(profilBereinigen({ website: 'kein link' }).fehler).toMatch(/Website/);
    expect(profilBereinigen({ name: ' ' }).fehler).toMatch(/Name/);
    expect(profilBereinigen({})).toEqual({ profil: {}, fehler: null });
  });

  it('Checkliste zählt Kostenvoranschläge als Preise', () => {
    const leer = profilCheckliste({}, []);
    expect(leer.every((c) => !c.erledigt)).toBe(true);
    const c = profilCheckliste({ firma: 'F', telefon: '1', region: 'HH', leistungen: ['Bad'], beschreibung: 'x' }, [{ art: 'kostenvoranschlag' }, { art: 'nachweis' }]);
    expect(c.every((x) => x.erledigt)).toBe(true);
  });
});
