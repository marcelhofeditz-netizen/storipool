import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Bot-Wache 31.12.2026: Bernd nannte schon in der ersten Antwort „Speichern und weiterschreiben“, der Knopf fehlte aber,
// und am Handy lagen Antwort und Eingabefeld unter dem Bildschirmrand.
const chat = readFileSync('public/assets/web-chat.js', 'utf8');
const muster = /var VOM_ANMELDEN = \/(.+)\/i;/.exec(chat);
const vomAnmelden = (t: string) => new RegExp(muster![1], 'i').test(t);

describe('Nach der ersten Frage', () => {
  it('spricht Bernd vom Anmelden oder Speichern-Knopf, steht der Knopf unter der Antwort', () => {
    for (const t of [
      'Du bist gerade nicht angemeldet, es wird noch nichts gespeichert.',
      'Tipp unter meiner Antwort auf „Speichern und weiterschreiben“.',
      'Dafür meldest dich kurz per E-Mail-Code an.',
      'Melde dich dafür kurz an.',
      'Nach dem Anmelden legst du dein Buch an.',
    ]) expect(vomAnmelden(t), t).toBe(true);
    expect(chat).toContain('fragen > 1 || VOM_ANMELDEN.test(');
  });
  it('ohne Bezug zum Anmelden bleibt die erste Antwort ohne Knopf', () => {
    expect(vomAnmelden('Woran erinnerst du dich zuerst, wenn du an den Hof denkst?')).toBe(false);
    expect(vomAnmelden('Beschreib mir das Bild, das sich zuerst meldet.')).toBe(false);
  });
  it('der Chat kommt nur bei der ersten Frage und nur auf der Website ins Bild', () => {
    expect(chat).toContain('var erste = !APP && !state.verlauf.length;');
    expect(chat).toMatch(/if \(erste && box\.getBoundingClientRect\(\)\.top \+ 700 > window\.innerHeight\)[^\n]*scrollIntoView/);
  });
  it('unbekannte Adressen zeigen eine deutsche Seite mit Weg zurück', () => {
    expect(existsSync('src/app/not-found.tsx')).toBe(true);
    const seite = readFileSync('src/app/not-found.tsx', 'utf8');
    expect(seite).toContain('Diese Seite gibt es nicht.');
    expect(seite).toContain('href="/#chat"');
  });
});
