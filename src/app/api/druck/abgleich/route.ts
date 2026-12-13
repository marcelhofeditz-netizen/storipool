import { createServiceClient } from '@/lib/supabase';
import { abschliessen } from '@/lib/druck/auftrag';
import { stripeAktiv } from '@/lib/druck/zahlung';
import { abgleich as paketAbgleich } from '@/lib/pakete/bestellung';
import { hoerbuchAbgleich } from '@/lib/hoerbuch-shop';
import { gutscheinAbgleich } from '@/lib/gutschein';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** Stündlich (Vercel Cron): bezahlte Bestellungen, deren Rücksprung nie ankam, doch noch in den Druck geben bzw. als bezahlt markieren (Pakete, Lektorat). */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get('authorization') !== `Bearer ${secret}`) return new Response('nicht erlaubt', { status: 401 });
  if (!stripeAktiv()) return Response.json({ geprueft: 0 });
  const db = createServiceClient();
  const seit = new Date(Date.now() - 14 * 86400_000).toISOString();
  const { data } = await db.from('spb_druckauftraege').select('stripe_session').in('status', ['vorschau', 'bezahlt', 'fehler']).not('stripe_session', 'is', null).gte('updated_at', seit).limit(50);
  const ergebnisse: string[] = [];
  for (const r of (data ?? []) as { stripe_session: string }[]) {
    try { ergebnisse.push((await abschliessen(db, r.stripe_session)).status); } catch { ergebnisse.push('fehler'); }
  }
  const pakete = await paketAbgleich(db).catch(() => ['fehler']);
  const hoerbuch_mails = await hoerbuchAbgleich(db).catch(() => -1);
  const gutscheine = await gutscheinAbgleich(db).catch(() => ['fehler']);
  return Response.json({ geprueft: ergebnisse.length, ergebnisse, pakete, hoerbuch_mails, gutscheine });
}
