// MP3-Hilfen für Hörproben: ersten Frame finden (Bitrate, Länge, Xing/Info-Kopf).
const BITRATEN: Record<string, number[]> = {
  '1': [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320],
  '2': [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160],
};
const RATEN: Record<string, number[]> = { '1': [44100, 48000, 32000], '2': [22050, 24000, 16000], '2.5': [11025, 12000, 8000] };

/** Kopf des ersten MP3-Frames: Bitrate (kbit/s), Länge in Bytes und ob es ein Xing/Info-Frame ist (der die Gesamtdauer des ganzen Hörbuchs angibt). */
export function ersterFrame(b: Uint8Array): { start: number; kbps: number; laenge: number; xing: boolean } | null {
  let i = 0;
  if (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) i = 10 + ((b[6] & 0x7f) << 21 | (b[7] & 0x7f) << 14 | (b[8] & 0x7f) << 7 | (b[9] & 0x7f));
  for (; i < Math.min(b.length - 4, i + 65536); i++) {
    if (b[i] !== 0xff || (b[i + 1] & 0xe0) !== 0xe0) continue;
    const ver = (b[i + 1] >> 3) & 3; const layer = (b[i + 1] >> 1) & 3;
    if (ver === 1 || layer !== 1) continue; // nur Layer III
    const v = ver === 3 ? '1' : ver === 2 ? '2' : '2.5';
    const kbps = BITRATEN[v === '1' ? '1' : '2'][(b[i + 2] >> 4) & 15]; const sr = RATEN[v][(b[i + 2] >> 2) & 3];
    if (!kbps || !sr) continue;
    const pad = (b[i + 2] >> 1) & 1;
    const laenge = Math.floor(((v === '1' ? 144 : 72) * kbps * 1000) / sr) + pad;
    const kopf = new TextDecoder('latin1').decode(b.subarray(i, Math.min(b.length, i + 64)));
    return { start: i, kbps, laenge, xing: /Xing|Info/.test(kopf) };
  }
  return null;
}
