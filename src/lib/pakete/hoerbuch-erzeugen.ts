// Nur serverseitig: Hörbuch nach bezahltem Paket automatisch erzeugen (Marcel 13.12.2026).
// Ablauf: auftragAnlegen (aus abschliessen) → Worker /api/hoerbuch/erzeugen (pg_cron, jede Minute) → arbeiten()
// spricht Teile, fügt Kapitel zusammen, meldet fertig (Mail mit Download-Link, Bestellung erledigt bzw. in Arbeit).
import type { SupabaseClient } from '@supabase/supabase-js';
import { buchKapitel } from '../buchtext';
import { SELFPUBLISHBOT_ORIGIN } from '../info';
import { mailSenden } from '../mail';
import { BOT } from '../partner-config';
import { sprich, verbinde } from '../leserunde/tts';
import { BESTELL_MAIL } from './bestellung';
import { HOERBUCH_ANWEISUNG, hoerprobeSchneiden, kapitelDatei, katalogHoerprobe, mitHoerbuch, planeTeile } from './hoerbuch-plan';
import { ersterFrame } from '../mp3-probe';
import { STIMMEN, stimmeOderStandard } from './stimmen';

export const HB_BUCKET = 'hoerbuecher-autoren';

interface Teil { id: number; auftrag_id: string; kapitel_nr: number; teil_nr: number; text: string | null }

/** Auftrag samt Teilen anlegen. Idempotent je Bestellung. */
export async function auftragAnlegen(db: SupabaseClient, b: { id: string; user_id: string; buch_id: string; produkt: string; email: string | null; stimme?: string | null }): Promise<string | null> {
  if (!mitHoerbuch(b.produkt)) return null;
  const { data: da } = await db.from('spb_hoerbuch_auftraege').select('id').eq('bestellung_id', b.id).maybeSingle();
  if (da) return (da as { id: string }).id;
  const kapitel = await buchKapitel(db, b.buch_id);
  const teile = planeTeile(kapitel);
  const { data: neu, error } = await db.from('spb_hoerbuch_auftraege').insert({
    bestellung_id: b.id, user_id: b.user_id, buch_id: b.buch_id, email: b.email, stimme: stimmeOderStandard(b.stimme),
    kapitel_anzahl: new Set(teile.map((t) => t.kapitel_nr)).size, teile_anzahl: teile.length,
    ...(teile.length ? {} : { status: 'fehler', fehler: 'Buch hat noch keinen Text' }),
  }).select('id').single();
  if (error || !neu) throw new Error(`Hörbuch-Auftrag: ${error?.message}`);
  const id = (neu as { id: string }).id;
  if (!teile.length) return id;
  const titel = new Map(kapitel.map((k) => [k.nr, k.titel]));
  await db.from('spb_hoerbuch_kapitel').insert([...new Set(teile.map((t) => t.kapitel_nr))].map((nr) => ({ auftrag_id: id, nr, titel: titel.get(nr) ?? null })));
  for (let i = 0; i < teile.length; i += 500) {
    const { error: e } = await db.from('spb_hoerbuch_teile').insert(teile.slice(i, i + 500).map((t) => ({ auftrag_id: id, ...t })));
    if (e) throw new Error(`Hörbuch-Teile: ${e.message}`);
  }
  await db.from('spb_bestellungen').update({ status: 'in_arbeit', updated_at: new Date().toISOString() }).eq('id', b.id).eq('status', 'bezahlt');
  return id;
}

