// Leserunden: Datenzugriff (nur serverseitig, Service-Client).
import type { SupabaseClient } from '@supabase/supabase-js';
import { createServiceClient } from '@/lib/supabase';

export const BUCKET = 'leserunde';

export type Runde = {
  id: string; token: string; admin_token: string; buch: string; titel: string; untertitel: string | null;
  autor: string | null; fassung: string; hinweis: string | null; aktiv: boolean;
};
export type KapitelKurz = { nr: number; titel: string; teil: string | null; hat_audio: boolean };

const TOKEN = /^[A-Za-z0-9_-]{12,64}$/;

export async function rundeLaden(token: string, db: SupabaseClient = createServiceClient()): Promise<Runde | null> {
  if (!TOKEN.test(token)) return null;
  const { data } = await db.from('spb_lr_runden').select('*').eq('token', token).eq('aktiv', true).maybeSingle();
  return (data as Runde | null) ?? null;
}

export async function rundeAdmin(adminToken: string, db: SupabaseClient = createServiceClient()): Promise<Runde | null> {
  if (!TOKEN.test(adminToken)) return null;
  const { data } = await db.from('spb_lr_runden').select('*').eq('admin_token', adminToken).maybeSingle();
  return (data as Runde | null) ?? null;
}

export async function kapitelListe(rundeId: string, db: SupabaseClient = createServiceClient()): Promise<KapitelKurz[]> {
  const { data } = await db.from('spb_lr_kapitel').select('nr,titel,teil,audio_status,audio_start').eq('runde_id', rundeId).order('nr');
  return ((data ?? []) as { nr: number; titel: string; teil: string | null; audio_status: string; audio_start: number | null }[]).map((k) => ({
    nr: k.nr, titel: k.titel, teil: k.teil, hat_audio: k.audio_status === 'fertig' || k.audio_start !== null,
  }));
}

export async function kapitelVoll(rundeId: string, nr: number, db: SupabaseClient = createServiceClient()) {
  const { data } = await db.from('spb_lr_kapitel').select('nr,titel,teil,text,audio_pfad,audio_status').eq('runde_id', rundeId).eq('nr', nr).maybeSingle();
  if (!data) return null;
  const k = data as { nr: number; titel: string; teil: string | null; text: string | null; audio_pfad: string | null; audio_status: string };
  let audio: string | null = null;
  if (k.audio_pfad && k.audio_status === 'fertig') {
    const { data: s } = await db.storage.from(BUCKET).createSignedUrl(k.audio_pfad, 6 * 3600);
    audio = s?.signedUrl ?? null;
  }
  const absaetze = (k.text ?? '').split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean);
  return { nr: k.nr, titel: k.titel, teil: k.teil, absaetze, audio, hoerbuch: await hoerbuchAb(rundeId, nr, db) };
}

export type HoerbuchTeil = { pfad: string; start: number; dauer: number; kbps?: number };
export type HoerbuchAb = { start: number; ende: number; genau: boolean; teile: { url: string; start: number; dauer: number }[] };

/** Durchgehendes Hörbuch (mehrere Teile): Startpunkt des Kapitels und signierte Links aller Teile. */
async function hoerbuchAb(rundeId: string, nr: number, db: SupabaseClient): Promise<HoerbuchAb | null> {
  const { data: r } = await db.from('spb_lr_runden').select('hoerbuch').eq('id', rundeId).maybeSingle();
  const teile = ((r as { hoerbuch: HoerbuchTeil[] | null } | null)?.hoerbuch ?? []);
  if (!teile.length) return null;
  const { data: ks } = await db.from('spb_lr_kapitel').select('nr,audio_start,audio_genau').eq('runde_id', rundeId).gte('nr', nr).order('nr').limit(2);
  const [k, n] = (ks ?? []) as { nr: number; audio_start: number | null; audio_genau: boolean | null }[];
  if (!k || k.nr !== nr || k.audio_start === null) return null;
  const gesamt = teile.reduce((m, t) => Math.max(m, t.start + t.dauer), 0);
  const { data: s } = await db.storage.from(BUCKET).createSignedUrls(teile.map((t) => t.pfad), 6 * 3600);
  return {
    start: Number(k.audio_start),
    ende: n?.audio_start != null ? Number(n.audio_start) : gesamt,
    genau: !!k.audio_genau,
    teile: teile.map((t, i) => ({ url: s?.[i]?.signedUrl ?? '', start: t.start, dauer: t.dauer })),
  };
}
