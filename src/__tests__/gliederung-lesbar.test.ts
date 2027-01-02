import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { WEB_GLIEDERUNG, webSystem } from '../lib/web-chat';

// Bot-Wache 01.01.2027: Die Gliederung als Tabelle war am Handy unlesbar, Wörter wurden in Buchstaben zerlegt.
const chat = readFileSync('public/assets/web-chat.js', 'utf8');

describe('Gliederung im Chat', () => {
  it('Tabellenwörter werden nicht buchstabenweise umbrochen', () => {
    expect(chat).toContain('.fbc-m th,.fbc-m td{overflow-wrap:break-word}');
  });
  it('die Tabelle teilt ihren Klassennamen nicht mit den Reitern der Website', () => {
    expect(chat).toContain('<div class="fbc-tab">');
    expect(chat).not.toMatch(/class="tab"/);
    expect(chat).toContain("closest('.fbc-tab')"); // Kopieren und CSV finden die Tabelle
  });
  it('Bernd schreibt Gliederungen als Liste, für Gäste und Angemeldete', () => {
    for (const a of [true, false]) expect(webSystem(a)).toContain(WEB_GLIEDERUNG);
  });
});
