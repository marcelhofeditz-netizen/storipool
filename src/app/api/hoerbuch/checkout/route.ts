import { SHOP, hoerbuchCheckout } from '@/lib/hoerbuch-shop';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Formular auf der Startseite (#hoerbuecher) → Stripe Checkout. Fehler zurück als ?fehler= (Texte in seiten/index.js). */
export async function POST(req: Request) {
  const f = await req.formData().catch(() => null);
  const zurueck = (fehler: string) => Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/?fehler=${fehler}#hoerbuecher`, 303);
  if (!f || f.get('website')) return zurueck('allgemein');
  if (f.get('zustimmung') !== 'ja') return zurueck('zustimmung');
  const produkt = String(f.get('produkt') ?? '');
  if (!(produkt in SHOP)) return zurueck('produkt');
  try { return Response.redirect(await hoerbuchCheckout(produkt), 303); }
  catch { return zurueck('allgemein'); }
}
