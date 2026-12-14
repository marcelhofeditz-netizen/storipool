import { createServiceClient } from '@/lib/supabase';
import { BUCKET, type HoerbuchTeil } from '@/lib/leserunde/daten';
import { findeStart, findeTitel, schaetze, woerter } from '@/lib/leserunde/abgleich';
import { mp3Ausschnitt, transkribiere } from '@/lib/leserunde/transkript';
import { MAX_SEK_JE_AUFRUF, MAX_SEK_JE_TAG, ausschnittErlaubt, budgetMs, schaetzungStattSuche } from '@/lib/leserunde/bremse';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

type Kap = { nr: number; titel: string; text: string; audio_start: number | null; audio_genau: boolean | null; audio_abgleich: { versuche?: number } | null };

// Kostenbremse: siehe src/lib/leserunde/bremse.ts (Versuch vor dem Transkribieren zählen, Aufruf- und Tagesbudget)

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

  // Tagesbudget atomar in der Datenbank (auch bei parallelen Aufrufen je Buch)
  const tagesbudget = async (sek: number) => {
    const { data, error } = await db.rpc('spb_stt_budget', { p_sek: Math.ceil(sek), p_max: MAX_SEK_JE_TAG });
    return !error && data === true;
  };

  if (u.searchParams.get('test')) {
    const dauer = Math.min(Number(u.searchParams.get('dauer') ?? 60), 300);
    if (!(await tagesbudget(dauer))) return Response.json({ error: 'Tagesbudget für Spracherkennung aufgebraucht' }, { status: 429 });
    const { mp3, offset } = await clip(Number(u.searchParams.get('ab') ?? 0), dauer);
    const t = await transkribiere(mp3);
    return Response.json({ offset, bytes: mp3.length, ...t });
  }

  const budget = budgetMs(u.searchParams.get('budget'));
  const fenster = Number(u.searchParams.get('fenster') ?? 150);
  const t0 = Date.now();
  const { data: ks } = await db.from('spb_lr_kapitel').select('nr,titel,text,audio_start,audio_genau,audio_abgleich').eq('runde_id', runde.id).order('nr');
  const kap = (ks ?? []) as Kap[];
  const w = kap.map((k) => woerter(k.titel).length + woerter(k.text).length);
  const log: unknown[] = [];
  let transkribiert = 0;
  const maxSek = Math.min(Number(u.searchParams.get('max_sek') ?? MAX_SEK_JE_AUFRUF), MAX_SEK_JE_AUFRUF);
  let tagesbudgetLeer = false;

  for (let i = 0; i < kap.length; i++) {
    const k = kap[i];
    if (k.audio_genau === true || (k.audio_genau === false && !u.searchParams.get('nochmal'))) continue;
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
    const anzahl = (k.audio_abgleich?.versuche ?? 0) + 1;
    if (schaetzungStattSuche(k.audio_abgleich?.versuche)) {
      // Versuche aufgebraucht: Schätzung übernehmen, nichts mehr transkribieren
      const start = Math.round(est);
      await db.from('spb_lr_kapitel').update({ audio_start: start, audio_genau: false, audio_abgleich: { ...(k.audio_abgleich ?? {}), schaetzung: start, art: 'schaetzung' } }).eq('runde_id', runde.id).eq('nr', k.nr);
      kap[i].audio_start = start; kap[i].audio_genau = false;
      log.push({ nr: k.nr, start, ok: false, art: 'schaetzung' });
      continue;
    }
    // Versuch VOR dem Transkribieren zählen – bricht die Funktion ab (Zeitlimit, Fehler), zählt er trotzdem
    await db.from('spb_lr_kapitel').update({ audio_abgleich: { ...(k.audio_abgleich ?? {}), versuche: anzahl } }).eq('runde_id', runde.id).eq('nr', k.nr);
    try {
      // 1. enger Ausschnitt um die Schätzung, 2. breiter, 3. Titel-Suche in Schritten nach vorn
      const versuche: [number, number, 'text' | 'titel'][] = [
        [Math.max(von + 1, est - 60), 120, 'text'],
        [Math.max(von + 1, est - fenster), fenster * 2, 'text'],
      ];
      for (let a = Math.max(von + 1, est - fenster); a < Math.min(gesamt, est + 1800); a += 280) versuche.push([a, 300, 'titel']);
      let ergebnis: { start: number; score: number; art: string; segment: string | null; fenster: number[] } | null = null;
      let besterScore = 0;
      for (const [a, d, art] of versuche) {
        if (!ausschnittErlaubt({ bisher: transkribiert, dauer: d, maxSek, vergangenMs: Date.now() - t0, budgetMs: budget })) break;
        if (!(await tagesbudget(d))) { tagesbudgetLeer = true; break; }
        const { mp3, offset } = await clip(a, d);
        transkribiert += d;
        const { segmente } = await transkribiere(mp3);
        const f = art === 'text' ? findeStart(segmente, k.titel, k.text) : findeTitel(segmente, k.titel);
        besterScore = Math.max(besterScore, f?.score ?? 0);
        const schwelle = art === 'text' ? 0.5 : 0.75;
        if (f && f.score >= schwelle) {
          ergebnis = { start: Math.round((offset + f.start) * 10) / 10, score: f.score, art, segment: segmente[f.segment]?.text ?? null, fenster: [Math.round(offset), Math.round(offset + d)] };
          break;
        }
      }
      const abgebrochen = !ergebnis && (tagesbudgetLeer || Date.now() - t0 > budget || transkribiert + 120 > maxSek);
      if (abgebrochen && !schaetzungStattSuche(anzahl)) {
        // Versuch ist schon gezählt; der nächste Aufruf macht einmal weiter – danach gilt die Schätzung
        log.push({ nr: k.nr, abgebrochen: true, versuche: anzahl, tagesbudget: tagesbudgetLeer || undefined });
        break;
      }
      const ok = !!ergebnis;
      const start = ergebnis?.start ?? Math.round(est);
      await db.from('spb_lr_kapitel').update({
        audio_start: start, audio_genau: ok,
        audio_abgleich: { versuche: anzahl, schaetzung: Math.round(est), score: ergebnis?.score ?? besterScore, art: ergebnis?.art ?? 'schaetzung', segment: ergebnis?.segment ?? null, fenster: ergebnis?.fenster ?? null },
      }).eq('runde_id', runde.id).eq('nr', k.nr);
      kap[i].audio_start = start; kap[i].audio_genau = ok;
      log.push({ nr: k.nr, est: Math.round(est), start, ok, art: ergebnis?.art });
    } catch (e) {
      log.push({ nr: k.nr, fehler: e instanceof Error ? e.message : String(e) });
      break;
    }
  }
  const offen = kap.filter((k) => k.audio_genau === null).length;
  return Response.json({ offen, log, sek: Math.round((Date.now() - t0) / 1000), audio_sek: transkribiert, tagesbudget_leer: tagesbudgetLeer });
}
