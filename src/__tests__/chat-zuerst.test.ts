import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Bot-Wache 30.12.2026: Das Eingabefeld lag am Handy hinter über zwei Bildschirmen, „Buch starten“ führte über die Anmeldung.
const seite = readFileSync('public/index.html', 'utf8');
const chat = readFileSync('public/assets/web-chat.js', 'utf8');

describe('Startseite: Chat zuerst', () => {
  it('der Chat steht direkt hinter Überschrift und Kurztext, vor den Produktkarten', () => {
    const h1 = seite.indexOf('<h1>Dein Buch.'); const c = seite.indexOf('<div id="chat">'); const p = seite.indexOf('<div id="produkte">');
    expect(h1).toBeGreaterThan(0);
    expect(c).toBeGreaterThan(h1);
    expect(p).toBeGreaterThan(c);
  });
  it('„Buch starten“ führt in den Chat, nicht zur Anmeldung', () => {
    expect(seite).toContain('<a class="pr-karte" href="#chat" data-chat-start>');
    expect(seite).not.toContain('<a class="pr-karte" href="/app">');
  });
  it('der Hinweis zum Speichern und der Fuß des Chats bleiben sichtbar, nur weiter unten', () => {
    expect(seite).not.toMatch(/\.fbc-(beta|foot)[^{]*\{[^}]*display:none/);
    expect(chat).toContain('Damit Kapitel und Herkunftssiegel gespeichert werden, melde dich an');
  });
  it('gezählt wird die erste Frage nur mit Namen', () => {
    expect(chat).toContain("if (!APP && !state.verlauf.length) zaehle('chat_frage');");
  });
});
