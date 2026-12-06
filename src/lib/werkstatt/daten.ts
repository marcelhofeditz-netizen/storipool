// Nur serverseitig: Autorenwerkstatt – Import, Abschnitte, Ereignisprotokoll. Immer an das Konto (user_id) gebunden.
import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import { eigenesBuch } from '../buecher';
import { segmentieren, woerter, type Groesse } from './segmente';

export const MAX_IMPORT_ZEICHEN = 2_000_000; // reicht für > 250.000 Wörter
const BATCH = 200;

export const sha256 = (t: string) => createHash('sha256').update(t, 'utf8').digest('hex');

export interface AbschnittZeile {
  id: string; kapitel_nr: number; kapitel_titel: string | null; pos: number; status: string; original: string;
  offene_fragen: number; eltern_ids: string[]; aktuelle_fassung: string | null; updated_at: string;
}
const SPALTEN = 'id, kapitel_nr, kapitel_titel, pos, status, original, offene_fragen, eltern_ids, aktuelle_fassung, updated_at';

/** Ereignis ins append-only Protokoll schreiben (Hash-Kette rechnet die Datenbank) – nie Buchtext, nur Metadaten */
export async function ereignis(db: SupabaseClient, userId: string, buchId: string, art: string, daten: Record<string, unknown> = {}, abschnittId?: string | null) {
  const { error } = await db.from('spb_ereignisse').insert({ buch_id: buchId, user_id: userId, abschnitt_id: abschnittId ?? null, art, daten });
  if (error) throw new Error('Protokoll nicht geschrieben – Vorgang abgebrochen');
}

async function aktive(db: SupabaseClient, buchId: string): Promise<AbschnittZeile[]> {
  const alle: AbschnittZeile[] = [];
  for (let von = 0; ; von += 1000) {
    const { data, error } = await db.from('spb_abschnitte').select(SPALTEN).eq('buch_id', buchId).neq('status', 'archiviert')
      .order('kapitel_nr').order('pos').range(von, von + 999);
    if (error) throw new Error('Abschnitte nicht lesbar');
    alle.push(...((data ?? []) as AbschnittZeile[]));
    if (!data || data.length < 1000) break;
  }
  return alle;
}

/** Manuskript importieren. modus „neu“ archiviert vorhandene Abschnitte (bleiben in der Historie), „anhaengen“ setzt fort. */
export async function manuskriptImportieren(db: SupabaseClient, userId: string, buchId: string, a: {
  text: string; modus: 'neu' | 'anhaengen'; quelle?: string; groesse?: Partial<Groesse>; verlagsmodus?: boolean;
}) {
  const buch = await eigenesBuch(db, userId, buchId);
  const text = a.text.slice(0, MAX_IMPORT_ZEICHEN);
  if (!text.trim()) throw new Error('Manuskripttext fehlt');
  const seg = segmentieren(text, buch.genre, a.groesse);
  if (!seg.abschnitte.length) throw new Error('Keine Abschnitte erkannt');

  let kapitelOffset = 0;
  let archiviert = 0;
  const vorhanden = await aktive(db, buchId);
  if (a.modus === 'neu' && vorhanden.length) {
    const { error } = await db.from('spb_abschnitte').update({ status: 'archiviert', updated_at: new Date().toISOString() }).eq('buch_id', buchId).neq('status', 'archiviert');
    if (error) throw new Error('Alte Abschnitte nicht archiviert');
    archiviert = vorhanden.length;
  } else if (a.modus === 'anhaengen' && vorhanden.length) {
    kapitelOffset = Math.max(...vorhanden.map((v) => v.kapitel_nr)) + 1 - Math.min(...seg.abschnitte.map((s) => s.kapitel_nr));
  }

  const zeilen = seg.abschnitte.map((s) => ({
    buch_id: buchId, user_id: userId, kapitel_nr: s.kapitel_nr + kapitelOffset, kapitel_titel: s.kapitel_titel, pos: s.pos,
    original: s.text, original_hash: sha256(s.text), herkunft_ursprung: 'bestand',
  }));
  for (let i = 0; i < zeilen.length; i += BATCH) {
    const { error } = await db.from('spb_abschnitte').insert(zeilen.slice(i, i + BATCH));
    if (error) throw new Error(`Import nach ${i} Abschnitten abgebrochen – erneut mit modus „neu“ starten`);
  }

  const upd: Record<string, unknown> = { werkstatt: true, updated_at: new Date().toISOString() };
  if (typeof a.verlagsmodus === 'boolean') upd.verlagsmodus = a.verlagsmodus;
  await db.from('spb_buecher').update(upd).eq('id', buchId);
  await ereignis(db, userId, buchId, 'manuskript_import', {
    modus: a.modus, quelle: a.quelle ?? null, manuskript_sha256: sha256(text), abschnitte: zeilen.length, kapitel: seg.kapitel,
    woerter: seg.woerter, archiviert, groesse: a.groesse ?? null, verlagsmodus: a.verlagsmodus ?? null,
  });
  return { abschnitte: zeilen.length, kapitel: seg.kapitel, woerter: seg.woerter, archiviert, hinweise: seg.hinweise };
}

