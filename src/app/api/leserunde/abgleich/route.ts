import { createServiceClient } from '@/lib/supabase';
import { BUCKET, type HoerbuchTeil } from '@/lib/leserunde/daten';
import { findeStart, schaetze, woerter } from '@/lib/leserunde/abgleich';
import { mp3Ausschnitt, transkribiere } from '@/lib/leserunde/transkript';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

type Kap = { nr: number; titel: string; text: string; audio_start: number | null; audio_genau: boolean | null };

/**
 * Sucht für jedes Kapitel den Beginn im durchgehenden Hörbuch (Transkript eines Ausschnitts um die Schätzung).
 * Arbeitet der Reihe nach, bis das Zeitbudget aufgebraucht ist; der nächste Aufruf macht weiter.
 * ?test=1&ab=SEK&dauer=SEK transkribiert nur einen Ausschnitt.
 */
export async function GET(req: Request) {
  const db = createServiceClient();
  const u = new URL(req.url);
  const { data: soll } = await db.rpc('spb_geheimnis', { p_name: 'leserunde_job_key' });
  if (!soll || u.searchParams.get('key') !== soll) return new Response('nicht erlaubt', { status: 401 });
  const { data: r } = await db.from('spb_lr_runden').select('id,hoerbuch').eq('buch', u.searchParams.get('buch') ?? '').maybeSingle();
  const runde = r as { id: string; hoerbuch: HoerbuchTeil[] | null } | null;
  if (!runde?.hoerbuch?.length) return Response.json({ error: 'kein Hörbuch' }, { status: 404 });
  const teile = runde.hoerbuch;
  const gesamt = teile.reduce((m, t) => Math.max(m, t.start + t.dauer), 0);
  const { data: urls } = await db.storage.from(BUCKET).createSignedUrls(teile.map((t) => t.pfad), 3600);
  const teilBei = (sek: number) => Math.max(0, teile.findIndex((t) => sek >= t.start && sek < t.start + t.dauer));
  const clip = async (ab: number, dauer: number) => {
    const i = teilBei(ab);
    const t = teile[i];
    const lokal = Math.max(0, ab - t.start);
    const d = Math.min(dauer, t.dauer - lokal);
    const mp3 = await mp3Ausschnitt(urls?.[i]?.signedUrl ?? '', t.kbps ?? 64, lokal, d);
    return { mp3, offset: t.start + lokal };
  };

  if (u.searchParams.get('test')) {
    const { mp3, offset } = await clip(Number(u.searchParams.get('ab') ?? 0), Number(u.searchParams.get('dauer') ?? 60));
    const t = await transkribiere(mp3);
    return Response.json({ offset, bytes: mp3.length, ...t });
  }

  const budget = Math.min(Number(u.searchParams.get('budget') ?? 240), 270) * 1000;
  const fenster = Number(u.searchParams.get('fenster') ?? 150);
  const t0 = Date.now();
  const { data: ks } = await db.from('spb_lr_kapitel').select('nr,titel,text,audio_start,audio_genau').eq('runde_id', runde.id).order('nr');
  const kap = (ks ?? []) as Kap[];
  const w = kap.map((k) => woerter(k.titel).length + woerter(k.text).length);
  const log: unknown[] = [];

  for (let i = 0; i < kap.length; i++) {
    const k = kap[i];
    if (k.audio_genau !== null && !u.searchParams.get('neu')) continue;
    if (Date.now() - t0 > budget) break;
    if (i === 0) {
      await db.from('spb_lr_kapitel').update({ audio_start: 0, audio_genau: true, audio_abgleich: { art: 'anfang' } }).eq('runde_id', runde.id).eq('nr', k.nr);
      kap[i].audio_start = 0; kap[i].audio_genau = true; continue;
    }
    // letzter bekannter Punkt
    let j = i - 1;
    while (j > 0 && kap[j].audio_start === null) j--;
    const von = Number(kap[j].audio_start ?? 0);
    const bis = w.slice(j, i).reduce((a, b) => a + b, 0);
    const rest = w.slice(j).reduce((a, b) => a + b, 0);
    const est = schaetze(von, gesamt, bis, rest);
    const ab = Math.max(von + 1, est - fenster);
    try {
      const { mp3, offset } = await clip(ab, fenster * 2);
      const { segmente } = await transkribiere(mp3);
      const f = findeStart(segmente, k.titel, k.text);
      const ok = !!f && f.score >= 0.5;
      const start = ok ? Math.round((offset + f!.start) * 10) / 10 : Math.round(est);
      await db.from('spb_lr_kapitel').update({
        audio_start: start, audio_genau: ok,
        audio_abgleich: { schaetzung: Math.round(est), fenster: [Math.round(offset), Math.round(offset + fenster * 2)], score: f?.score ?? 0, mit_titel: f?.mitTitel ?? false, segment: f ? segmente[f.segment]?.text : null },
      }).eq('runde_id', runde.id).eq('nr', k.nr);
      kap[i].audio_start = start; kap[i].audio_genau = ok;
      log.push({ nr: k.nr, est: Math.round(est), start, score: f?.score ?? 0, ok });
    } catch (e) {
      log.push({ nr: k.nr, fehler: e instanceof Error ? e.message : String(e) });
      break;
    }
  }
  const offen = kap.filter((k) => k.audio_genau === null).length;
  return Response.json({ offen, log, sek: Math.round((Date.now() - t0) / 1000) });
}
