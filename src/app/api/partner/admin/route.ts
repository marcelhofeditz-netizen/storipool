import { NextResponse } from 'next/server';
import { nutzerAusAnfrage } from '@/lib/web-nutzer';
import { istAdmin } from '@/lib/admin';
import { partnerAnlegen, partnerEinladen, partnerFreischalten, partnerMitRecht } from '@/lib/partnerbereich-dienst';
import { PARTNER_ARTEN, type PartnerArt } from '@/lib/partner-config';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Nur Admin: Partner anlegen (+ Einladung), einladen, freischalten/sperren. */
export async function POST(req: Request) {
  const n = await nutzerAusAnfrage(req, true);
  if (!n || !istAdmin(n.email)) return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner`, 303);
  const f = await req.formData().catch(() => null);
  const aktion = String(f?.get('aktion') ?? '');
  const zurueck = (q: Record<string, string>) => NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner?${new URLSearchParams(q)}`, 303);
  try {
    if (aktion === 'anlegen') {
      const art = (PARTNER_ARTEN as string[]).includes(String(f?.get('art'))) ? (String(f?.get('art')) as PartnerArt) : PARTNER_ARTEN[0];
      const r = await partnerAnlegen({ art, name: String(f?.get('name') ?? ''), firma: String(f?.get('firma') ?? ''), email: String(f?.get('email') ?? ''), telefon: String(f?.get('telefon') ?? '') });
      if (!r.ok) return zurueck({ fehler: r.fehler });
      if (f?.get('einladen') === 'ja') { const p = await partnerMitRecht(n.email, r.id); if (p) await partnerEinladen(p); }
      return zurueck({ id: r.id, ok: r.neu ? 'angelegt' : 'vorhanden' });
    }
    const p = await partnerMitRecht(n.email, String(f?.get('id') ?? ''));
    if (!p) return zurueck({ fehler: 'Partner nicht gefunden' });
    if (aktion === 'einladen') { await partnerEinladen(p); return zurueck({ id: p.id, ok: 'eingeladen' }); }
    if (aktion === 'freischalten' || aktion === 'sperren') {
      await partnerFreischalten(p.id, aktion === 'freischalten', String(f?.get('erlaubnis') ?? '') || undefined);
      return zurueck({ id: p.id, ok: aktion });
    }
    return zurueck({ id: p.id });
  } catch (e) { return zurueck({ fehler: e instanceof Error ? e.message : 'Fehler' }); }
}
