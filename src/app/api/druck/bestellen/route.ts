import { createServiceClient } from '@/lib/supabase';
import { bestellen } from '@/lib/druck/auftrag';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Checkout-Link für eine geprüfte Vorschau – bezahlt wird im Browser (nie in der App) */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const b = (await req.json().catch(() => null)) as { auftrag_id?: string; menge?: number } | null;
  if (!b?.auftrag_id || !b.menge) return json(400, { error: 'auftrag_id und menge fehlen' });
  try { return json(200, await bestellen(createServiceClient(), u.id, b.auftrag_id, Number(b.menge), u.email)); }
  catch (e) { return json(400, { error: e instanceof Error ? e.message : 'Bestellung fehlgeschlagen' }); }
}
