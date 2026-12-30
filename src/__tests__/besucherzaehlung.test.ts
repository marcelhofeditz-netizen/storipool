import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { istPersoenlicherPfad, zaehlbareAdresse, zaehlbarerVerweis } from '../lib/zaehlung';

const WURZEL = join(process.cwd(), 'src/app');
const TOKEN_ORDNER = /^\[(\.\.\.)?(token|code|key|secret|link|admin|mandant|id|host)\]$/;
/** Teil im Pfad, aber öffentlich: Werbelink des Partnerprogramms, Mietinserat */
const OEFFENTLICH = ['/p/', '/mieten/erfunden123'];

/** Alle Seiten mit persönlichem Teil im Pfad, als Beispieladresse mit erfundenem Token. */
function tokenSeiten(ordner = WURZEL, teile: string[] = []): string[] {
  const aus: string[] = [];
  for (const e of readdirSync(ordner, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (ordner === WURZEL && e.name === 'api') continue;
      aus.push(...tokenSeiten(join(ordner, e.name), /^\(.*\)$/.test(e.name) ? teile : [...teile, e.name]));
    } else if (e.name === 'page.tsx' && teile.some((t) => TOKEN_ORDNER.test(t))) {
      aus.push('/' + teile.map((t) => (t.startsWith('[') ? 'erfunden123' : t)).join('/'));
    }
  }
  return aus.filter((s) => !OEFFENTLICH.some((o) => s.startsWith(o)));
}

describe('Besucherzählung und persönliche Links', () => {
  it('kennt jede Seite mit Token im Pfad', () => {
    const seiten = tokenSeiten();
    expect(seiten.length).toBeGreaterThan(0);
    expect(seiten.filter((s) => !istPersoenlicherPfad(s))).toEqual([]);
  });
  it('zählt auf persönlichen Seiten nichts', () => {
    for (const p of ['/partner/abc', '//partner/abc', '/%70artner/abc', '/bericht/x?utm_source=mail', '/app?token=geheim', '/x?t=geheim']) {
      expect(zaehlbareAdresse(`https://www.example.com${p}`), p).toBeNull();
    }
  });
  it('zählt öffentliche Seiten weiter, ohne Zugänge in der Adresse', () => {
    for (const p of ['/', '/partner', '/partner/', '/login', '/app', '/connector', '/partners/x']) expect(zaehlbareAdresse(`https://www.example.com${p}`), p).toBe(`https://www.example.com${p}`);
    expect(zaehlbareAdresse('https://www.example.com/zurueck?session=cs_1&utm_source=pdf#frage=x')).toBe('https://www.example.com/zurueck?utm_source=pdf');
    expect(zaehlbarerVerweis('https://www.example.com/partner/geheim')).toBe('https://www.example.com/');
    expect(zaehlbarerVerweis('')).toBe('');
  });
  it('das Layout lädt t.js nicht mehr: es schickt bei jedem Seitenwechsel die volle Adresse', () => {
    const layout = readFileSync(join(WURZEL, 'layout.tsx'), 'utf8');
    expect(layout).toContain('<BesucherZaehlung />');
    expect(layout).not.toContain('vibe-league.com');
  });
});
