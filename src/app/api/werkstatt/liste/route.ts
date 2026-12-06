import { createServiceClient } from '@/lib/supabase';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';
import { kapitelAbschnitte, naechsterAbschnitt } from '@/lib/werkstatt/daten';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** ?buch=&kapitel=N → Abschnitte des Kapitels · ?buch=&nach=ID → nächster Abschnitt */
export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const q = new URL(req.url).searchParams;
  const db = createServiceClient();
  try {
    const buch = q.get('buch') ?? '';
    if (q.get('nach')) return json(200, { id: await naechsterAbschnitt(db, u.id, buch, q.get('nach')!) });
    return json(200, { abschnitte: await kapitelAbschnitte(db, u.id, buch, Number(q.get('kapitel') ?? 0)) });
  } catch (e) {
    return json(404, { error: e instanceof Error ? e.message : 'Nicht gefunden' });
  }
}
