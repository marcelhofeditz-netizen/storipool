import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { OHNE_TRANSKRIPT, transkriptionAktiv } from '../lib/werkstatt/arbeit';
import { schaufensterDaten } from '../lib/schaufenster';

const lies = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');

describe('Werkstatt: Diktat ohne Sackgasse', () => {
  afterEach(() => vi.unstubAllEnvs());

  it('kennt den Stand der Umwandlung in Text', () => {
    vi.stubEnv('ELEVENLABS_API_KEY', '');
    expect(transkriptionAktiv()).toBe(false);
    vi.stubEnv('ELEVENLABS_API_KEY', 'test');
    expect(transkriptionAktiv()).toBe(true);
  });

  it('verspricht kein späteres Transkript und nennt den nächsten Schritt', () => {
    expect(OHNE_TRANSKRIPT).not.toMatch(/später|wird .*transkribiert/);
    expect(OHNE_TRANSKRIPT).toContain('Textfeld');
  });

  it('zeigt im Schaufenster denselben Stand wie im Konto', () => {
    const stand = (transkription: boolean) => Object.entries(schaufensterDaten({ paketeAktiv: false, transkription }))
      .filter(([k]) => k.startsWith('/api/werkstatt?abschnitt=')).map(([, v]) => (v as { transkription: boolean }).transkription);
    expect(new Set(stand(false))).toEqual(new Set([false]));
    expect(new Set(stand(true))).toEqual(new Set([true]));
  });

  it('getippter Text bleibt „geschrieben“, die Herkunft wird nicht aufgewertet', () => {
    expect(lies('src/app/app/werkstatt.tsx')).toContain("art: 'geschrieben', text: entwurf");
  });
});

describe('Web-App: Links und Fragen gehen nicht ins Leere', () => {
  it('wechselt bei /app#… auch in der geöffneten App', () => {
    expect(lies('src/app/app/web-app.tsx')).toContain("addEventListener('hashchange'");
  });
  it('legt eine Frage ins Eingabefeld, solange Bernd schreibt', () => {
    expect(lies('public/assets/web-chat.js')).toMatch(/function frageVonAussen\(t\) \{[^}]*if \(state\.busy\) \{ ta\.value = String\(t\)/);
  });
});
