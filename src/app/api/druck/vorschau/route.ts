import { createServiceClient } from '@/lib/supabase';
import { vorschau } from '@/lib/druck/auftrag';
import { rateLimit } from '@/lib/http';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Geschenkbuch-Vorschau (PDFs) – Web-App (Cookie) und App (Token) */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  if (!rateLimit(`druck:${u.id}`, 6, 3600_000)) return json(429, { error: 'Zu viele Vorschauen – bitte später noch einmal.' });
  const b = (await req.json().catch(() => null)) as { buch_id?: string; untertitel?: string; widmung?: string; klappentext?: string } | null;
  if (!b?.buch_id) return json(400, { error: 'buch_id fehlt' });
  try { return json(200, await vorschau(createServiceClient(), u.id, b.buch_id, { untertitel: b.untertitel?.slice(0, 120), widmung: b.widmung?.slice(0, 300), klappentext: b.klappentext?.slice(0, 1500) })); }
  catch (e) { return json(400, { error: e instanceof Error ? e.message : 'Vorschau fehlgeschlagen' }); }
}
