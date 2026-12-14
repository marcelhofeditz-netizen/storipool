// Weg-Leiste: Konfiguration + Stand vom Server (Web: Cookie, App: Bearer). Nur Zählungen, nie Buchinhalte.
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';
import { createServiceClient } from '@/lib/supabase';
import { BUCH_WEG, buchArten } from '@/lib/buch-weg';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(200, { weg: BUCH_WEG, arten: [] });
  const db = createServiceClient();
  const { data: b } = await db.from('spb_buecher').select('id, status').eq('user_id', u.id).limit(50);
  const buecher = (b ?? []) as { id: string; status: string | null }[];
  const ids = buecher.map((x) => x.id);
  const [kap, paket] = await Promise.all([
    ids.length ? db.from('spb_kapitel').select('buch_id', { count: 'exact', head: true }).in('buch_id', ids).then((r) => (r.count ?? 0) > 0, () => false) : Promise.resolve(false),
    db.from('spb_bestellungen').select('id', { count: 'exact', head: true }).eq('user_id', u.id).in('produkt', ['ebook', 'hoerbuch', 'komplett']).in('status', ['bezahlt', 'in_arbeit', 'erledigt']).then((r) => (r.count ?? 0) > 0, () => false),
  ]);
  const eingereicht = buecher.some((x) => x.status && x.status !== 'entwurf');
  return json(200, { weg: BUCH_WEG, arten: buchArten({ buch: buecher.length > 0, kapitel: kap, eingereicht, paket }) });
}