const FERTIG = new Set(['freigegeben']);

/** Dashboard: Fortschritt je Kapitel und gesamt, Wiedereinstieg „Weiterarbeiten“ */
export async function werkstattUebersicht(db: SupabaseClient, userId: string, buchId: string) {
  const buch = await eigenesBuch(db, userId, buchId);
  const ab = await aktive(db, buchId);
  const zaehle = (liste: AbschnittZeile[]) => liste.reduce<Record<string, number>>((m, x) => ({ ...m, [x.status]: (m[x.status] ?? 0) + 1 }), {});
  const kapitel = new Map<number, AbschnittZeile[]>();
  for (const x of ab) kapitel.set(x.kapitel_nr, [...(kapitel.get(x.kapitel_nr) ?? []), x]);
  const weiter = ab.find((x) => x.status !== 'offen' && !FERTIG.has(x.status)) ?? ab.find((x) => !FERTIG.has(x.status)) ?? null;
  const { data: aufn } = await db.from('spb_aufnahmen').select('dauer_s').eq('buch_id', buchId);
  return {
    buch: { id: buch.id, titel: buch.titel, genre: buch.genre, verlagsmodus: buch.verlagsmodus },
    gesamt: { abschnitte: ab.length, woerter: ab.reduce((s, x) => s + woerter(x.original), 0), status: zaehle(ab), offene_fragen: ab.reduce((s, x) => s + x.offene_fragen, 0),
      diktat_minuten: Math.round(((aufn ?? []) as { dauer_s: number | null }[]).reduce((s, r) => s + Number(r.dauer_s ?? 0), 0) / 6) / 10 },
    kapitel: [...kapitel.entries()].map(([nr, l]) => ({ nr, titel: l[0].kapitel_titel, abschnitte: l.length, freigegeben: l.filter((x) => FERTIG.has(x.status)).length })),
    weiterarbeiten: weiter ? { abschnitt_id: weiter.id, kapitel_nr: weiter.kapitel_nr, pos: weiter.pos, status: weiter.status, anfang: weiter.original.slice(0, 160) } : null,
  };
}

/** Abschnitt mit allen Fassungen (älteste zuerst) */
export async function abschnittLesen(db: SupabaseClient, userId: string, abschnittId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(abschnittId)) throw new Error('Unbekannter Abschnitt');
  const { data } = await db.from('spb_abschnitte').select(`${SPALTEN}, buch_id`).eq('id', abschnittId).eq('user_id', userId).maybeSingle();
  if (!data) throw new Error('Unbekannter Abschnitt');
  const { data: f } = await db.from('spb_fassungen').select('id, art, text, basis_id, aufnahme_id, stufe, verlagsmodus, aenderungen, fragen, created_at')
    .eq('abschnitt_id', abschnittId).order('created_at');
  const z = data as AbschnittZeile & { buch_id: string };
  return { abschnitt: { ...z, woerter: woerter(z.original) }, fassungen: f ?? [] };
}

async function nachruecken(db: SupabaseClient, buchId: string, kapitelNr: number, abPos: number, um: number) {
  const { data } = await db.from('spb_abschnitte').select('id, pos').eq('buch_id', buchId).eq('kapitel_nr', kapitelNr).neq('status', 'archiviert').gte('pos', abPos).order('pos', { ascending: false });
  for (const r of (data ?? []) as { id: string; pos: number }[]) await db.from('spb_abschnitte').update({ pos: r.pos + um }).eq('id', r.id);
}

