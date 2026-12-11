import { createServiceClient } from '@/lib/supabase';
import { hoerbuchDownload } from '@/lib/hoerbuch-shop';
import { json } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ?session_id=cs_… → Download-Links (1 Stunde gültig) für gekaufte Hörbücher */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('session_id') ?? '';
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return json(400, { error: 'unbekannt' });
  try {
    const r = await hoerbuchDownload(createServiceClient(), id);
    if ('fehler' in r) return json(r.fehler === 'nicht_bezahlt' ? 402 : 404, { error: r.fehler });
    return json(200, r);
  } catch { return json(500, { error: 'fehler' }); }
}
