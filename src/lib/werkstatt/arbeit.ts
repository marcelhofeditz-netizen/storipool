// Nur serverseitig: Arbeitsschritte je Abschnitt – Aufnahme, Transkription, Fassungen, Lektorat, Interview, Prüfung, Freigabe.
// Regeln: nichts überschreiben (neue Fassung statt Update), jede Aktion ins Ereignisprotokoll, KI-Fehler verändern nichts.
import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash, randomUUID } from 'crypto';
import { eigenesBuch } from '../buecher';
import { abschnittLesen, ereignis, sha256 } from './daten';
import { kiJson } from './ki';
import { InterviewSchema, LektoratSchema, PROMPT_VERSION, interviewPrompt, lektoratPrompt } from './lektorat';
import { profilLesen, profilText } from './profil';
import { absatzHerkunft, aehnlichkeit, deckung, qualitaetPruefen, stilHinweise, type Befund } from './vergleich';
import { verbrauchBuchen } from './verbrauch';

export const BUCKET = 'werkstatt';
export const FASSUNG_ARTEN = ['rohtranskript', 'korrigiertes_transkript', 'geschrieben', 'lektorat', 'ki_vorschlag', 'autorenfassung', 'freigabe'] as const;
export type FassungArt = (typeof FASSUNG_ARTEN)[number];
const MENSCH: FassungArt[] = ['rohtranskript', 'korrigiertes_transkript', 'geschrieben'];
const STATUS_NACH: Partial<Record<FassungArt, string>> = { rohtranskript: 'diktiert', korrigiertes_transkript: 'diktiert', geschrieben: 'diktiert', lektorat: 'lektoriert', autorenfassung: 'lektoriert', freigabe: 'freigegeben' };

interface Fassung { id: string; art: FassungArt; text: string; basis_id: string | null; aufnahme_id: string | null; stufe: number | null; verlagsmodus: boolean | null; aenderungen: unknown; fragen: unknown; created_at: string }

async function kontext(db: SupabaseClient, userId: string, abschnittId: string) {
  const { abschnitt, fassungen } = await abschnittLesen(db, userId, abschnittId);
  if (abschnitt.status === 'archiviert') throw new Error('Abschnitt ist archiviert – bitte den aktuellen Abschnitt öffnen');
  const buch = await eigenesBuch(db, userId, abschnitt.buch_id);
  return { abschnitt, fassungen: fassungen as Fassung[], buch };
}

/** Jüngste menschliche Grundlage (Diktat/Geschriebenes) eines Abschnitts */
export function letzteMenschFassung(f: Fassung[]): Fassung | null {
  return [...f].reverse().find((x) => MENSCH.includes(x.art)) ?? null;
}

export async function fassungSpeichern(db: SupabaseClient, userId: string, abschnittId: string, f: {
  art: FassungArt; text: string; basis_id?: string | null; aufnahme_id?: string | null; stufe?: number | null; aenderungen?: unknown; fragen?: unknown; modell?: string | null; prompt_version?: string | null;
}) {
  const { abschnitt, buch } = await kontext(db, userId, abschnittId);
  const text = f.text.trim();
  if (!text) throw new Error('Text fehlt');
  if (text.length > 60_000) throw new Error('Text zu lang für einen Abschnitt – bitte Abschnitt teilen');
  const { data, error } = await db.from('spb_fassungen').insert({
    abschnitt_id: abschnittId, buch_id: buch.id, user_id: userId, art: f.art, text, text_hash: sha256(text), basis_id: f.basis_id ?? null,
    aufnahme_id: f.aufnahme_id ?? null, stufe: f.stufe ?? null, verlagsmodus: buch.verlagsmodus, aenderungen: f.aenderungen ?? null,
    fragen: f.fragen ?? null, modell: f.modell ?? null, prompt_version: f.prompt_version ?? null,
  }).select('id, art, created_at').single();
  if (error || !data) throw new Error('Fassung nicht gespeichert');
  const upd: Record<string, unknown> = { aktuelle_fassung: data.id, updated_at: new Date().toISOString() };
  // erneute Bearbeitung eines freigegebenen Abschnitts → neue Freigabe nötig; frühere Freigaben bleiben erhalten
  upd.status = f.art === 'freigabe' ? 'freigegeben' : abschnitt.status === 'freigegeben' ? 'lektoriert' : STATUS_NACH[f.art] ?? (abschnitt.status === 'offen' ? 'begonnen' : abschnitt.status);
  if (Array.isArray(f.fragen)) upd.offene_fragen = f.fragen.length;
  await db.from('spb_abschnitte').update(upd).eq('id', abschnittId);
  await ereignis(db, userId, buch.id, `fassung_${f.art}`, { fassung_id: data.id, text_sha256: sha256(text), woerter: text.split(/\s+/).length, basis_id: f.basis_id ?? null, aufnahme_id: f.aufnahme_id ?? null, stufe: f.stufe ?? null, modell: f.modell ?? null, prompt_version: f.prompt_version ?? null }, abschnittId);
  return { fassung_id: data.id, art: data.art };
}

