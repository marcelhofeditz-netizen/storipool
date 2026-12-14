import { createServiceClient } from '@/lib/supabase';
import { arbeiten } from '@/lib/pakete/hoerbuch-erzeugen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Hörbuch-Worker (pg_cron jede Minute, Header x-job-key = Vault spb_hoerbuch_key): spricht Teile bezahlter Hörbücher. */
async function lauf(req: Request) {
  const db = createServiceClient();
  const { data: soll } = await db.rpc('spb_geheimnis', { p_name: 'spb_hoerbuch_key' });
  const key = req.headers.get('x-job-key');
  if (!soll || key !== soll) return new Response('nicht erlaubt', { status: 401 });
  return Response.json(await arbeiten(db));
}
export const POST = lauf;
export const GET = lauf;
