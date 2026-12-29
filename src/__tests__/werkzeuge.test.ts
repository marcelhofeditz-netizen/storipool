import { readFileSync, readdirSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import bot from '@/legacy/bot.js';
import { runLegacy } from '@/lib/legacy';

// Bot-Wache 29.12.2026: Die kostenlosen Werkzeuge zeigten bei KI-Ausfall feste Vorlagen als „KI-Vorschläge“.
const lies = (p: string) => readFileSync(p, 'utf8');
const anfrage = (mode = 'titel') => runLegacy(bot as never, new Request('https://x/api/bot', { method: 'POST', body: JSON.stringify({ mode, text: 'Eine Frau erbt ein Weingut an der Mosel.' }) }));
const claude = (text: string) => new Response(JSON.stringify({ content: [{ type: 'text', text }] }), { status: 200 });

describe('Buch-Werkzeuge: Endpunkt', () => {
  beforeEach(() => { vi.stubEnv('ANTHROPIC_API_KEY', 'test'); vi.stubEnv('AI_GATEWAY_API_KEY', ''); vi.stubEnv('VERCEL_OIDC_TOKEN', ''); vi.spyOn(console, 'error').mockImplementation(() => undefined); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('fragt Claude direkt, ohne Nachdenken und ohne temperature', async () => {
    const f = vi.fn(async (_url: string, _init: RequestInit) => claude('{"items":[{"title":"Moselbriefe","subtitle":"Roman"}]}'));
    vi.stubGlobal('fetch', f);
    const r = await anfrage();
    expect(r.status).toBe(200);
    expect((await r.json()).data.items[0].title).toBe('Moselbriefe');
    expect(f.mock.calls[0][0]).toBe('https://api.anthropic.com/v1/messages');
    const b = JSON.parse(String(f.mock.calls[0][1].body));
    expect(b.thinking).toEqual({ type: 'disabled' });
    expect(b).not.toHaveProperty('temperature');
  });
  it('kaputtes JSON: zweiter Versuch', async () => {
    const f = vi.fn().mockResolvedValueOnce(claude('{"items":[')).mockResolvedValueOnce(claude('{"items":[]}'));
    vi.stubGlobal('fetch', f);
    expect((await anfrage()).status).toBe(200);
    expect(f).toHaveBeenCalledTimes(2);
  });
  it('Ausfall ist ein Fehler, nie ein erfundenes Ergebnis', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('', { status: 500 })));
    const r = await anfrage();
    expect(r.status).toBeGreaterThanOrEqual(500);
    expect(await r.json()).not.toHaveProperty('data');
  });
});

describe('Buch-Werkzeuge: Seiten', () => {
  it('keine festen Textvorlagen mehr im Browser', () => {
    expect(lies('public/assets/app.js')).not.toMatch(/Was % verschweigt|Es war einer dieser Tage/);
  });
  it('am Handy bekommt das Eingabefeld des Chats die ganze Breite', () => {
    expect(lies('public/assets/web-chat.js')).toMatch(/max-width:600px\)\{\.fbc-in\{flex-wrap:wrap\}\.fbc-in textarea\{order:-1;flex:1 0 100%/);
  });
  it('der nächste Schritt führt in den sichtbaren Chat', () => {
    expect(lies('public/index.html')).toMatch(/<div id="chat">/);
    expect(lies('public/assets/tools.js')).not.toContain('/#bot');
    expect(lies('public/assets/tools.js')).toContain('/#frage=');
    for (const f of readdirSync('public/tools')) expect(lies(`public/tools/${f}`), f).toContain('href="/#chat">Mein Buch in einem Satz starten');
  });
});
