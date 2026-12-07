import { NextResponse } from 'next/server';
import { nutzerAusAnfrage } from '@/lib/web-nutzer';
import { partnerFuerEmail } from '@/lib/partnerbereich-dienst';
import { interesseMelden } from '@/lib/verlage-dienst';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Verlag meldet Interesse an einem freigegebenen Manuskript (nur eigenes, freigeschaltetes Profil). */
export async function POST(req: Request) {
  const n = await nutzerAusAnfrage(req, true);
  if (!n) return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/login?next=/partner`, 303);
  const f = await req.formData().catch(() => null);
  const id = String(f?.get('freigabe_id') ?? '');
  const p = (await partnerFuerEmail(n.email)).find((x) => x.id === String(f?.get('partner_id') ?? '') && x.aktiv);
  const ziel = (q: string) => NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner/manuskript/${encodeURIComponent(id)}?${q}`, 303);
  if (!p) return ziel(`fehler=${encodeURIComponent('Nur für freigeschaltete Verlage und Agenturen.')}`);
  const r = await interesseMelden(p, id, String(f?.get('nachricht') ?? ''));
  return ziel(r.ok ? 'ok=1' : `fehler=${encodeURIComponent(r.fehler)}`);
}
