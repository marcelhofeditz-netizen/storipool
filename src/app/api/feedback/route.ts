import { clientIp, rateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Daumen hoch/runter unter einer Chat-Antwort (Marcel 13.12.2026). Es wird nur die Bewertung protokolliert
 * (gut/schlecht, Web oder App) – nie Chatinhalte, nie Nutzer. Auswertung über die Vercel-Logs („[feedback]“).
 */
export async function POST(req: Request) {
  if (!rateLimit(`feedback:${clientIp(req)}`, 30, 60_000)) return new Response(null, { status: 429 });
  let b: { bewertung?: unknown; quelle?: unknown } = {};
  try { b = await req.json(); } catch { return new Response(null, { status: 400 }); }
  const bewertung = b.bewertung === 'gut' || b.bewertung === 'schlecht' ? b.bewertung : null;
  if (!bewertung) return new Response(null, { status: 400 });
  const quelle = b.quelle === 'app' ? 'app' : 'web';
  console.info('[feedback]', { bot: 'selfpublishbot', bewertung, quelle });
  return new Response(null, { status: 204 });
}
