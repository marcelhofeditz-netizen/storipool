import { describe, expect, it } from 'vitest';
import { abschnittMarkdown, liesMich } from '@/lib/werkstatt/archiv';

describe('Autorenarchiv', () => {
  const a = { id: 'a1', kapitel_nr: 3, kapitel_titel: 'Die Macht der ersten Zahl', pos: 0, status: 'freigegeben', original: 'Originaltext.', original_hash: 'abc', eltern_ids: ['alt1'], created_at: '2026-12-06' };
  const f = (art: string, text: string, extra = {}) => ({ id: art, abschnitt_id: 'a1', art, text, basis_id: null, aufnahme_id: null, stufe: null, modell: null, prompt_version: null, aenderungen: null, fragen: null, created_at: '2026-12-06T10:00:00Z', ...extra });
  it('schreibt Original mit Prüfsumme und alle Fassungen in Reihenfolge', () => {
    const md = abschnittMarkdown(a, [f('rohtranskript', 'Mein Diktat.', { aufnahme_id: 'x1' }), f('freigabe', 'Fertig.', { stufe: 2, aenderungen: { herkunft: { kategorie: 'aus_diktat_redigiert' } } })],
      [{ id: 'x1', abschnitt_id: 'a1', pfad: 'u/b/a1/datei.m4a', format: 'audio/mp4', dauer_s: 60, bytes: 1000, sha256: 'h', created_at: '2026' }]);
    expect(md).toContain('SHA-256: abc');
    expect(md).toContain('Hervorgegangen aus: alt1');
    expect(md.indexOf('Diktat (Rohtranskript)')).toBeLessThan(md.indexOf('Freigabe (Stufe 2)'));
    expect(md).toContain('Aufnahme: datei.m4a');
    expect(md).toContain('aus_diktat_redigiert');
  });
  it('erklärt Inhalt, Prüfung und Grenzen', () => {
    const t = liesMich({ titel: 'Buch', autor: 'Autor', abschnitte: 2, fassungen: 5, aufnahmen: 3, imArchiv: 3, ereignisse: 9, ketteOk: true });
    expect(t).toContain('lückenlos');
    expect(t).toContain('kein Zertifikat');
    expect(t).toContain('SHA-256');
  });
});
