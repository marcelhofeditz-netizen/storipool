import { createServiceClient } from '@/lib/supabase';
import { BUCKET } from '@/lib/leserunde/daten';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUECHER = ['die-rueckkehr', 'das-ganze', 'die-linie', 'sonstiges'];

async function pruefen(key: string | null) {
  const db = createServiceClient();
  const { data: soll } = await db.rpc('spb_geheimnis', { p_name: 'leserunde_upload_key' });
  return soll && key === soll ? db : null;
}

function sauber(name: string) {
  return name.normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(0, 120) || 'datei';
}

/** Liste der schon hochgeladenen Dateien je Buch. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const db = await pruefen(u.searchParams.get('key'));
  if (!db) return Response.json({ fehler: 'nicht erlaubt' }, { status: 401 });
  const liste: Record<string, { name: string; groesse: number }[]> = {};
  for (const b of BUECHER) {
    const { data } = await db.storage.from(BUCKET).list(`eingang/${b}`, { limit: 500, sortBy: { column: 'name', order: 'asc' } });
    liste[b] = (data ?? []).filter((f) => f.id).map((f) => ({ name: f.name, groesse: Number(f.metadata?.size ?? 0) }));
  }
  return Response.json({ liste });
}

/** Gibt eine signierte Upload-Adresse zurück; die Datei geht direkt vom Handy in den Speicher. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const db = await pruefen(body.key ?? null);
  if (!db) return Response.json({ fehler: 'nicht erlaubt' }, { status: 401 });
  const buch = BUECHER.includes(body.buch) ? body.buch : 'sonstiges';
  const pfad = `eingang/${buch}/${sauber(String(body.name ?? 'datei'))}`;
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(pfad, { upsert: true });
  if (error || !data) return Response.json({ fehler: error?.message ?? 'Fehler' }, { status: 500 });
  return Response.json({ url: data.signedUrl, pfad });
}
