import { describe, expect, it } from 'vitest';
import { teileText, zuMp3, verbinde } from '@/lib/leserunde/tts';

function wav(sekunden: number, rate = 24000): Uint8Array {
  const n = sekunden * rate;
  const b = new ArrayBuffer(44 + n * 2);
  const v = new DataView(b);
  const s = (o: number, t: string) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); s(8, 'WAVE'); s(12, 'fmt '); v.setUint32(16, 16, true);
  v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, rate, true); v.setUint32(28, rate * 2, true);
  v.setUint16(32, 2, true); v.setUint16(34, 16, true); s(36, 'data'); v.setUint32(40, n * 2, true);
  for (let i = 0; i < n; i++) v.setInt16(44 + 2 * i, Math.round(8000 * Math.sin(i / 10)), true);
  return new Uint8Array(b);
}

describe('Leserunde TTS', () => {
  it('teilt Text an Absätzen und hält die Höchstlänge ein', () => {
    const text = Array.from({ length: 30 }, (_, i) => `Absatz ${i}. ` + 'Ein Satz mit Worten. '.repeat(20)).join('\n\n');
    const teile = teileText(text, 1800);
    expect(teile.length).toBeGreaterThan(3);
    expect(teile.every((t) => t.length <= 1800)).toBe(true);
    expect(teile.join(' ').replace(/\s+/g, ' ')).toContain('Absatz 29.');
  });
  it('kodiert WAV nach MP3 und lässt MP3 unverändert', () => {
    const mp3 = zuMp3(wav(2));
    expect(mp3[0]).toBe(0xff);
    expect(mp3.length).toBeGreaterThan(10000);
    expect(zuMp3(mp3)).toBe(mp3);
    expect(verbinde([mp3, mp3]).length).toBe(mp3.length * 2);
  });
});