/** Ein Durchlauf des Workers: bis zu n Teile sprechen, fertige Kapitel zusammenfügen, fertige Aufträge melden. */
export async function arbeiten(db: SupabaseClient, n = 8, zeitBudgetMs = 230_000) {
  const start = Date.now();
  const gesprochen: string[] = [];
  const fehler: string[] = [];
  const { data: jobs } = await db.rpc('spb_hb_teile_holen', { p_anzahl: n });
  const ids = [...new Set(((jobs ?? []) as Teil[]).map((j) => j.auftrag_id))];
  const stimmen = new Map<string, string>();
  if (ids.length) {
    const { data: st } = await db.from('spb_hoerbuch_auftraege').select('id, stimme').in('id', ids);
    for (const x of (st ?? []) as { id: string; stimme: string | null }[]) stimmen.set(x.id, stimmeOderStandard(x.stimme));
  }
  await Promise.all(((jobs ?? []) as Teil[]).map(async (j) => {
    try {
      if (!j.text) throw new Error('Teil ohne Text');
      const mp3 = await sprich(j.text, HOERBUCH_ANWEISUNG, stimmen.get(j.auftrag_id) ?? stimmeOderStandard(null));
      const pfad = `${j.auftrag_id}/teile/${String(j.kapitel_nr).padStart(3, '0')}-${String(j.teil_nr).padStart(4, '0')}.mp3`;
      const { error } = await db.storage.from(HB_BUCKET).upload(pfad, mp3, { contentType: 'audio/mpeg', upsert: true });
      if (error) throw new Error(error.message);
      await db.from('spb_hoerbuch_teile').update({ status: 'fertig', pfad, fehler: null, updated_at: new Date().toISOString() }).eq('id', j.id);
      gesprochen.push(`${j.kapitel_nr}/${j.teil_nr}`);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      await db.from('spb_hoerbuch_teile').update({ status: 'fehler', fehler: msg.slice(0, 500), updated_at: new Date().toISOString() }).eq('id', j.id);
      fehler.push(`${j.kapitel_nr}/${j.teil_nr}: ${msg.slice(0, 120)}`);
    }
  }));

  const kapitel: string[] = [];
  const { data: laufend } = await db.from('spb_hoerbuch_auftraege').select('id').eq('status', 'laeuft').order('created_at').limit(5);
  for (const a of (laufend ?? []) as { id: string }[]) {
    // endgültig gescheiterte Teile → Auftrag auf Fehler, Marcel bekommt Bescheid
    const { count: kaputt } = await db.from('spb_hoerbuch_teile').select('id', { count: 'exact', head: true }).eq('auftrag_id', a.id).eq('status', 'fehler').gte('versuche', 4);
    if (kaputt) { await fehlerMelden(db, a.id, `${kaputt} Teil(e) nach 4 Versuchen nicht gesprochen`); continue; }
    const { data: offen } = await db.from('spb_hoerbuch_kapitel').select('nr').eq('auftrag_id', a.id).is('pfad', null).order('nr');
    for (const k of (offen ?? []) as { nr: number }[]) {
      if (Date.now() - start > zeitBudgetMs) break;
      const { data: t } = await db.from('spb_hoerbuch_teile').select('teil_nr, status, pfad').eq('auftrag_id', a.id).eq('kapitel_nr', k.nr).order('teil_nr');
      const liste = (t ?? []) as { teil_nr: number; status: string; pfad: string | null }[];
      if (!liste.length || liste.some((x) => x.status !== 'fertig' || !x.pfad)) continue;
      const bytes: Uint8Array[] = [];
      for (const x of liste) {
        const { data: blob, error } = await db.storage.from(HB_BUCKET).download(x.pfad!);
        if (error || !blob) throw new Error(`Download ${x.pfad}: ${error?.message}`);
        bytes.push(new Uint8Array(await blob.arrayBuffer()));
      }
      const pfad = `${a.id}/kapitel-${String(k.nr).padStart(3, '0')}.mp3`;
      const { error } = await db.storage.from(HB_BUCKET).upload(pfad, verbinde(bytes), { contentType: 'audio/mpeg', upsert: true });
      if (error) { fehler.push(`Kapitel ${k.nr}: ${error.message}`); continue; }
      await db.from('spb_hoerbuch_kapitel').update({ pfad }).eq('auftrag_id', a.id).eq('nr', k.nr);
      await db.storage.from(HB_BUCKET).remove(liste.map((x) => x.pfad!));
      // Buchtext nicht länger als nötig doppelt vorhalten
      await db.from('spb_hoerbuch_teile').update({ text: null }).eq('auftrag_id', a.id).eq('kapitel_nr', k.nr);
      kapitel.push(`${a.id.slice(0, 8)}:${k.nr}`);
    }
    const { count: rest } = await db.from('spb_hoerbuch_kapitel').select('nr', { count: 'exact', head: true }).eq('auftrag_id', a.id).is('pfad', null);
    if (rest === 0) await fertigMelden(db, a.id);
  }
  return { gesprochen, kapitel, fehler, ms: Date.now() - start };
}

export const downloadLink = (auftragId: string, token: string) => `${SELFPUBLISHBOT_ORIGIN}/api/hoerbuch/meins?a=${auftragId}&t=${token}`;
export const hoerprobeLink = (probeToken: string) => `${SELFPUBLISHBOT_ORIGIN}/api/hoerbuch/hoerprobe?p=${probeToken}`;

