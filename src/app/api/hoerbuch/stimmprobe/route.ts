import { createServiceClient } from '@/lib/supabase';
import { sprich } from '@/lib/leserunde/tts';
import { HB_BUCKET } from '@/lib/pakete/hoerbuch-erzeugen';
import { HOERBUCH_ANWEISUNG } from '@/lib/pakete/hoerbuch-plan';
import { PROBE_TEXT, istStimme, probePfad } from '@/lib/pakete/stimmen';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

/** Kurze Stimmprobe (einmal erzeugt, dann aus dem Speicher). Nur Stimmen aus der festen Liste. */
export async function GET(req: Request) {
  const stimme = new URL(req.url).searchParams.get('stimme') ?? '';
  if (!istStimme(stimme)) return new Response('unbekannte Stimme', { status: 404 });
  const db = createServiceClient();
  let audio: Uint8Array | null = null;
  const { data: blob } = await db.storage.from(HB_BUCKET).download(probePfad(stimme));
  if (blob) audio = new Uint8Array(await blob.arrayBuffer());
  if (!audio) {
    try {
      audio = await sprich(PROBE_TEXT, HOERBUCH_ANWEISUNG, stimme);
      await db.storage.from(HB_BUCKET).upload(probePfad(stimme), audio, { contentType: 'audio/mpeg', upsert: true });
    } catch {
      return new Response('Probe gerade nicht verfügbar', { status: 503 });
    }
  }
  return new Response(audio.slice(), {
    headers: { 'Content-Type': 'audio/mpeg', 'Content-Length': String(audio.length), 'Cache-Control': 'public, max-age=86400, s-maxage=604800' },
  });
}
