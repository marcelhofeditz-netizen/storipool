import { createServiceClient } from '@/lib/supabase';
import { gutscheinKaufen } from '@/lib/gutschein';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Formular auf /geschenk → Stripe Checkout (ohne Konto). Fehler zurück als ?fehler=. */
export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  const zurueck = (fehler: string) => Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/geschenk?fehler=${fehler}#kaufen`, 303);
  if (!f || f.get('website')) return zurueck('allgemein');
  const s = (k: string) => (f.get(k) ? String(f.get(k)) : undefined);
  try {
    const r = await gutscheinKaufen(createServiceClient(), { paket: s('paket') ?? '', fuer: s('fuer'), von: s('von'), nachricht: s('nachricht'), email: s('email') });
    return Response.redirect(r.bezahlen, 303);
  } catch { return zurueck('allgemein'); }
}
