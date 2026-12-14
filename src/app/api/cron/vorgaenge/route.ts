import { timingSafeEqual } from 'node:crypto';
import { createServiceClient } from '@/lib/supabase';
import { offeneVorgaengeBearbeiten, vorgaengeAbmelden } from '@/lib/offene-vorgaenge-dienst';
import { erzaehlErinnerungen } from '@/lib/erzaehlen-dienst';
import { verwaisteHoerbuecherLoeschen } from '@/lib/pakete/hoerbuch-erzeugen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

/** Stündlicher Lauf aus pg_cron (Header x-job-key = Vault spb_vorgaenge_key): Erinnerung an angefangene Bücher. */
export async function POST(req: Request) {
  const { data: soll } = await createServiceClient().rpc('spb_geheimnis', { p_name: 'spb_vorgaenge_key' });
  const ist = req.headers.get('x-job-key') ?? '';
  const a = Buffer.from(String(soll ?? '')); const b = Buffer.from(ist);
  if (!soll || a.length !== b.length || !timingSafeEqual(a, b)) return json(401, { error: 'nicht berechtigt' });
  const erinnert = await offeneVorgaengeBearbeiten();
  const erzaehlen = await erzaehlErinnerungen(createServiceClient()).catch(() => -1);
  const aufgeraeumt = await verwaisteHoerbuecherLoeschen(createServiceClient()).catch(() => -1);
  return json(200, { erinnert, erzaehlen, aufgeraeumt });
}

const seite = (titel: string, text: string) => new Response(
  `<!doctype html><html lang="de"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>${titel}</title>`
  + `<body style="font-family:Inter,Helvetica,Arial,sans-serif;max-width:560px;margin:60px auto;padding:0 24px"><h1 style="font-size:22px">${titel}</h1><p>${text}</p><p><a href="https://www.selfpublishbot.de">Zum Selfpublishbot</a></p></body></html>`,
  { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } },
);

/** Abmelden mit einem Klick (Link aus der Erinnerungs-Mail). */
export async function GET(req: Request) {
  const token = new URL(req.url).searchParams.get('aus') ?? '';
  return (await vorgaengeAbmelden(token))
    ? seite('Abgemeldet', 'Du bekommst keine Erinnerungen mehr. Dein Buch bleibt natürlich gespeichert.')
    : seite('Link ungültig', 'Dieser Abmeldelink ist ungültig. Schreib uns kurz, dann tragen wir dich aus.');
}