/* ── Aufnahme: Upload direkt in den privaten Bucket, dann Prüfsumme + Transkription ── */

const ENDUNG: Record<string, string> = { 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/x-m4a': 'm4a', 'audio/aac': 'aac', 'audio/mpeg': 'mp3', 'audio/ogg': 'ogg', 'audio/wav': 'wav' };

export async function aufnahmeStarten(db: SupabaseClient, userId: string, abschnittId: string, mime: string) {
  const { buch } = await kontext(db, userId, abschnittId);
  const basis = mime.split(';')[0].trim();
  const endung = ENDUNG[basis];
  if (!endung) throw new Error('Audioformat nicht unterstützt');
  const pfad = `${userId}/${buch.id}/${abschnittId}/${randomUUID()}.${endung}`;
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(pfad);
  if (error || !data) throw new Error('Upload konnte nicht vorbereitet werden');
  return { pfad, upload_url: data.signedUrl, token: data.token };
}

/** Kann der Server Aufnahmen in Text umwandeln? Sonst sagt die Oberfläche das vor dem Aufnehmen. */
export const transkriptionAktiv = () => !!process.env.ELEVENLABS_API_KEY;
export const OHNE_TRANSKRIPT = 'Deine Aufnahme ist gespeichert, wird aber noch nicht in Text umgewandelt. Für das Lektorat trag deine Worte bitte ins Textfeld ein, am Handy geht das mit dem Mikrofon der Tastatur.';

async function transkribieren(audio: Uint8Array, mime: string): Promise<{ text: string; zeitmarken: unknown }> {
  const key = process.env.ELEVENLABS_API_KEY;
  if (!key) throw new Error(OHNE_TRANSKRIPT);
  const form = new FormData();
  form.append('file', new Blob([audio as BlobPart], { type: mime }), 'aufnahme');
  form.append('model_id', process.env.SPB_STT_MODEL || 'scribe_v1');
  form.append('language_code', 'de');
  form.append('timestamps_granularity', 'word');
  form.append('tag_audio_events', 'false');
  const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text', { method: 'POST', headers: { 'xi-api-key': key }, body: form });
  if (!r.ok) throw new Error(`Transkription fehlgeschlagen (${r.status}) – die Aufnahme bleibt gespeichert.`);
  const j = (await r.json()) as { text?: string; words?: { text: string; start: number; end: number; type?: string }[] };
  const marken = (j.words ?? []).filter((w) => w.type !== 'spacing').map((w) => [Math.round(w.start * 100) / 100, w.text]);
  return { text: (j.text ?? '').trim(), zeitmarken: marken };
}

/** Aufnahme registrieren (nach dem Upload), Prüfsumme bilden, transkribieren, Rohtranskript als eigene Fassung speichern */
export async function aufnahmeAbschliessen(db: SupabaseClient, userId: string, abschnittId: string, a: { pfad: string; dauer_s?: number | null; mime: string }) {
  const { buch } = await kontext(db, userId, abschnittId);
  if (!a.pfad.startsWith(`${userId}/${buch.id}/${abschnittId}/`) || a.pfad.includes('..')) throw new Error('Ungültiger Pfad');
  const { data: blob, error } = await db.storage.from(BUCKET).download(a.pfad);
  if (error || !blob) throw new Error('Aufnahme nicht gefunden – bitte erneut hochladen');
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const hash = createHash('sha256').update(bytes).digest('hex');
  const { data: auf, error: e2 } = await db.from('spb_aufnahmen').insert({
    abschnitt_id: abschnittId, buch_id: buch.id, user_id: userId, pfad: a.pfad, format: a.mime.split(';')[0], dauer_s: a.dauer_s ?? null, bytes: bytes.length, sha256: hash, transkript_status: 'laeuft',
  }).select('id').single();
  if (e2 || !auf) throw new Error('Aufnahme nicht registriert');
  await ereignis(db, userId, buch.id, 'aufnahme', { aufnahme_id: auf.id, sha256: hash, bytes: bytes.length, dauer_s: a.dauer_s ?? null }, abschnittId);
  try {
    const t = await transkribieren(bytes, a.mime.split(';')[0]);
    await verbrauchBuchen(db, { user_id: userId, buch_id: buch.id, funktion: 'transkription', anbieter: 'elevenlabs', modell: process.env.SPB_STT_MODEL || 'scribe_v1', art: 'stt', minuten: (a.dauer_s ?? 0) / 60, schluessel: `stt:${auf.id}` });
    await db.from('spb_aufnahmen').update({ transkript_status: t.text ? 'fertig' : 'fehler', zeitmarken: t.zeitmarken }).eq('id', auf.id);
    if (!t.text) return { aufnahme_id: auf.id, transkript: null, hinweis: 'Nichts verstanden – bitte nochmal aufnehmen.' };
    const f = await fassungSpeichern(db, userId, abschnittId, { art: 'rohtranskript', text: t.text, aufnahme_id: auf.id, modell: 'elevenlabs/' + (process.env.SPB_STT_MODEL || 'scribe_v1') });
    return { aufnahme_id: auf.id, transkript: t.text, fassung_id: f.fassung_id };
  } catch (e) {
    await db.from('spb_aufnahmen').update({ transkript_status: 'fehler' }).eq('id', auf.id);
    return { aufnahme_id: auf.id, transkript: null, hinweis: e instanceof Error ? e.message : 'Transkription fehlgeschlagen' };
  }
}

/** Zeitlich begrenzter Link zum Anhören der eigenen Aufnahme */
export async function aufnahmeLink(db: SupabaseClient, userId: string, aufnahmeId: string) {
  const { data } = await db.from('spb_aufnahmen').select('pfad').eq('id', aufnahmeId).eq('user_id', userId).maybeSingle();
  if (!data) throw new Error('Aufnahme nicht gefunden');
  const { data: s } = await db.storage.from(BUCKET).createSignedUrl(data.pfad, 600);
  if (!s) throw new Error('Link nicht erzeugt');
  return { url: s.signedUrl, gueltig_s: 600 };
}

/* ── Lektorat, Interview, Prüfung, Freigabe ── */

export async function lektoratAusfuehren(db: SupabaseClient, userId: string, abschnittId: string, o: { stufe?: number; basis_id?: string | null }) {
  const { abschnitt, fassungen, buch } = await kontext(db, userId, abschnittId);
  const basis = o.basis_id ? fassungen.find((f) => f.id === o.basis_id) : letzteMenschFassung(fassungen);
  if (!basis) throw new Error('Erst diktieren oder schreiben – das Lektorat bearbeitet nur deine eigenen Worte.');
  if (!MENSCH.includes(basis.art)) throw new Error('Grundlage muss ein Diktat, Transkript oder selbst geschriebener Text sein.');
  const stufe = Math.min(4, Math.max(1, o.stufe ?? 2));
  if (stufe === 1) {
    const f = await fassungSpeichern(db, userId, abschnittId, { art: 'lektorat', text: basis.text, basis_id: basis.id, stufe: 1, aenderungen: { aenderungen: [], bestand_uebernommen: [], nicht_belegt: [], ki_vorschlaege: [] }, fragen: [], prompt_version: PROMPT_VERSION });
    return { fassung_id: f.fassung_id, text: basis.text, stufe: 1, aenderungen: [], fragen: [], nicht_belegt: [], ki_vorschlaege: [], bestand_uebernommen: [], befunde: [] as Befund[] };
  }
  const { data: b } = await db.from('spb_buecher').select('anforderungen').eq('id', buch.id).maybeSingle();
  const pr = lektoratPrompt({ stufe, verlagsmodus: buch.verlagsmodus, genre: buch.genre, diktat: basis.text, original: abschnitt.original, anforderungen: (b as { anforderungen?: string } | null)?.anforderungen ?? null, profil: profilText(await profilLesen(db, userId)) });
  const { daten, modell } = await kiJson(db, { userId, buchId: buch.id, funktion: `lektorat_stufe_${pr.stufe}`, system: pr.system, user: pr.user, maxTokens: 6000 });
  const l = LektoratSchema.parse(daten);
  const befunde = qualitaetPruefen({ fassung: l.text, diktat: basis.text, original: abschnitt.original, verlagsmodus: buch.verlagsmodus, offeneFragen: l.fragen.length, nichtBelegt: l.nicht_belegt });
  const f = await fassungSpeichern(db, userId, abschnittId, {
    art: 'lektorat', text: l.text, basis_id: basis.id, stufe: pr.stufe, modell, prompt_version: PROMPT_VERSION, fragen: l.fragen,
    aenderungen: { aenderungen: l.aenderungen, bestand_uebernommen: l.bestand_uebernommen, nicht_belegt: l.nicht_belegt, ki_vorschlaege: l.ki_vorschlaege, befunde },
  });
  return { fassung_id: f.fassung_id, stufe: pr.stufe, ...l, befunde, stil: stilHinweise(l.text) };
}

export async function interviewFrage(db: SupabaseClient, userId: string, abschnittId: string, verlauf: { frage: string; antwort: string }[]) {
  const { abschnitt, buch } = await kontext(db, userId, abschnittId);
  const pr = interviewPrompt({ genre: buch.genre, original: abschnitt.original, kapitelTitel: abschnitt.kapitel_titel, verlauf: verlauf.slice(-12), verlagsmodus: buch.verlagsmodus, profil: profilText(await profilLesen(db, userId)) });
  const { daten } = await kiJson(db, { userId, buchId: buch.id, funktion: 'interview', system: pr.system, user: pr.user, maxTokens: 400 });
  const q = InterviewSchema.parse(daten);
  await ereignis(db, userId, buch.id, 'interviewfrage', { frage: q.frage, art: q.art, nr: verlauf.length + 1 }, abschnittId);
  if (abschnitt.status === 'offen') await db.from('spb_abschnitte').update({ status: 'begonnen', updated_at: new Date().toISOString() }).eq('id', abschnittId);
  return q;
}

/** Herkunft einer freigegebenen Fassung aus nachvollziehbaren Daten – keine Prozent-„KI-Erkennung“ */
export function herkunftBestimmen(text: string, mensch: Fassung | null, original: string, kiVorschlagUebernommen: boolean): { kategorie: string; deckung_diktat: number | null; deckung_original: number } {
  const dO = deckung(text, original);
  if (!mensch) return { kategorie: dO > 0.9 ? 'bestand' : 'unklar', deckung_diktat: null, deckung_original: Math.round(dO * 100) / 100 };
  const dD = deckung(text, mensch.text);
  const diktiert = mensch.art !== 'geschrieben';
  let kategorie = 'gemischt';
  if (kiVorschlagUebernommen) kategorie = 'gemischt';
  else if (aehnlichkeit(mensch.text, text) >= 0.9) kategorie = diktiert ? 'persoenlich_diktiert' : 'persoenlich_geschrieben';
  else if (dD >= 0.8) kategorie = diktiert ? 'aus_diktat_redigiert' : 'aus_eigenem_text_redigiert';
  else if (dO > dD) kategorie = 'bestand';
  return { kategorie, deckung_diktat: Math.round(dD * 100) / 100, deckung_original: Math.round(dO * 100) / 100 };
}

export async function pruefen(db: SupabaseClient, userId: string, abschnittId: string, fassungId: string) {
  const { abschnitt, fassungen, buch } = await kontext(db, userId, abschnittId);
  const f = fassungen.find((x) => x.id === fassungId);
  if (!f) throw new Error('Fassung nicht gefunden');
  const mensch = letzteMenschFassung(fassungen);
  const meta = (f.aenderungen ?? {}) as { nicht_belegt?: string[] };
  const befunde = qualitaetPruefen({ fassung: f.text, diktat: mensch?.text ?? null, original: abschnitt.original, verlagsmodus: buch.verlagsmodus, offeneFragen: Array.isArray(f.fragen) ? f.fragen.length : 0, nichtBelegt: f.art === 'lektorat' ? meta.nicht_belegt : [] });
  return { befunde, blockiert: befunde.some((b) => b.schwere === 'blockiert'), stil: stilHinweise(f.text), herkunft: herkunftBestimmen(f.text, mensch, abschnitt.original, f.art === 'ki_vorschlag'),
    absaetze: absatzHerkunft(f.text, mensch ? { text: mensch.text, diktiert: mensch.art !== 'geschrieben' } : null, abschnitt.original) };
}

/** Bewusste Freigabe: nur mit bestaetigt=true; im Verlagsmodus blockieren harte Befunde */
export async function freigeben(db: SupabaseClient, userId: string, abschnittId: string, fassungId: string, bestaetigt: boolean) {
  if (bestaetigt !== true) throw new Error('Freigabe nur nach ausdrücklicher Bestätigung (bestaetigt: true).');
  const p = await pruefen(db, userId, abschnittId, fassungId);
  if (p.blockiert) return { freigegeben: false, ...p, hinweis: 'Im Verlagsmodus erst die markierten Punkte klären (Text anpassen oder Aussage selbst diktieren).' };
  const { fassungen } = await kontext(db, userId, abschnittId);
  const f = fassungen.find((x) => x.id === fassungId)!;
  const r = await fassungSpeichern(db, userId, abschnittId, { art: 'freigabe', text: f.text, basis_id: f.id, stufe: f.stufe, aenderungen: { herkunft: p.herkunft, absaetze: p.absaetze, befunde: p.befunde } });
  return { freigegeben: true, fassung_id: r.fassung_id, herkunft: p.herkunft, absaetze: p.absaetze, befunde: p.befunde };
}
