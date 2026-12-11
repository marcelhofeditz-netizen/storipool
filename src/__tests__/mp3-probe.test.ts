import { describe, expect, it } from 'vitest';
import { ersterFrame } from '@/lib/mp3-probe';

function frame(kopf: number[], xing = false) {
  const b = new Uint8Array(400); b.set(kopf, 0);
  if (xing) b.set([...'Xing'].map((c) => c.charCodeAt(0)), 36);
  return b;
}
describe('Hörprobe: MP3-Frame', () => {
  it('erkennt MPEG-1 Layer III mit 64 kbit/s und Xing-Kopf', () => {
    const f = ersterFrame(frame([0xff, 0xfb, 0x50, 0x00], true));
    expect(f).toMatchObject({ start: 0, kbps: 64, laenge: 208, xing: true });
  });
  it('erkennt MPEG-2 mit 32 kbit/s ohne Xing und überspringt ID3', () => {
    const id3 = [0x49, 0x44, 0x33, 3, 0, 0, 0, 0, 0, 5, 0, 0, 0, 0, 0];
    const b = new Uint8Array(400); b.set(id3, 0); b.set([0xff, 0xf3, 0x44, 0x00], 15);
    expect(ersterFrame(b)).toMatchObject({ start: 15, kbps: 32, laenge: 96, xing: false });
  });
});
