import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import nextConfig from '../../next.config';
import { WEB_LOGIN_HINWEIS } from '@/lib/web-chat';

// Bot-Wache 29.12.2026: Bernd versprach Gästen, nach dem Anmelden gehe es weiter – in /app stand der Chat dann ohne nächsten Schritt.
const chat = readFileSync('public/assets/web-chat.js', 'utf8');

describe('Vom Gast-Chat zum gespeicherten Buch', () => {
  it('Bernd nennt genau die Knöpfe, die es gibt', () => {
    for (const knopf of ['Speichern und weiterschreiben', 'Buch anlegen und speichern']) {
      expect(WEB_LOGIN_HINWEIS).toContain(`„${knopf}“`);
      expect(chat).toContain(`'${knopf}'`);
    }
  });
  it('jede Anmeldung aus dem Chat führt in die Web-App, wo der Chat weiterläuft', () => {
    expect(chat).not.toContain("location.pathname + '#chat'");
    expect(chat).toContain("k.href = '/login?next=/app'");
  });
  it('das Buch wird erst auf Tipp angelegt, nie von selbst', () => {
    expect(chat.match(/senden\(BUCH_ANLEGEN\)/g)).toHaveLength(1);
    expect(chat).toContain("k.onclick = function () { zaehle('chat_buch_anlegen'); senden(BUCH_ANLEGEN); }");
  });
  it('/verbinden führt zur Anleitung', async () => {
    expect(await nextConfig.redirects!()).toContainEqual({ source: '/verbinden', destination: '/connector', permanent: false });
  });
});
