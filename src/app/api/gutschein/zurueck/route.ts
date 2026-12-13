import { createServiceClient } from '@/lib/supabase';
import { gutscheinAbschliessen } from '@/lib/gutschein';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Rücksprung von Stripe: Code anlegen, Mail senden, zur Danke-Ansicht mit PDF-Download. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('session') ?? '';
  let status = 'fehler';
  if (/^cs_[A-Za-z0-9_]+$/.test(id)) {
    try { status = (await gutscheinAbschliessen(createServiceClient(), id)).status; } catch { status = 'fehler'; }
  }
  return Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/geschenk?status=${encodeURIComponent(status)}&session=${encodeURIComponent(id)}#danke`, 303);
}
