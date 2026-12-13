import { createServiceClient } from '@/lib/supabase';
import { gutscheinAbschliessen, gutscheinPdfFuerSession } from '@/lib/gutschein';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** PDF-Gutschein zum Ausdrucken – nur für bezahlte Gutscheine; die Stripe-Session-ID ist der Schlüssel. */
export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('session') ?? '';
  if (!/^cs_[A-Za-z0-9_]+$/.test(id)) return new Response('Nicht gefunden', { status: 404 });
  const db = createServiceClient();
  let pdf = await gutscheinPdfFuerSession(db, id);
  if (!pdf) { await gutscheinAbschliessen(db, id).catch(() => undefined); pdf = await gutscheinPdfFuerSession(db, id); }
  if (!pdf) return new Response('Der Gutschein ist noch nicht bezahlt oder wird gerade erstellt. Bitte gleich noch einmal versuchen.', { status: 404, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
  return new Response(Buffer.from(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="Gutschein-Selfpublishbot.pdf"', 'Cache-Control': 'private, no-store' } });
}
