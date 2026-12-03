import { createServiceClient } from '@/lib/supabase';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Buch im öffentlichen Regal melden. Wird binnen 24 Stunden geprüft. */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const b = (await req.json().catch(() => null)) as { book_id?: unknown; grund?: unknown } | null;
  const bookId = typeof b?.book_id === 'string' ? b.book_id : '';
  if (!UUID.test(bookId)) return json(400, { error: 'Unbekanntes Buch.' });
  const grund = typeof b?.grund === 'string' ? b.grund.slice(0, 500) : null;
  const { error } = await createServiceClient().from('spb_meldungen').insert({ book_id: bookId, user_id: u.id, grund });
  if (error) return json(500, { error: 'Meldung konnte nicht gespeichert werden.' });
  console.warn('[melden] neue Meldung', { bookId });
  return json(200, { gemeldet: true });
}