/** Hörprobe (ca. 3 Min. vom Anfang des ersten Kapitels) erzeugen und ablegen. Liefert den Link oder null. */
async function hoerprobeErzeugen(db: SupabaseClient, auftragId: string, probeToken: string): Promise<{ link: string; kapitelTitel: string | null } | null> {
  const { data: k } = await db.from('spb_hoerbuch_kapitel').select('titel, pfad').eq('auftrag_id', auftragId).not('pfad', 'is', null).order('nr').limit(1).maybeSingle();
  const kap = k as { titel: string | null; pfad: string } | null;
  if (!kap) return null;
  const { data: blob } = await db.storage.from(HB_BUCKET).download(kap.pfad);
  if (!blob) return null;
  const mp3 = new Uint8Array(await blob.arrayBuffer());
  const probe = hoerprobeSchneiden(mp3, ersterFrame(mp3));
  const pfad = `${auftragId}/hoerprobe.mp3`;
  const { error } = await db.storage.from(HB_BUCKET).upload(pfad, probe.slice(), { contentType: 'audio/mpeg', upsert: true });
  if (error) return null;
  await db.from('spb_hoerbuch_auftraege').update({ hoerprobe_pfad: pfad }).eq('id', auftragId);
  return { link: hoerprobeLink(probeToken), kapitelTitel: kap.titel };
}