/** Abschnitt an einer Absatzgrenze teilen. Der alte wird archiviert, die neuen verweisen über eltern_ids auf ihn. */
export async function abschnittTeilen(db: SupabaseClient, userId: string, abschnittId: string, nachAbsatz: number) {
  const { abschnitt: a } = await abschnittLesen(db, userId, abschnittId);
  if (a.status === 'archiviert') throw new Error('Abschnitt ist archiviert');
  const absaetze = a.original.split(/\n\s*\n/);
  if (nachAbsatz < 1 || nachAbsatz >= absaetze.length) throw new Error(`Teilen nur nach Absatz 1 bis ${absaetze.length - 1}`);
  const teile = [absaetze.slice(0, nachAbsatz).join('\n\n'), absaetze.slice(nachAbsatz).join('\n\n')];
  await nachruecken(db, a.buch_id, a.kapitel_nr, a.pos + 1, 1);
  const neu = teile.map((t, i) => ({ buch_id: a.buch_id, user_id: userId, kapitel_nr: a.kapitel_nr, kapitel_titel: a.kapitel_titel, pos: a.pos + i,
    original: t, original_hash: sha256(t), herkunft_ursprung: 'bestand', eltern_ids: [a.id] }));
  await db.from('spb_abschnitte').update({ status: 'archiviert', pos: -1 - a.pos }).eq('id', a.id);
  const { data, error } = await db.from('spb_abschnitte').insert(neu).select('id');
  if (error) throw new Error('Teilen fehlgeschlagen');
  await ereignis(db, userId, a.buch_id, 'abschnitt_geteilt', { aus: a.id, neu: (data ?? []).map((d) => d.id), nach_absatz: nachAbsatz }, a.id);
  return { neu: (data ?? []).map((d) => d.id), hinweis: a.status !== 'offen' ? 'Bisherige Fassungen bleiben am alten Abschnitt (über eltern_ids erreichbar).' : undefined };
}

/** Zwei benachbarte Abschnitte desselben Kapitels zusammenführen */
export async function abschnitteZusammenfuehren(db: SupabaseClient, userId: string, ersterId: string, zweiterId: string) {
  const { abschnitt: a } = await abschnittLesen(db, userId, ersterId);
  const { abschnitt: b } = await abschnittLesen(db, userId, zweiterId);
  if (a.buch_id !== b.buch_id || a.kapitel_nr !== b.kapitel_nr || b.pos !== a.pos + 1) throw new Error('Nur direkt aufeinanderfolgende Abschnitte desselben Kapitels');
  if (a.status === 'archiviert' || b.status === 'archiviert') throw new Error('Abschnitt ist archiviert');
  const t = `${a.original}\n\n${b.original}`;
  await db.from('spb_abschnitte').update({ status: 'archiviert', pos: -1 - a.pos }).eq('id', a.id);
  await db.from('spb_abschnitte').update({ status: 'archiviert', pos: -1 - b.pos }).eq('id', b.id);
  const { data, error } = await db.from('spb_abschnitte').insert({ buch_id: a.buch_id, user_id: userId, kapitel_nr: a.kapitel_nr, kapitel_titel: a.kapitel_titel,
    pos: a.pos, original: t, original_hash: sha256(t), herkunft_ursprung: 'bestand', eltern_ids: [a.id, b.id] }).select('id').single();
  if (error || !data) throw new Error('Zusammenführen fehlgeschlagen');
  await nachruecken(db, a.buch_id, a.kapitel_nr, b.pos + 1, -1);
  await ereignis(db, userId, a.buch_id, 'abschnitte_zusammengefuehrt', { aus: [a.id, b.id], neu: data.id }, data.id);
  return { neu: data.id };
}

/** Abschnitte eines Kapitels (kurz) */
export async function kapitelAbschnitte(db: SupabaseClient, userId: string, buchId: string, kapitelNr: number) {
  await eigenesBuch(db, userId, buchId);
  const { data } = await db.from('spb_abschnitte').select('id, kapitel_nr, pos, status').eq('buch_id', buchId).eq('kapitel_nr', kapitelNr).neq('status', 'archiviert').order('pos');
  return (data ?? []) as { id: string; kapitel_nr: number; pos: number; status: string }[];
}

/** Nächster Abschnitt in Lesereihenfolge nach einem Abschnitt (null am Buchende) */
export async function naechsterAbschnitt(db: SupabaseClient, userId: string, buchId: string, nachId: string): Promise<string | null> {
  const ab = await aktive(db, buchId);
  await eigenesBuch(db, userId, buchId);
  const i = ab.findIndex((a) => a.id === nachId);
  return ab[i + 1]?.id ?? null;
}
