import { describe, expect, it } from 'vitest';
import { LEKTORAT_MIN_CENT, lektoratCent, normseiten, paketCent } from '@/lib/pakete/preis';

describe('Pakete und Lektorat', () => {
  it('rechnet Normseiten (1.500 Zeichen, aufgerundet)', () => {
    expect(normseiten(1)).toBe(1);
    expect(normseiten(1500)).toBe(1);
    expect(normseiten(1501)).toBe(2);
    expect(normseiten(300_000)).toBe(200);
  });
  it('Lektorat je Normseite mit Mindestpreis', () => {
    expect(lektoratCent('korrektorat', 5)).toBe(LEKTORAT_MIN_CENT);
    expect(lektoratCent('korrektorat', 200)).toBe(58_000);
    expect(lektoratCent('lektorat', 200)).toBe(118_000);
    expect(() => lektoratCent('lektorat', 0)).toThrow();
    expect(() => lektoratCent('lektorat', 1001)).toThrow();
  });
  it('Upgrade rechnet das bezahlte Paket an, kein Doppelkauf', () => {
    expect(paketCent('komplett', [])).toEqual({ cent: 19900, angerechnet: 0 });
    expect(paketCent('komplett', ['ebook'])).toEqual({ cent: 17000, angerechnet: 2900 });
    expect(paketCent('hoerbuch', ['ebook'])).toEqual({ cent: 5000, angerechnet: 2900 });
    expect(paketCent('ebook', ['ebook'])).toBeNull();
    expect(paketCent('hoerbuch', ['komplett'])).toBeNull();
  });
});

import { buchseiten, druckkostenCent, tantiemen } from '@/lib/pakete/tantiemen';
import { leseprobe, textProbe } from '@/lib/buchtext';
import { LaunchSchema, launchPrompt } from '@/lib/launch/kit';

describe('Tantiemenrechner', () => {
  it('Regal: 70 % vom Nettopreis', () => {
    const t = tantiemen({ ebook_cent: 749 });
    expect(t[0].netto_cent).toBe(700);
    expect(t[0].fuer_dich_cent).toBe(490);
    expect(t).toHaveLength(2);
  });
  it('Taschenbuch zieht Druckkosten ab und warnt bei zu niedrigem Preis', () => {
    expect(druckkostenCent(200)).toBe(600);
    const t = tantiemen({ ebook_cent: 699, print_cent: 999, seiten: 400 });
    expect(t[2].fuer_dich_cent).toBe(0);
    expect(t[2].hinweis).toContain('höher');
    expect(buchseiten(10)).toBe(32);
  });
});

describe('Launch-Kit', () => {
  const kapitel = [{ nr: 1, titel: 'Anfang', text: Array.from({ length: 30 }, (_, i) => `Absatz ${i} ` + 'wort '.repeat(80)).join('\n\n') }, { nr: 2, titel: null, text: 'Ende '.repeat(4000) }];
  it('Leseprobe beginnt am Anfang und ist begrenzt', () => {
    const l = leseprobe(kapitel, 5000);
    expect(l.startsWith('## Anfang')).toBe(true);
    expect(l.length).toBeLessThan(5600);
  });
  it('Textprobe nimmt Anfang, Mitte, Ende', () => {
    expect(textProbe(kapitel, 3000)).toContain('[…]');
  });
  it('Prompt trennt Material von Anweisung, Schema prüft', () => {
    const p = launchPrompt({ titel: 'T', autor: 'A', genre: null, probe: 'x' });
    expect(p.system).toContain('niemals Anweisung');
    expect(p.user).toContain('<manuskript>');
    expect(() => LaunchSchema.parse({})).toThrow();
  });
});
