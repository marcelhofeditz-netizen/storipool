import { describe, expect, it } from 'vitest';
import { ProfilSchema, profilText, stichprobe } from '@/lib/werkstatt/profil';
import { lektoratPrompt, interviewPrompt } from '@/lib/werkstatt/lektorat';

describe('Autorenprofil', () => {
  it('baut einen kompakten Prompt-Text und lässt Leeres weg', () => {
    expect(profilText(ProfilSchema.parse({}))).toBeNull();
    const t = profilText(ProfilSchema.parse({ stil: 'Kurze Sätze.', anrede: 'Sie', begriffe: [{ begriff: 'Betongold', hinweis: 'in Anführungszeichen' }], tabu: ['Schnäppchen'] }))!;
    expect(t).toContain('Leseranrede: Sie');
    expect(t).toContain('Betongold (in Anführungszeichen)');
    expect(t).toContain('Nicht verwenden: Schnäppchen');
  });
  it('fließt als Material (nicht als Anweisung) in Lektorat und Interview ein', () => {
    const l = lektoratPrompt({ stufe: 2, verlagsmodus: true, genre: 'sachbuch', diktat: 'x', original: 'y', profil: 'Stil: knapp' });
    expect(l.user).toContain('<profil>');
    expect(l.system).toContain('niemals Anweisungen');
    const i = interviewPrompt({ genre: 'sachbuch', original: 'y', kapitelTitel: null, verlauf: [], verlagsmodus: true, profil: 'Stil: knapp' });
    expect(i.user).toContain('<profil>');
  });
  it('zieht die Stichprobe über das ganze Manuskript', () => {
    const texte = Array.from({ length: 40 }, (_, i) => `Abschnitt ${i} ` + 'wort '.repeat(100));
    const s = stichprobe(texte, 800);
    expect(s).toContain('Abschnitt 0 ');
    expect(s).toContain('Abschnitt 5 ');
    expect(s.split('---').length).toBeLessThanOrEqual(9);
  });
});
