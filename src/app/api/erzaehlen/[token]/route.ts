import { createServiceClient } from '@/lib/supabase';
import { antworten, fotoZeigen, linkLaden, ueberspringen, vorlesen, zustand } from '@/lib/erzaehlen-dienst';
import { audioTyp, tokenGueltig } from '@/lib/erzaehlen';
import { json } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

type Ctx = { params: Promise<{ token: string }> };
const MAX_AUDIO = 4_200_000; // Vercel-Grenze für Anfragen ~4,5 MB
const MAX_FOTO = 3_000_000;

async function link(ctx: Ctx) {
  const { token } = await ctx.params;
  if (!tokenGueltig(token)) return null;
  return linkLaden(createServiceClient(), token);
}
const weg = () => json(404, { error: 'Dieser Link ist nicht mehr gültig. Bitte frag die Person, die dich eingeladen hat, nach einem neuen.' });

/** Zustand der Erzählseite (ohne Login, nur mit dem Link) */
export async function GET(_req: Request, ctx: Ctx) {
  const l = await link(ctx); if (!l) return weg();
  return json(200, await zustand(createServiceClient(), l));
}

/**
 * POST ?aktion=
 *  antwort  – multipart: audio (Blob) + sekunden, oder text; optional von (Familie)
 *  foto     – JSON { jpeg: base64 }
 *  weiter   – Frage überspringen
 *  vorlesen – JSON { was: 'frage'|'begruessung', reaktion? } → audio/mpeg
 */
export async function POST(req: Request, ctx: Ctx) {
  const l = await link(ctx); if (!l) return weg();
  const db = createServiceClient();
  const aktion = new URL(req.url).searchParams.get('aktion');
  try {
    if (aktion === 'antwort') {
      const f = await req.formData();
      const audio = f.get('audio');
      const von = f.get('von') ? String(f.get('von')) : undefined;
      const sekunden = Number(f.get('sekunden') ?? 0) || undefined;
      const live = f.get('live') ? String(f.get('live')).slice(0, 20000) : undefined;
      if (audio && typeof audio !== 'string') {
        if (audio.size > MAX_AUDIO) return json(413, { error: 'Die Aufnahme ist zu lang. Bitte in kürzeren Stücken erzählen (bis etwa 8 Minuten).' });
        const typ = audioTyp(audio.type || 'audio/webm');
        if (!typ) return json(415, { error: 'Dieses Aufnahmeformat kenne ich nicht.' });
        return json(200, await antworten(db, l, { audio: new Uint8Array(await audio.arrayBuffer()), mediaType: typ, sekunden, von, live }));
      }
      const text = String(f.get('text') ?? '');
      if (!text.trim()) return json(400, { error: 'Es ist noch nichts erzählt.' });
      return json(200, await antworten(db, l, { text, von }));
    }
    if (aktion === 'foto') {
      const b = (await req.json().catch(() => null)) as { jpeg?: string } | null;
      if (!b?.jpeg || b.jpeg.length > MAX_FOTO || !/^[A-Za-z0-9+/=]+$/.test(b.jpeg)) return json(400, { error: 'Das Foto konnte ich nicht öffnen.' });
      return json(200, await fotoZeigen(db, l, b.jpeg));
    }
    if (aktion === 'weiter') return json(200, await ueberspringen(db, l));
    if (aktion === 'vorlesen') {
      const b = (await req.json().catch(() => ({}))) as { was?: string; reaktion?: string };
      const mp3 = await vorlesen(db, l, b.was === 'begruessung' ? 'begruessung' : 'frage', b.reaktion);
      return new Response(Buffer.from(mp3), { headers: { 'Content-Type': 'audio/mpeg', 'Cache-Control': 'no-store' } });
    }
    return json(400, { error: 'Unbekannte Aktion' });
  } catch (e) {
    console.error('[erzaehlen]', aktion, e instanceof Error ? e.message : e);
    const m = e instanceof Error && /genug erzählt|nicht anhören/.test(e.message) ? e.message : 'Da ist etwas schiefgegangen. Bitte noch einmal versuchen.';
    return json(500, { error: m });
  }
}
