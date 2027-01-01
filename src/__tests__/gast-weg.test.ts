import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

// Bot-Wache 30.12.2026: Gäste standen vor der ersten Antwort an einer leeren Anmeldung, Fragen aus der Web-App gingen verloren.
const lies = (p: string) => readFileSync(p, 'utf8');

describe('Weg ohne Konto', () => {
  it('die Anmeldung zeigt Gästen aus /app den Chat ohne Anmeldung', () => {
    expect(lies('src/app/app/page.tsx')).toContain("redirect('/login?next=/app&gast=1')");
    const login = lies('src/app/login/page.tsx');
    expect(login).toContain("one(sp.gast) === '1' && (next === '/app' || paket)");
    expect(login).toContain('href="/#chat"');
    expect(lies('public/index.html')).toContain('<div id="chat">');
  });
  it('/weiter führt Gäste in den Chat der Startseite, gesendet wird dort erst vom Nutzer', () => {
    const w = lies('src/app/weiter/weiter.tsx');
    expect(w).toContain('if (!angemeldet) { location.href = `/#frage=${encodeURIComponent(frage)}`; return; }');
  });
  it('Fragen aus der Web-App warten, bis der Chat geladen ist', () => {
    const app = lies('src/app/app/web-app.tsx'); const chat = lies('public/assets/web-chat.js');
    expect(app).toContain('w.selfpublishbotFrage = t');
    expect(chat).toContain('window.selfpublishbotChat = true');
    expect(chat.indexOf('window.selfpublishbotChat = true')).toBeGreaterThan(chat.indexOf('laden(); zeichnen(true);'));
  });
  it('Geschenk- und Preisseite versprechen keine Lieferung zu einem vergangenen Fest', () => {
    for (const p of ['public/geschenk.html', 'public/preise.html']) expect(lies(p)).not.toMatch(/vor Weihnachten|Heiligabend|unter den Baum|🎄/i);
  });
});
