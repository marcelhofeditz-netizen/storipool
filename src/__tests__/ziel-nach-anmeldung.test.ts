import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ANKER, nextMitAnker, safeNext } from '@/lib/redirect';

// Bot-Wache 01.01.2027: Ziele hinter # gingen beim Anmelden verloren, Ratgeber-Knöpfe führten zu einem leeren Chat.
const lies = (p: string) => readFileSync(p, 'utf8');

describe('Ziele hinter # überstehen die Anmeldung', () => {
  it('bekannte Bereiche der Web-App wandern in das Rücksprungziel', () => {
    for (const a of ANKER) expect(safeNext(nextMitAnker('/app', `#${a}`))).toBe(`/app#${a}`);
    expect(nextMitAnker('/app?bereich=buecher', '#konto')).toBe('/app?bereich=buecher#konto');
  });
  it('alles andere bleibt unverändert', () => {
    expect(nextMitAnker('/app', '')).toBe('/app');
    expect(nextMitAnker('/app', '#frage=x')).toBe('/app');
    expect(nextMitAnker('/app#konto', '#buecher')).toBe('/app#konto');
    expect(nextMitAnker('/oauth/authorize?client_id=1', '#konto')).toBe('/oauth/authorize?client_id=1');
  });
  it('jeder Reiter der Web-App ist bekannt, und die Anmeldeseite nutzt es', () => {
    const tabs = /const TABS: Tab\[\] = \[([^\]]+)\]/.exec(lies('src/app/app/web-app.tsx'))![1].match(/\w+/g);
    expect(tabs).toEqual(ANKER);
    expect(lies('src/app/login/page.tsx')).toContain('<AnkerBehalten />');
  });
  it('„Zur Autorenwerkstatt“ und die Gutschein-Mail nennen den Bereich', () => {
    expect(lies('public/index.html')).toContain('href="/app#werkstatt">Zur Autorenwerkstatt');
    expect(lies('src/lib/gutschein.ts')).toContain('/app#buecher anmelden');
  });
});

describe('Ratgeber führen mit einer passenden Nachricht in den Chat', () => {
  const seiten = readdirSync('public/ratgeber').filter((f) => f !== 'index.html');
  it.each(seiten)('%s', (f) => {
    const s = lies(`public/ratgeber/${f}`);
    const frage = /class="btn btn-primary" href="\/#frage=([^"]+)"/.exec(s);
    expect(frage && decodeURIComponent(frage[1]).length).toBeGreaterThan(20);
    expect(s).not.toContain('Er macht Titel, Einband');
    expect(s).not.toContain('Zauberbuch');
  });
});
