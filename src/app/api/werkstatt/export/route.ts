import { createServiceClient } from '@/lib/supabase';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';
import { entstehungDocx, manuskriptDocx } from '@/lib/werkstatt/export';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** ?buch=…&art=manuskript|entstehung → DOCX */
export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const q = new URL(req.url).searchParams;
  const buch = q.get('buch') ?? '';
  try {
    const db = createServiceClient();
    const r = q.get('art') === 'entstehung' ? await entstehungDocx(db, u.id, buch) : await manuskriptDocx(db, u.id, buch);
    return new Response(r.datei as BodyInit, { headers: {
      'Content-Type': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(r.name)}`, 'Cache-Control': 'no-store',
    } });
  } catch (e) {
    return json(400, { error: e instanceof Error ? e.message : 'Export fehlgeschlagen' });
  }
}
