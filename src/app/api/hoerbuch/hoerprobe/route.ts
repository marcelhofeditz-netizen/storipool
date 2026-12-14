import { createServiceClient } from '@/lib/supabase';
import { hoerprobeLaden } from '@/lib/pakete/hoerbuch-erzeugen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Hörprobe eines Autoren-Hörbuchs zum Teilen (ca. 3 Minuten vom Anfang) – Link aus der Fertig-Mail. */
export async function GET(req: Request) {
  const audio = await hoerprobeLaden(createServiceClient(), new URL(req.url).searchParams.get('p') ?? '');
  if (!audio) return new Response('nicht gefunden', { status: 404 });
  return new Response(audio.slice(), {
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(audio.length), 'Cache-Control': 'public, max-age=3600, s-maxage=86400', 'X-Robots-Tag': 'noindex' },
  });
}
