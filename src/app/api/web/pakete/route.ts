import { createServiceClient } from '@/lib/supabase';
import { angebot, bestellen } from '@/lib/pakete/bestellung';
import { paketeAktiv } from '@/lib/pakete/preis';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ?buch=<id>: Angebot und Bestellungen für ein eigenes Buch. Ohne Parameter: nur, ob Buchen freigeschaltet ist (für die Preisseite). */
export async function GET(req: Request) {
  const buch = new URL(req.url).searchParams.get('buch');
  if (!buch) return json(200, { aktiv: paketeAktiv() });
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  try { return json(200, await angebot(createServiceClient(), u.id, buch)); }
  catch (e) { return json(404, { error: e instanceof Error ? e.message : 'Nicht gefunden' }); }
}

/** Checkout-Link – bezahlt wird im Browser */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const b = (await req.json().catch(() => null)) as { buch_id?: string; produkt?: string; sprache?: string; stimme?: string } | null;
  if (!b?.buch_id || !b.produkt) return json(400, { error: 'buch_id und produkt fehlen' });
  try { return json(200, await bestellen(createServiceClient(), u.id, b.buch_id, b.produkt, u.email, b.sprache, b.stimme)); }
  catch (e) { return json(400, { error: e instanceof Error ? e.message : 'Bestellung fehlgeschlagen' }); }
}
