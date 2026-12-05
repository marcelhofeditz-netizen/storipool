import { createServiceClient } from '@/lib/supabase';
import { BUCKET } from '@/lib/leserunde/daten';
import { sprich, verbinde } from '@/lib/leserunde/tts';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

type Job = { id: number; runde_id: string; kapitel_nr: number; teil_nr: number; text: string };

/**
 * Hörbuch-Worker für Leserunden. Wird jede Minute von pg_cron (Supabase) aufgerufen.
 * Spricht offene Textteile, legt sie im Bucket ab und fügt fertige Kapitel zu einer MP3 zusammen.
 */
export async function GET(req: Request) {
  const db = createServiceClient();
  const { data: soll } = await db.rpc('spb_geheimnis', { p_name: 'leserunde_job_key' });
  const key = new URL(req.url).searchParams.get('key') ?? req.headers.get('x-job-key');
  if (!soll || key !== soll) return new Response('nicht erlaubt', { status: 401 });

  const start = Date.now();
  const erledigt: string[] = [];
  const fehler: string[] = [];
  const anzahl = Math.min(Number(new URL(req.url).searchParams.get('n') ?? 6) || 6, 12);

  const { data: jobs } = await db.rpc('spb_lr_jobs_holen', { p_anzahl: anzahl });
  await Promise.all(((jobs ?? []) as Job[]).map(async (j) => {
    try {
      const mp3 = await sprich(j.text);
      const pfad = `${j.runde_id}/teile/${String(j.kapitel_nr).padStart(2, '0')}-${String(j.teil_nr).padStart(3, '0')}.mp3`;
      const { error } = await db.storage.from(BUCKET).upload(pfad, mp3, { contentType: 'audio/mpeg', upsert: true });
      if (error) throw new Error(error.message);
      await db.from('spb_lr_tts_jobs').update({ status: 'fertig', pfad, fehler: null, updated_at: new Date().toISOString() }).eq('id', j.id);
      erledigt.push(`${j.kapitel_nr}/${j.teil_nr}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await db.from('spb_lr_tts_jobs').update({ status: 'fehler', fehler: msg.slice(0, 500), updated_at: new Date().toISOString() }).eq('id', j.id);
      fehler.push(`${j.kapitel_nr}/${j.teil_nr}: ${msg.slice(0, 120)}`);
    }
  }));

  // Kapitel zusammenfügen, sobald alle Teile fertig sind
  const zusammen: string[] = [];
  const { data: offen } = await db.from('spb_lr_kapitel').select('runde_id,nr').eq('audio_status', 'offen').limit(5);
  for (const k of (offen ?? []) as { runde_id: string; nr: number }[]) {
    if (Date.now() - start > 200_000) break;
    const { data: teile } = await db.from('spb_lr_tts_jobs').select('teil_nr,status,pfad').eq('runde_id', k.runde_id).eq('kapitel_nr', k.nr).order('teil_nr');
    const liste = (teile ?? []) as { teil_nr: number; status: string; pfad: string | null }[];
    if (!liste.length || liste.some((t) => t.status !== 'fertig' || !t.pfad)) continue;
    const bytes: Uint8Array[] = [];
    for (const t of liste) {
      const { data: blob, error } = await db.storage.from(BUCKET).download(t.pfad!);
      if (error || !blob) throw new Error(`Download ${t.pfad}: ${error?.message}`);
      bytes.push(new Uint8Array(await blob.arrayBuffer()));
    }
    const pfad = `${k.runde_id}/kapitel-${String(k.nr).padStart(2, '0')}.mp3`;
    const { error } = await db.storage.from(BUCKET).upload(pfad, verbinde(bytes), { contentType: 'audio/mpeg', upsert: true });
    if (error) { fehler.push(`Kapitel ${k.nr}: ${error.message}`); continue; }
    await db.from('spb_lr_kapitel').update({ audio_pfad: pfad, audio_status: 'fertig' }).eq('runde_id', k.runde_id).eq('nr', k.nr);
    await db.storage.from(BUCKET).remove(liste.map((t) => t.pfad!));
    zusammen.push(String(k.nr));
  }

  return Response.json({ erledigt, fehler, zusammen, ms: Date.now() - start });
}
