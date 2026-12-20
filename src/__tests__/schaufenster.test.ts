import { describe, expect, it } from 'vitest';
import { BUCH_ID, SCHAUFENSTER_HINWEIS, demoKapitel, istSchaufenster, schaufensterAntwort, schaufensterDaten } from '@/lib/schaufenster';
import { PAKETE } from '@/lib/pakete/preis';

describe('Schaufenster der Web-App', () => {
  const d = schaufensterDaten({ paketeAktiv: true, jetzt: new Date('2026-12-20T12:00:00Z') });

  it('erkennt nur den festen Parameter', () => {
    expect(istSchaufenster('1')).toBe(true);
    expect(istSchaufenster(['1'])).toBe(true);
    expect(istSchaufenster('ja')).toBe(false);
    expect(istSchaufenster(undefined)).toBe(false);
  });

  it('teilt das Demo-Manuskript in drei Kapitel', () => {
    const k = demoKapitel();
    expect(k.map((x) => x.nr)).toEqual([1, 2, 3]);
    expect(k[1].titel).toBe('Die Werkstatt');
    expect(k.every((x) => x.absaetze.length >= 2)).toBe(true);
  });

  it('liefert Buch, Kapitel und echte Paketpreise', () => {
    expect(schaufensterAntwort(d, '/api/web/buecher', 'GET')).toMatchObject({ status: 200 });
    const stand = schaufensterAntwort(d, `/api/web/buecher?id=${BUCH_ID}`, 'GET')!.body as { kapitel: unknown[]; woerter_gesamt: number };
    expect(stand.kapitel).toHaveLength(3);
    expect(stand.woerter_gesamt).toBeGreaterThan(100);
    const a = schaufensterAntwort(d, `/api/web/pakete?buch=${BUCH_ID}`, 'GET')!.body as { pakete: { produkt: string; preis: string }[] };
    const ebook = a.pakete.find((p) => p.produkt === 'ebook')!;
    expect(ebook.preis).toBe(`${(PAKETE.ebook.cent / 100).toFixed(2).replace('.', ',')} €`);
  });

  it('sperrt Schreiben, lässt den anonymen Chat durch', () => {
    expect(schaufensterAntwort(d, '/api/web/pakete', 'POST')).toEqual({ status: 403, body: { error: SCHAUFENSTER_HINWEIS, schaufenster: true } });
    expect(schaufensterAntwort(d, '/api/werkstatt', 'POST')?.status).toBe(403);
    expect(schaufensterAntwort(d, '/api/web/chat', 'POST')).toBeNull();
    expect(schaufensterAntwort(d, '/api/web/chat', 'GET')).toBeNull();
    expect(schaufensterAntwort(d, '/api/feedback', 'POST')).toBeNull();
  });

  it('gibt Unbekanntes nie ans Netz weiter und lässt Seiten in Ruhe', () => {
    expect(schaufensterAntwort(d, '/api/web/konto?x=1', 'GET')?.status).toBe(403);
    expect(schaufensterAntwort(d, '/preise.html', 'GET')).toBeNull();
  });

  it('Werkstatt: Übersicht passt zu den Abschnitten', () => {
    const u = schaufensterAntwort(d, `/api/werkstatt?buch=${BUCH_ID}`, 'GET')!.body as { gesamt: { abschnitte: number; status: Record<string, number> } };
    const summe = Object.values(u.gesamt.status).reduce((a, b) => a + b, 0);
    expect(summe).toBe(u.gesamt.abschnitte);
    expect(u.gesamt.status.freigegeben).toBeGreaterThan(0);
  });
});
