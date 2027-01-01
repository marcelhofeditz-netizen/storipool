import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { safeNext } from '@/lib/redirect';

// Bot-Wache 31.12.2026: „Jetzt buchen“ verlor beim Anmelden sein Ziel, und ohne web-chat.js blieb die Chat-Stelle leer.
const lies = (p: string) => readFileSync(p, 'utf8');
const ZIEL = '/app?bereich=buecher';

describe('Von der Preisseite zum Paket', () => {
  it('das Ziel übersteht die Anmeldung', () => {
    expect(lies('public/preise.html')).toContain(`a.href="${ZIEL}"`);
    expect(lies('public/preise.html')).not.toContain('/app#buecher');
    expect(safeNext(ZIEL)).toBe(ZIEL);
    expect(lies('src/app/app/page.tsx')).toContain(`encodeURIComponent('${ZIEL}')`);
    expect(lies('src/app/login/page.tsx')).toContain(`next === '${ZIEL}'`);
  });
  it('„Meine Bücher“ öffnet sich und nennt ohne Buch den nächsten Schritt', () => {
    const app = lies('src/app/app/web-app.tsx');
    expect(app).toContain("location.hash.slice(1) || bereich || 'chat'");
    expect(app).toContain('Buch anlegen</button>');
  });
});

describe('Chat lädt nicht', () => {
  it('Startseite und Web-App holen ihn einmal neu und melden sich dann', () => {
    const s = lies('public/index.html');
    expect(s).toContain('src="/assets/web-chat.js" onerror="chatFehlt(this)"');
    expect(s.indexOf('function chatFehlt')).toBeLessThan(s.indexOf('onerror="chatFehlt(this)"'));
    expect(lies('src/app/app/web-app.tsx')).toContain('setChatFehlt(true)');
  });
});
