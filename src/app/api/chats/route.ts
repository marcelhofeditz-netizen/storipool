// KERN – Chats auf allen Geräten (nur wenn der Nutzer es eingeschaltet hat). GET Liste bzw. ?id=, PUT speichern, DELETE ?id=.
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';
import { rateLimit } from '@/lib/http';
import { chatHolen, chatLoeschen, chatSpeichern, chatsListe, optionenLaden } from '@/lib/gedaechtnis-dienst';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const o = await optionenLaden(u.id);
  if (!o.sync) return json(200, { sync: false, chats: [] });
  const id = new URL(req.url).searchParams.get('id');
  if (id) {
    const c = await chatHolen(u.id, id);
    return c ? json(200, { chat: c }) : json(404, { error: 'Nicht gefunden.' });
  }
  return json(200, { sync: true, chats: await chatsListe(u.id) });
}

export async function PUT(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  if (!rateLimit(`chats:${u.id}`, 60, 60_000)) return json(429, { error: 'Zu viele Anfragen.' });
  const r = await chatSpeichern(u.id, await req.json().catch(() => null));
  return r.ok ? json(200, { ok: true }) : json(400, { error: r.grund });
}

export async function DELETE(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return json(400, { error: 'id fehlt.' });
  await chatLoeschen(u.id, id);
  return json(200, { ok: true });
}