async function fertigMelden(db: SupabaseClient, auftragId: string) {
  const { data } = await db.from('spb_hoerbuch_auftraege').update({ status: 'fertig', fertig_at: new Date().toISOString() })
    .eq('id', auftragId).eq('status', 'laeuft').select('bestellung_id, buch_id, email, download_token, probe_token, stimme').maybeSingle();
  if (!data) return;
  const a = data as { bestellung_id: string; buch_id: string; email: string | null; download_token: string; probe_token: string };
  const probe = await hoerprobeErzeugen(db, auftragId, a.probe_token).catch(() => null);
  const { data: best } = await db.from('spb_bestellungen').select('produkt').eq('id', a.bestellung_id).maybeSingle();
  // Paket Hörbuch ist damit geliefert; bei Komplett fehlen noch E-Book und Druck
  if ((best as { produkt?: string } | null)?.produkt === 'hoerbuch') {
    await db.from('spb_bestellungen').update({ status: 'erledigt', updated_at: new Date().toISOString() }).eq('id', a.bestellung_id);
  }
  const { data: buch } = await db.from('spb_buecher').select('titel').eq('id', a.buch_id).maybeSingle();
  const titel = (buch as { titel?: string } | null)?.titel ?? 'Dein Buch';
  const link = downloadLink(auftragId, a.download_token);
  if (a.email) {
    try {
      await mailSenden({ an: [a.email], von: BOT.mailVon, betreff: `Dein Hörbuch „${titel.slice(0, 60)}“ ist fertig`,
        text: `Hallo,\n\ndein Hörbuch ist fertig gesprochen. Hier kannst du alle Kapitel als MP3 anhören und herunterladen – jederzeit wieder, die Download-Links werden bei jedem Öffnen neu erzeugt:\n\n${link}\n\n${probe ? `Zum Teilen mit Familie und Freunden (z. B. per WhatsApp) gibt es eine Hörprobe – die ersten Minuten, ohne den Rest des Buchs:\n${probe.link}\n\n` : ''}Gesprochen mit der KI-Stimme ${STIMMEN.find((x) => x.id === (a as { stimme?: string | null }).stimme)?.name ?? 'Karl'}. Wenn dir etwas auffällt (Aussprache, ein Name, eine Stelle), antworte einfach auf diese Mail.\n\nViel Freude beim Hören!\nSelfpublishbot · Dr. Hofeditz Real Estate GmbH, Hamburg` });
      await db.from('spb_hoerbuch_auftraege').update({ mail_at: new Date().toISOString() }).eq('id', auftragId);
    } catch { /* Link steht im Auftrag; Marcel bekommt ihn unten auch */ }
  }
  try {
    await mailSenden({ an: [BESTELL_MAIL], von: BOT.mailVon, betreff: `Selfpublishbot: Hörbuch fertig – „${titel.slice(0, 60)}“`,
      text: `Das Hörbuch wurde automatisch erzeugt.\n\nBuch: ${titel}\nKunde: ${a.email ?? 'unbekannt'}\nBestellung: ${a.bestellung_id}\nDownload: ${link}\n${probe ? `Hörprobe: ${probe.link}\n\nFürs Regal (nur mit Zustimmung des Autors) in public/regal/katalog.json als \"hoerprobe\":\n${JSON.stringify(katalogHoerprobe(probe.link, probe.kapitelTitel), null, 1)}\n` : '\nHörprobe konnte nicht erzeugt werden.\n'}\nOffen (manuell): Aufnahme ins Regal nach Zustimmung des Autors, ggf. Verteilung an Plattformen.` });
  } catch { /* Komfort */ }
}

async function fehlerMelden(db: SupabaseClient, auftragId: string, grund: string) {
  const { data } = await db.from('spb_hoerbuch_auftraege').update({ status: 'fehler', fehler: grund }).eq('id', auftragId).eq('status', 'laeuft').select('bestellung_id, email').maybeSingle();
  if (!data) return;
  const a = data as { bestellung_id: string; email: string | null };
  try {
    await mailSenden({ an: [BESTELL_MAIL], von: BOT.mailVon, betreff: 'Selfpublishbot: Hörbuch-Erzeugung hängt',
      text: `Beim automatischen Hörbuch ist ein Fehler aufgetreten.\n\nAuftrag: ${auftragId}\nBestellung: ${a.bestellung_id}\nKunde: ${a.email ?? 'unbekannt'}\nGrund: ${grund}\n\nNeu starten: in spb_hoerbuch_teile die Teile mit status 'fehler' auf 'offen' und versuche 0 setzen, dann den Auftrag auf 'laeuft'.` });
  } catch { /* Komfort */ }
}

/** Download-Seite: Kapitel mit frischen signierten Links (1 h). */
export async function downloadSeite(db: SupabaseClient, auftragId: string, token: string) {
  if (!/^[0-9a-f-]{36}$/.test(auftragId) || !/^[0-9a-f]{48}$/.test(token)) return null;
  const { data } = await db.from('spb_hoerbuch_auftraege').select('id, buch_id, status, download_token, teile_anzahl, hoerprobe_pfad, probe_token').eq('id', auftragId).maybeSingle();
  const a = data as { id: string; buch_id: string; status: string; download_token: string; teile_anzahl: number; hoerprobe_pfad: string | null; probe_token: string } | null;
  if (!a || a.download_token !== token) return null;
  const { data: buch } = await db.from('spb_buecher').select('titel').eq('id', a.buch_id).maybeSingle();
  const titel = (buch as { titel?: string } | null)?.titel ?? 'Dein Hörbuch';
  const { data: kap } = await db.from('spb_hoerbuch_kapitel').select('nr, titel, pfad').eq('auftrag_id', a.id).order('nr');
  const liste = (kap ?? []) as { nr: number; titel: string | null; pfad: string | null }[];
  const fertig = liste.filter((k) => k.pfad);
  const urls = await Promise.all(fertig.map(async (k) => {
    const { data: s } = await db.storage.from(HB_BUCKET).createSignedUrl(k.pfad!, 3600, { download: kapitelDatei(titel, k.nr) });
    return { nr: k.nr, titel: k.titel, url: s?.signedUrl ?? null };
  }));
  return { titel, status: a.status, kapitel: urls, gesamt: liste.length, hoerprobe: a.hoerprobe_pfad ? hoerprobeLink(a.probe_token) : null };
}

/** Öffentliche Hörprobe über den Teilen-Link (nur die ersten Minuten). */
export async function hoerprobeLaden(db: SupabaseClient, probeToken: string): Promise<Uint8Array | null> {
  if (!/^[0-9a-f]{32}$/.test(probeToken)) return null;
  const { data } = await db.from('spb_hoerbuch_auftraege').select('hoerprobe_pfad').eq('probe_token', probeToken).maybeSingle();
  const pfad = (data as { hoerprobe_pfad: string | null } | null)?.hoerprobe_pfad;
  if (!pfad) return null;
  const { data: blob } = await db.storage.from(HB_BUCKET).download(pfad);
  return blob ? new Uint8Array(await blob.arrayBuffer()) : null;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

/** Dateien von Hörbuch-Aufträgen löschen, die es nicht mehr gibt (Buch gelöscht → Auftrag per Cascade weg). Stündlich, höchstens max Ordner je Lauf. */
export async function verwaisteHoerbuecherLoeschen(db: SupabaseClient, max = 20): Promise<number> {
  const { data: ordner } = await db.storage.from(HB_BUCKET).list('', { limit: 1000 });
  const ids = ((ordner ?? []) as { name: string }[]).map((o) => o.name).filter((n) => UUID.test(n));
  if (!ids.length) return 0;
  const { data: da, error } = await db.from('spb_hoerbuch_auftraege').select('id').in('id', ids);
  if (error) return 0; // im Zweifel nichts löschen
  const bekannt = new Set(((da ?? []) as { id: string }[]).map((x) => x.id));
  let geloescht = 0;
  for (const id of ids.filter((i) => !bekannt.has(i)).slice(0, max)) {
    const pfade: string[] = [];
    for (const unter of [id, `${id}/teile`]) {
      const { data: l } = await db.storage.from(HB_BUCKET).list(unter, { limit: 1000 });
      for (const f of (l ?? []) as { name: string; id: string | null }[]) if (f.id) pfade.push(`${unter}/${f.name}`);
    }
    for (let i = 0; i < pfade.length; i += 100) await db.storage.from(HB_BUCKET).remove(pfade.slice(i, i + 100));
    if (pfade.length) geloescht++;
  }
  return geloescht;
}
