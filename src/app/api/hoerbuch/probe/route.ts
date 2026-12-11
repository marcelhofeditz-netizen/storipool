import { createServiceClient } from '@/lib/supabase';
import { HOERBUECHER } from '@/lib/hoerbuch-shop';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Hörprobe ohne Kauf: die ersten ~3,4 MB (ca. 3–4 Minuten) vom Anfang des Hörbuchs. MP3 lässt sich am Byte abschneiden. CDN-Cache 1 Tag. */
const PROBE_BYTES = 3_400_000;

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
  const r = await fetch(s.signedUrl, { headers: { Range: `bytes=0-${PROBE_BYTES - 1}` } });
  if (!r.ok) return new Response('fehler', { status: 502 });
  const buf = await r.arrayBuffer();
  return new Response(buf.slice(0, PROBE_BYTES), {
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(Math.min(buf.byteLength, PROBE_BYTES)), 'Cache-Control': 'public, max-age=3600, s-maxage=86400', 'Accept-Ranges': 'none' },
  });
}
