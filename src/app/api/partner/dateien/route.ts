import { NextResponse } from 'next/server';
import { nutzerAusAnfrage, json } from '@/lib/web-nutzer';
import { istAdmin } from '@/lib/admin';
import { dateiLoeschen, partnerMitRecht, uploadAbschliessen, uploadVorbereiten } from '@/lib/partnerbereich-dienst';
import { DATEI_ART_LISTE, type DateiArt } from '@/lib/partnerbereich';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/**
 * Unterlagen im Partnerbereich. JSON: aktion vorbereiten (signierter Upload-Link) → Browser lädt direkt in den Speicher →
 * aktion abschliessen (Eintrag + Info ans Team). Formular: aktion loeschen.
 */
export async function POST(req: Request) {
  const n = await nutzerAusAnfrage(req, true);
  const istJson = (req.headers.get('content-type') ?? '').includes('application/json');
  if (!n) return istJson ? json(401, { error: 'Bitte anmelden.' }) : NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/login?next=/partner`, 303);
  if (istJson) {
    const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const p = await partnerMitRecht(n.email, typeof b.id === 'string' ? b.id : null);
    if (!p) return json(403, { error: 'Kein Partnerprofil zu dieser Anmeldung.' });
    if (b.aktion === 'vorbereiten') {
      const r = await uploadVorbereiten(p.id, String(b.name ?? ''), Number(b.groesse));
      return r.ok ? json(200, { pfad: r.pfad, token: r.token, url: r.url }) : json(400, { error: r.fehler });
    }
    if (b.aktion === 'abschliessen') {
      const art = (DATEI_ART_LISTE as string[]).includes(String(b.art)) ? (b.art as DateiArt) : 'sonstiges';
      const r = await uploadAbschliessen(p, String(b.pfad ?? ''), art, istAdmin(n.email) && p.email.toLowerCase() !== String(n.email).toLowerCase());
      return r.ok ? json(200, { ok: true, name: r.name }) : json(400, { error: r.fehler });
    }
    return json(400, { error: 'Unbekannte Aktion.' });
  }
  const f = await req.formData().catch(() => null);
  const p = await partnerMitRecht(n.email, String(f?.get('id') ?? '') || null);
  if (!p || f?.get('aktion') !== 'loeschen') return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner`, 303);
  const ok = await dateiLoeschen(p.id, String(f.get('datei_id') ?? ''));
  return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner?id=${p.id}&${ok ? 'ok=geloescht' : 'fehler=Nicht+gefunden'}`, 303);
}
