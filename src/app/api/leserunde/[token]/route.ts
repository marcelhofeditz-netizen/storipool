import { createHash } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase';
import { clientIp } from '@/lib/http';
import { kapitelVoll, rundeLaden } from '@/lib/leserunde/daten';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Ctx = { params: Promise<{ token: string }> };

/** Kapitel laden: GET ?kapitel=3 → Absätze + signierter Hörbuch-Link */
export async function GET(req: Request, { params }: Ctx) {
  const { token } = await params;
  const db = createServiceClient();
  const runde = await rundeLaden(token, db);
  if (!runde) return Response.json({ error: 'Leserunde nicht gefunden.' }, { status: 404 });
  const nr = Number(new URL(req.url).searchParams.get('kapitel'));
  if (!Number.isInteger(nr) || nr < 0) return Response.json({ error: 'Kapitel fehlt.' }, { status: 400 });
  const k = await kapitelVoll(runde.id, nr, db);
  if (!k) return Response.json({ error: 'Kapitel nicht gefunden.' }, { status: 404 });
  return Response.json(k, { headers: { 'Cache-Control': 'private, no-store' } });
}

const ARTEN = new Set(['stelle', 'hoeren', 'kapitel', 'allgemein']);
const kurz = (v: unknown, max: number) => (typeof v === 'string' ? v.trim().slice(0, max) : null);

/** Feedback speichern */
export async function POST(req: Request, { params }: Ctx) {
  const { token } = await params;
  const db = createServiceClient();
  const runde = await rundeLaden(token, db);
  if (!runde) return Response.json({ error: 'Leserunde nicht gefunden.' }, { status: 404 });
  let body: Record<string, unknown>;
  try { body = await req.json(); } catch { return Response.json({ error: 'Ungültige Anfrage.' }, { status: 400 }); }

  const name = kurz(body.name, 60);
  const art = typeof body.art === 'string' && ARTEN.has(body.art) ? body.art : null;
  if (!name || !art) return Response.json({ error: 'Name und Art fehlen.' }, { status: 400 });
  const text = kurz(body.text, 4000);
  const zitat = kurz(body.zitat, 1000);
  const kapitel = Number.isInteger(body.kapitel) ? (body.kapitel as number) : null;
  const sekunde = typeof body.sekunde === 'number' && Number.isFinite(body.sekunde) ? Math.max(0, Math.round(body.sekunde)) : null;
  let antworten: Record<string, string> | null = null;
  if (body.antworten && typeof body.antworten === 'object') {
    antworten = {};
    for (const [k, v] of Object.entries(body.antworten as Record<string, unknown>).slice(0, 10)) {
      const t = kurz(v, 2000);
      if (t) antworten[k.slice(0, 40)] = t;
    }
    if (!Object.keys(antworten).length) antworten = null;
  }
  if (!text && !antworten) return Response.json({ error: 'Bitte etwas schreiben.' }, { status: 400 });

  const ip_hash = createHash('sha256').update(`${clientIp(req)}|${runde.id}`).digest('hex').slice(0, 32);
  const seit = new Date(Date.now() - 3600_000).toISOString();
  const { count } = await db.from('spb_lr_feedback').select('id', { count: 'exact', head: true }).eq('ip_hash', ip_hash).gte('created_at', seit);
  if ((count ?? 0) > 120) return Response.json({ error: 'Zu viele Anmerkungen in kurzer Zeit. Bitte später weiter.' }, { status: 429 });

  const { error } = await db.from('spb_lr_feedback').insert({
    runde_id: runde.id, kapitel_nr: kapitel, name, art, zitat, sekunde, text, antworten, ip_hash,
  });
  if (error) return Response.json({ error: 'Konnte nicht gespeichert werden.' }, { status: 500 });
  return Response.json({ ok: true });
}
