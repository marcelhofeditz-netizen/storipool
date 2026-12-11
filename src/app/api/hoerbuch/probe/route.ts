import { createServiceClient } from '@/lib/supabase';
import { HOERBUECHER } from '@/lib/hoerbuch-shop';
import { ersterFrame } from '@/lib/mp3-probe';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Hörprobe ohne Kauf: die ersten ca. 5 Minuten vom Anfang des Hörbuchs. MP3 lässt sich am Frame abschneiden. CDN-Cache 1 Tag. */
const PROBE_SEKUNDEN = 300;
const MAX_BYTES = 4_000_000;

export async function GET(req: Request) {
  const slug = new URL(req.url).searchParams.get('buch') ?? '';
  const b = HOERBUECHER[slug];
  if (!b) return new Response('unbekannt', { status: 404 });
  const db = createServiceClient();
  const q = b.quelle;
  const { data } = await db.storage.from(q.bucket).list(q.prefix, { limit: 200, sortBy: { column: 'name', order: 'asc' } });
  const erste = (data ?? []).map((f) => f.name).filter((n) => q.muster.test(n)).sort()[0];
  if (!erste) return new Response('nicht gefunden', { status: 404 });
  const { data: s } = await db.storage.from(q.bucket).createSignedUrl(`${q.prefix}/${erste}`, 60);
  if (!s?.signedUrl) return new Response('nicht gefunden', { status: 404 });
  const r = await fetch(s.signedUrl, { headers: { Range: `bytes=0-${MAX_BYTES - 1}` } });
  if (!r.ok) return new Response('fehler', { status: 502 });
  const roh = new Uint8Array(await r.arrayBuffer());
  const f = ersterFrame(roh);
  let audio = roh;
  if (f) {
    // Xing/Info-Frame weglassen, sonst zeigt der Player die Länge des ganzen Hörbuchs; dann ca. 5 Minuten nach Bitrate
    const ab = f.xing ? f.start + f.laenge : f.start;
    audio = roh.subarray(ab, Math.min(roh.length, ab + Math.round((f.kbps * 1000 / 8) * PROBE_SEKUNDEN)));
  }
  return new Response(audio.slice(), {
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(audio.length), 'Cache-Control': 'public, max-age=3600, s-maxage=86400', 'Accept-Ranges': 'none' },
  });
}
