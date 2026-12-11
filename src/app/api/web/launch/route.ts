import { createServiceClient } from '@/lib/supabase';
import { eigenesBuch } from '@/lib/buecher';
import { launchKitErstellen, launchKitLaden, launchKitMarkdown } from '@/lib/launch/kit';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** ?buch=<id> → letztes Launch-Kit (JSON); &format=md → als Markdown-Datei */
export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const p = new URL(req.url).searchParams;
  const buch = p.get('buch') ?? '';
  const db = createServiceClient();
  try {
    const kit = await launchKitLaden(db, u.id, buch);
    if (p.get('format') !== 'md') return json(200, { kit });
    if (!kit) return json(404, { error: 'Noch kein Launch-Kit erstellt.' });
    const b = await eigenesBuch(db, u.id, buch);
    return new Response(launchKitMarkdown(b.titel, kit), { headers: { 'Content-Type': 'text/markdown; charset=utf-8', 'Content-Disposition': `attachment; filename="launch-kit.md"`, 'Cache-Control': 'no-store' } });
  } catch (e) { return json(404, { error: e instanceof Error ? e.message : 'Nicht gefunden' }); }
}

/** Neues Launch-Kit erzeugen (kostenlos) */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const b = (await req.json().catch(() => null)) as { buch_id?: string } | null;
  if (!b?.buch_id) return json(400, { error: 'buch_id fehlt' });
  try { return json(200, { kit: await launchKitErstellen(createServiceClient(), u.id, b.buch_id) }); }
  catch (e) { return json(400, { error: e instanceof Error ? e.message : 'Launch-Kit fehlgeschlagen' }); }
}
