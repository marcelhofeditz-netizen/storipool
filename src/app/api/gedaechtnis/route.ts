// KERN – Gedächtnis und Chat-Abgleich ein-/ausschalten, Einträge ansehen und löschen (Web: Cookie, App: Bearer).
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';
import { rateLimit } from '@/lib/http';
import { GEDAECHTNIS_TEXT, GEDAECHTNIS_VERSION, SYNC_TEXT, SYNC_VERSION } from '@/lib/gedaechtnis';
import { eintraegeLaden, merken, optionenLaden, optionenSetzen, vergessen } from '@/lib/gedaechtnis-dienst';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const texte = { gedaechtnis: { text: GEDAECHTNIS_TEXT, version: GEDAECHTNIS_VERSION }, sync: { text: SYNC_TEXT, version: SYNC_VERSION } };

export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const [optionen, eintraege] = await Promise.all([optionenLaden(u.id), eintraegeLaden(u.id)]);
  return json(200, { optionen, eintraege, texte });
}

export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  if (!rateLimit(`gedaechtnis:${u.id}`, 30, 60_000)) return json(429, { error: 'Zu viele Anfragen.' });
  const b = (await req.json().catch(() => null)) as { aktion?: string; gedaechtnis?: boolean; sync?: boolean; version?: string; id?: string; text?: string } | null;
  if (!b?.aktion) return json(400, { error: 'aktion fehlt.' });
  if (b.aktion === 'einstellen') {
    const r = await optionenSetzen(u.id, { gedaechtnis: b.gedaechtnis, sync: b.sync, version: b.version });
    if ('fehler' in r) return json(400, { error: r.fehler });
    return json(200, { optionen: r, eintraege: await eintraegeLaden(u.id) });
  }
  if (b.aktion === 'merken') {
    const r = await merken(u.id, b.text);
    return r.ok ? json(200, { eintrag: r.eintrag }) : json(400, { error: r.grund });
  }
  if (b.aktion === 'vergessen' || b.aktion === 'alle_loeschen') {
    if (b.aktion === 'vergessen' && !b.id) return json(400, { error: 'id fehlt.' });
    await vergessen(u.id, b.aktion === 'vergessen' ? b.id : undefined);
    return json(200, { eintraege: await eintraegeLaden(u.id) });
  }
  return json(400, { error: 'Unbekannte Aktion.' });
}
