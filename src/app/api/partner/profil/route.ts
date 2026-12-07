import { NextResponse } from 'next/server';
import { nutzerAusAnfrage } from '@/lib/web-nutzer';
import { partnerMitRecht, profilSpeichern } from '@/lib/partnerbereich-dienst';
import { preiseAusText } from '@/lib/partnerbereich';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Profil und Preise aus dem Formular im Partnerbereich speichern (eigenes Profil oder als Admin jedes). */
export async function POST(req: Request) {
  const n = await nutzerAusAnfrage(req, true);
  if (!n) return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/login?next=/partner`, 303);
  const f = await req.formData().catch(() => null);
  if (!f) return NextResponse.json({ error: 'Formular fehlt' }, { status: 400 });
  const id = String(f.get('id') ?? '') || null;
  const p = await partnerMitRecht(n.email, id);
  if (!p) return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner`, 303);
  const preise = f.has('preise_text') ? preiseAusText(String(f.get('preise_text') ?? '')) : null;
  const feld = (k: string) => (f.has(k) ? String(f.get(k) ?? '') : undefined);
  const r = await profilSpeichern(p.id, {
    name: feld('name'), firma: feld('firma'), telefon: feld('telefon'), website: feld('website'), region: feld('region'),
    beschreibung: feld('beschreibung'), leistungen: feld('leistungen'), ...(preise ? { preise: preise.preise } : {}),
  });
  const q = new URLSearchParams({ id: p.id });
  if (!r.ok) q.set('fehler', r.fehler);
  else { q.set('ok', 'profil'); const h = [...(preise?.fehler ?? []), ...r.hinweise]; if (h.length) q.set('hinweis', h.slice(0, 5).join(' ')); }
  return NextResponse.redirect(`${SELFPUBLISHBOT_ORIGIN}/partner?${q}`, 303);
}
