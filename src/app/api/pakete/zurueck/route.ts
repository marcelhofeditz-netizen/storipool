import { createServiceClient } from '@/lib/supabase';
import { abschliessen } from '@/lib/pakete/bestellung';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Rücksprung von Stripe: Zahlung prüfen, Bestellung als bezahlt markieren */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('session') ?? '';
  let status = 'fehler';
  if (/^cs_[A-Za-z0-9_]+$/.test(id)) {
    try { status = (await abschliessen(createServiceClient(), id)).status; } catch { status = 'fehler'; }
  }
  return Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/app?bestellung=${encodeURIComponent(status)}#buecher`, 303);
}
