import { describe, expect, it } from 'vitest';
import { ADRESSE, CLAUDE_LINK, NAME, zielNachLogin } from '../lib/verbinden';

const neu = { gesehen: false, verbunden: false };

describe('Connector-Schritt nach der Anmeldung', () => {
  it('füllt Name und Adresse im offiziellen Claude-Dialog aus', () => {
    const u = new URL(CLAUDE_LINK);
    expect(u.origin + u.pathname).toBe('https://claude.ai/customize/connectors');
    expect(u.searchParams.get('modal')).toBe('add-custom-connector');
    expect(u.searchParams.get('connectorName')).toBe(NAME);
    expect(u.searchParams.get('connectorUrl')).toBe(ADRESSE);
  });
  it('kommt auf dem Weg in die Web-App und behält das Ziel', () => {
    expect(zielNachLogin('/app', neu)).toBe('/verbinden?next=%2Fapp');
    expect(zielNachLogin('/app#ergebnisse', neu)).toBe('/verbinden?next=%2Fapp%23ergebnisse');
  });
  it('unterbricht nie Connector-Anmeldung, Buchung oder andere Ziele', () => {
    for (const n of ['/oauth/authorize?client_id=x', '/app?buchen=plus_monat', '/partner']) expect(zielNachLogin(n, neu)).toBe(n);
  });
  it('kommt nur einmal und nie, wenn schon verbunden', () => {
    expect(zielNachLogin('/app', { gesehen: true, verbunden: false })).toBe('/app');
    expect(zielNachLogin('/app', { gesehen: false, verbunden: true })).toBe('/app');
  });
});
