import { getVercelOidcToken } from '@vercel/oidc';
import type { Segment } from './abgleich';

export const TRANSKRIPT_MODELL = process.env.LESERUNDE_STT_MODEL || 'openai/whisper-1';

/** Ausschnitt eines CBR-MP3 per Range-Abruf holen und am nächsten Frame beginnen lassen. */
export async function mp3Ausschnitt(url: string, kbps: number, abSek: number, dauerSek: number): Promise<Uint8Array> {
  const bps = (kbps * 1000) / 8;
  const von = Math.max(0, Math.floor(abSek * bps));
  const bis = Math.floor((abSek + dauerSek) * bps);
  const r = await fetch(url, { headers: { Range: `bytes=${von}-${bis}` } });
  if (!r.ok && r.status !== 206) throw new Error(`Audio ${r.status}`);
  const buf = new Uint8Array(await r.arrayBuffer());
  for (let i = 0; i < Math.min(buf.length - 2, 8000); i++) {
    if (buf[i] === 0xff && (buf[i + 1] & 0xe0) === 0xe0 && (buf[i + 2] & 0xf0) !== 0xf0) return buf.subarray(i);
  }
  return buf;
}

export async function transkribiere(mp3: Uint8Array): Promise<{ text: string; segmente: Segment[] }> {
  const key = process.env.AI_GATEWAY_API_KEY || (await getVercelOidcToken().catch(() => ''));
  const headers: Record<string, string> = {
    'ai-gateway-protocol-version': '0.0.1',
    'ai-transcription-model-specification-version': '4',
    'ai-model-id': TRANSKRIPT_MODELL,
    'Content-Type': 'application/json',
  };
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch('https://ai-gateway.vercel.sh/v4/ai/transcription-model', {
    method: 'POST',
    headers,
    body: JSON.stringify({ audio: Buffer.from(mp3).toString('base64'), mediaType: 'audio/mpeg', providerOptions: { openai: { language: 'de', timestampGranularities: ['segment'] } } }),
  });
  if (!res.ok) throw new Error(`STT ${res.status}: ${(await res.text()).slice(0, 300)}`);
  const j = (await res.json()) as { text?: string; segments?: { text: string; startSecond?: number; endSecond?: number; start?: number; end?: number }[] };
  const segmente = (j.segments ?? []).map((s) => ({ text: s.text, start: Number(s.startSecond ?? s.start ?? 0), end: Number(s.endSecond ?? s.end ?? 0) }));
  return { text: j.text ?? '', segmente };
}
