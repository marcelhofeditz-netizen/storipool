import { describe, expect, it } from 'vitest';
import { FAMILIE, THEMEN_PAKETE, familieAnleitung, paketeFuer, sensibleDaten, uebergabeLesen, uebergabeLink } from '@/lib/bot-familie';

describe('Bot-Familie', () => {
  it('Pakete enthalten nur bekannte Bots', () => {
    for (const p of THEMEN_PAKETE) for (const b of p.bots) expect(FAMILIE.some((g) => g.id === b)).toBe(true);
  });
  it('Pakete für einen Bot', () => {
    expect(paketeFuer('gutachterbot').map((p) => p.titel)).toContain('Immobilie kaufen');
    expect(paketeFuer('x', 'lernen')[0].bots[0].id).toBe('trainingsbot');
  });
  it('sensible Daten werden erkannt', () => {
    expect(sensibleDaten('Ruf an: 0151 50467537')).toContain('Telefonnummer');
    expect(sensibleDaten('IBAN DE89 3704 0044 0532 0130 00')).toContain('Bankverbindung');
    expect(sensibleDaten('Steuer-ID 12345678901')).toContain('Steuer-ID oder Steuernummer');
    expect(sensibleDaten('EFH Baujahr 1975, 140 m² Wohnfläche, Hamburg')).toEqual([]);
  });
  it('Übergabe hin und zurück (Umlaute)', () => {
    const r = uebergabeLink('gutachterbot', 'baufinanzierungsbot', 'Einfamilienhaus in Hamburg, Wertindikation voraussichtlich 610.000 €, Kaufpreis 590.000 € – Finanzierung prüfen.');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.link.startsWith('https://www.baufinanzierungsbot.de/weiter#u=')).toBe(true);
    const l = uebergabeLesen(r.link.slice(r.link.indexOf('#')));
    expect(l?.von.id).toBe('gutachterbot');
    expect(l?.text).toContain('Einfamilienhaus');
    expect(l?.text).toContain('–');
  });
  it('Übergabe abgelehnt: Ziel ohne /weiter, sensible Daten, zu kurz, sich selbst', () => {
    expect(uebergabeLink('gutachterbot', 'architektenbot', 'zu kurz').ok).toBe(false);
    expect(uebergabeLink('gutachterbot', 'baufinanzierungsbot', 'Bitte melden: max@example.de wegen Finanzierung des Hauses').ok).toBe(false);
    expect(uebergabeLink('gutachterbot', 'baufinanzierungsbot', 'kurz').ok).toBe(false);
    expect(uebergabeLink('gutachterbot', 'gutachterbot', 'x'.repeat(40)).ok).toBe(false);
  });
  it('kaputte oder fremde Links werden ignoriert', () => {
    expect(uebergabeLesen('#u=nichtbase64!!')).toBeNull();
    expect(uebergabeLesen('#x=1')).toBeNull();
    const fremd = Buffer.from(JSON.stringify({ v: 'boesebot', t: 'x'.repeat(40) })).toString('base64url');
    expect(uebergabeLesen(`#u=${fremd}`)).toBeNull();
  });
  it('kein Abschnitt für Bots außerhalb der Familie', () => expect(familieAnleitung('qedbot', 'https://qedbot.com')).toBe(''));
  it('Anleitung nennt Geschwister, nicht sich selbst', () => {
    const a = familieAnleitung('gutachterbot', 'https://www.gutachterbot.de');
    expect(a).toContain('Baufinanzierungsbot');
    expect(a).not.toContain('Gutachterbot (');
    expect(a).toContain('gutachterbot_familie');
  });
});
