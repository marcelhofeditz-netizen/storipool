import { describe, expect, it } from 'vitest';
import { kapitelAnsage, kapitelDatei, mitHoerbuch, planeTeile } from '@/lib/pakete/hoerbuch-plan';

describe('Hörbuch-Plan', () => {
  it('Ansage mit und ohne Titel, ohne doppeltes „Kapitel“', () => {
    expect(kapitelAnsage({ nr: 3, titel: 'Der Sommer am See' })).toBe('Kapitel 3. Der Sommer am See.');
    expect(kapitelAnsage({ nr: 2, titel: null })).toBe('Kapitel 2.');
    expect(kapitelAnsage({ nr: 1, titel: 'Kapitel 1: Anfang' })).toBe('Kapitel 1: Anfang.');
  });

  it('leere Kapitel fallen weg, Teile je Kapitel ab 1, Ansage im ersten Teil', () => {
    const lang = Array.from({ length: 30 }, (_, i) => `Satz Nummer ${i} ist ein ganz normaler Satz mit etwas Inhalt.`).join(' ');
    const t = planeTeile([{ nr: 1, titel: 'Start', text: 'Kurz.' }, { nr: 2, titel: null, text: '   ' }, { nr: 3, titel: 'Lang', text: lang }], 400);
    expect(t[0]).toEqual({ kapitel_nr: 1, teil_nr: 1, text: 'Kapitel 1. Start.\n\nKurz.' });
    expect(t.some((x) => x.kapitel_nr === 2)).toBe(false);
    const k3 = t.filter((x) => x.kapitel_nr === 3);
    expect(k3.length).toBeGreaterThan(1);
    expect(k3.map((x) => x.teil_nr)).toEqual(k3.map((_, i) => i + 1));
    expect(k3[0].text.startsWith('Kapitel 3. Lang.')).toBe(true);
    expect(k3.every((x) => x.text.length <= 400)).toBe(true);
  });

  it('nur Hörbuch und Komplett, Dateiname ohne Sonderzeichen', () => {
    expect(mitHoerbuch('hoerbuch')).toBe(true);
    expect(mitHoerbuch('komplett')).toBe(true);
    expect(mitHoerbuch('ebook')).toBe(false);
    expect(kapitelDatei('Omas Geschichte: Früher & heute', 4)).toBe('Omas_Geschichte_Fruher_heute_04.mp3');
  });
});

import { hoerprobeSchneiden, katalogHoerprobe } from '@/lib/pakete/hoerbuch-plan';

describe('Hörprobe', () => {
  it('schneidet ab dem Frame (ohne Xing) auf die Sekunden nach Bitrate', () => {
    const mp3 = new Uint8Array(2_000_000);
    const p = hoerprobeSchneiden(mp3, { start: 10, kbps: 64, laenge: 200, xing: true }, 180);
    expect(p.length).toBe(64_000 / 8 * 180);
    expect(p.byteOffset).toBe(210);
    expect(hoerprobeSchneiden(new Uint8Array(1000), null, 180).length).toBe(1000);
  });
  it('Katalog-Eintrag mit Kapiteltitel oder „Der Anfang“', () => {
    expect(katalogHoerprobe('https://x', 'Kindheit in Hameln')).toEqual({ url: 'https://x', titel: 'Kindheit in Hameln', laenge: 'ca. 3 Min.' });
    expect(katalogHoerprobe('https://x', null).titel).toBe('Der Anfang');
  });
});
