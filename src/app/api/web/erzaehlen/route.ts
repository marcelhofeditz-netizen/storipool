import { createServiceClient } from '@/lib/supabase';
import { einladen, kapitelBauen, linkAendern, uebersicht } from '@/lib/erzaehlen-dienst';
import { buchAnlegen } from '@/lib/buecher';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** ?buch=<id>: Einladungen und Erzählungen eines eigenen Buchs */
export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const buch = new URL(req.url).searchParams.get('buch') ?? '';
  try { return json(200, await uebersicht(createServiceClient(), u.id, buch)); }
  catch (e) { return json(404, { error: e instanceof Error ? e.message : 'Nicht gefunden' }); }
}

/**
 * { aktion: 'lebensbuch', name, anrede } – neues Buch „Das Leben von …“ plus Erzähl- und Familien-Link
 * { aktion: 'einladen', buch_id, name, rolle, anrede }
 * { aktion: 'kapitel', buch_id } – neue Erzählungen zu einem Kapitel formen
 * { aktion: 'link', link_id, aktiv }
 */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const db = createServiceClient();
  const s = (k: string) => (typeof b?.[k] === 'string' ? (b[k] as string) : '');
  try {
    switch (s('aktion')) {
      case 'lebensbuch': {
        const name = s('name').replace(/[<>]/g, '').trim().slice(0, 60);
        if (!name) throw new Error('Bitte einen Namen angeben, z. B. „Oma Hilde“.');
        const kurz = name.replace(/^(oma|opa|mama|papa|tante|onkel|uroma|uropa)\s+/i, '') || name;
        const buch = await buchAnlegen(db, u.id, { titel: `Das Leben von ${kurz}`, autor: kurz, genre: 'Autobiografie', email: u.email });
        const anrede = s('anrede') === 'sie' ? 'sie' : 'du';
        const erzaehler = await einladen(db, u.id, buch.id, { name, rolle: 'erzaehler', anrede });
        const familie = await einladen(db, u.id, buch.id, { name: 'Familie', rolle: 'familie', anrede: 'du' });
        return json(200, { buch_id: buch.id, titel: buch.titel, erzaehler, familie });
      }
      case 'einladen': return json(200, await einladen(db, u.id, s('buch_id'), { name: s('name'), rolle: s('rolle') === 'familie' ? 'familie' : 'erzaehler', anrede: s('anrede') === 'sie' ? 'sie' : 'du' }));
      case 'kapitel': return json(200, await kapitelBauen(db, u.id, s('buch_id')));
      case 'link': return json(200, await linkAendern(db, u.id, s('link_id'), b?.aktiv === true));
      default: return json(400, { error: 'Unbekannte Aktion' });
    }
  } catch (e) { return json(400, { error: e instanceof Error ? e.message : 'Fehler' }); }
}
