// Text-to-Speech für Leserunden über den Vercel AI Gateway (Google Gemini TTS).
// Liefert immer MP3 (Mono, 64 kbit/s): Gemini gibt WAV/PCM zurück, das wird hier kodiert.
import { Mp3Encoder } from '@breezystack/lamejs';
import { getVercelOidcToken } from '@vercel/oidc';

export const TTS_MODELL = process.env.LESERUNDE_TTS_MODEL || 'google/gemini-3.8-flash-tts';
export const TTS_STIMME = process.env.LESERUNDE_TTS_VOICE || 'Charon';
const ANWEISUNG =
  'Lies diesen Abschnitt eines deutschen Romans als ruhiger, warmer Hörbuchsprecher. Gemessenes Tempo, natürliche Pausen an Satzenden, ' +
  'keine Übertreibung. Wörtliche Rede leicht abgesetzt, aber ohne Stimmen zu verstellen. Spanische Namen und Wörter spanisch aussprechen.';

/** Kapiteltext in Häppchen für die Sprachausgabe teilen (an Absatz- bzw. Satzgrenzen). */
export function teileText(text: string, max = 1800): string[] {
  const absaetze = text.split(/\n\s*\n/).map((a) => a.replace(/\s+/g, ' ').trim()).filter(Boolean);
  const teile: string[] = [];
  let akt = '';
  const push = () => { if (akt.trim()) teile.push(akt.trim()); akt = ''; };
  for (const a of absaetze) {
    if (a.length > max) {
      push();
      const saetze = a.match(/[^.!?…]+[.!?…]+[“”"]?\s*|[^.!?…]+$/g) ?? [a];
      for (const s of saetze) {
        if ((akt + s).length > max) push();
        akt += s;
      }
      push();
      continue;
    }
    if ((akt + '\n\n' + a).length > max) push();
    akt = akt ? akt + '\n\n' + a : a;
  }
  push();
  return teile;
}

function istMp3(b: Uint8Array): boolean {
  return (b[0] === 0x49 && b[1] === 0x44 && b[2] === 0x33) || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0);
}

/** WAV (RIFF, 16 bit PCM) oder rohes PCM (24 kHz, mono, 16 bit) nach MP3 kodieren */
export function zuMp3(b: Uint8Array, fallbackRate = 24000): Uint8Array {
  if (istMp3(b)) return b;
  let rate = fallbackRate;
  let kanaele = 1;
  let start = 0;
  let laenge = b.length;
  const dv = new DataView(b.buffer, b.byteOffset, b.byteLength);
  if (b.length > 44 && String.fromCharCode(b[0], b[1], b[2], b[3]) === 'RIFF') {
    let off = 12;
    while (off + 8 <= b.length) {
      const id = String.fromCharCode(b[off], b[off + 1], b[off + 2], b[off + 3]);
      const size = dv.getUint32(off + 4, true);
      if (id === 'fmt ') {
        kanaele = dv.getUint16(off + 10, true);
        rate = dv.getUint32(off + 12, true);
      } else if (id === 'data') {
        start = off + 8;
        laenge = Math.min(size, b.length - start);
        break;
      }
      off += 8 + size + (size % 2);
    }
  }
  const samples = new Int16Array(b.buffer.slice(b.byteOffset + start, b.byteOffset + start + (laenge - (laenge % 2))));
  let mono = samples;
  if (kanaele === 2) {
    mono = new Int16Array(Math.floor(samples.length / 2));
    for (let i = 0; i < mono.length; i++) mono[i] = (samples[2 * i] + samples[2 * i + 1]) >> 1;
  }
  const enc = new Mp3Encoder(1, rate, 64);
  const out: Uint8Array[] = [];
  const BLOCK = 1152 * 20;
  for (let i = 0; i < mono.length; i += BLOCK) {
    const buf = enc.encodeBuffer(mono.subarray(i, i + BLOCK));
    if (buf.length) out.push(buf);
  }
  const rest = enc.flush();
  if (rest.length) out.push(rest);
  return verbinde(out);
}

export function verbinde(teile: Uint8Array[]): Uint8Array {
  const n = teile.reduce((s, t) => s + t.length, 0);
  const r = new Uint8Array(n);
  let o = 0;
  for (const t of teile) { r.set(t, o); o += t.length; }
  return r;
}

/** Ein Häppchen sprechen lassen → MP3-Bytes */
export async function sprich(text: string, anweisung = ANWEISUNG, stimme = TTS_STIMME): Promise<Uint8Array> {
  const key = process.env.AI_GATEWAY_API_KEY || (await getVercelOidcToken().catch(() => ''));
  const headers: Record<string, string> = {
    'ai-gateway-protocol-version': '0.0.1',
    'ai-speech-model-specification-version': '4',
    'ai-model-id': TTS_MODELL,
    'Content-Type': 'application/json',
  };
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch('https://ai-gateway.vercel.sh/v4/ai/speech-model', {
    method: 'POST',
    headers,
    body: JSON.stringify({ text, voice: stimme, instructions: anweisung, language: 'de', outputFormat: 'wav' }),
  });
  if (!res.ok) throw new Error(`TTS ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = (await res.json()) as { audio?: string };
  if (!j.audio) throw new Error('TTS: keine Audiodaten');
  return zuMp3(new Uint8Array(Buffer.from(j.audio, 'base64')));
}
