import { NextResponse } from 'next/server';
import { nutzerAusAnfrage } from '@/lib/web-nutzer';
import { partnerSelbstAnmelden } from '@/lib/partnerbereich-dienst';
import { PARTNER_ARTEN, type PartnerArt } from '@/lib/partner-config';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** „Partner werden“: angemeldete Person legt ihr eigenes (inaktives) Partnerprofil an. E-Mail immer aus der Sitzung. */
export async function POST(req: Request) {
  const n = await nutzerAusAnfrage(req, true);
  if (!n?.email) return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/login?next=/partner`, 303);
  const f = await req.formData().catch(() => null);
  const roh = String(f?.get('art') ?? '');
  const art = (PARTNER_ARTEN as string[]).includes(roh) ? (roh as PartnerArt) : PARTNER_ARTEN[0];
  if (f?.get('bestaetigt') !== 'ja') return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner?fehler=${encodeURIComponent('Bitte die Angaben bestätigen.')}`, 303);
  const r = await partnerSelbstAnmelden(n.email, {
    art, name: String(f?.get('name') ?? ''), firma: String(f?.get('firma') ?? ''), telefon: String(f?.get('telefon') ?? ''), erlaubnis: String(f?.get('erlaubnis') ?? ''),
  });
  const q = r.ok ? `id=${r.id}&ok=willkommen` : `fehler=${encodeURIComponent(r.fehler)}`;
  return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner?${q}`, 303);
}
