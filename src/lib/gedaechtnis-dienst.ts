// Nur serverseitig: Gedächtnis und Chats auf allen Geräten (Regeln in ./gedaechtnis.ts). Beides nur nach Einwilligung.
import { createServiceClient } from './supabase';
import {
  GEDAECHTNIS_VERSION, MAX_CHATS_SERVER, MAX_EINTRAEGE, SYNC_VERSION, chatPruefen, eintragBereinigen, type Eintrag, type ServerChat,
} from './gedaechtnis';

export interface Optionen { gedaechtnis: boolean; sync: boolean }

export async function optionenLaden(userId: string): Promise<Optionen> {
  if (!userId) return { gedaechtnis: false, sync: false };
  const { data } = await createServiceClient().from('spb_optionen').select('gedaechtnis, sync').eq('user_id', userId).maybeSingle();
  const o = data as Optionen | null;
  return { gedaechtnis: !!o?.gedaechtnis, sync: !!o?.sync };
}

/** Ein-/Ausschalten. Einschalten nur mit der aktuellen Einwilligungsversion; Ausschalten löscht die gespeicherten Daten. */
export async function optionenSetzen(userId: string, w: { gedaechtnis?: boolean; sync?: boolean; version?: string }): Promise<Optionen | { fehler: string }> {
  const db = createServiceClient();
  const jetzt = new Date().toISOString();
  const neu: Record<string, unknown> = { user_id: userId, stand: jetzt };
  if (w.gedaechtnis === true) {
    if (w.version !== GEDAECHTNIS_VERSION) return { fehler: 'Bitte der Einwilligung zustimmen.' };
    Object.assign(neu, { gedaechtnis: true, gedaechtnis_version: GEDAECHTNIS_VERSION, gedaechtnis_at: jetzt });
  } else if (w.gedaechtnis === false) {
    Object.assign(neu, { gedaechtnis: false, gedaechtnis_version: null, gedaechtnis_at: null });
    await db.from('spb_gedaechtnis').delete().eq('user_id', userId);
  }
  if (w.sync === true) {
    if (w.version !== SYNC_VERSION) return { fehler: 'Bitte der Einwilligung zustimmen.' };
    Object.assign(neu, { sync: true, sync_version: SYNC_VERSION, sync_at: jetzt });
  } else if (w.sync === false) {
    Object.assign(neu, { sync: false, sync_version: null, sync_at: null });
    await db.from('spb_chats').delete().eq('user_id', userId);
  }
  const { error } = await db.from('spb_optionen').upsert(neu, { onConflict: 'user_id' });
  if (error) return { fehler: 'Speichern fehlgeschlagen.' };
  return optionenLaden(userId);
}

export async function eintraegeLaden(userId: string): Promise<Eintrag[]> {
  const { data } = await createServiceClient().from('spb_gedaechtnis').select('id, text, erstellt_at').eq('user_id', userId).order('erstellt_at', { ascending: false }).limit(MAX_EINTRAEGE);
  return (data ?? []) as Eintrag[];
}

export async function merken(userId: string, roh: unknown, ersetzt?: string): Promise<{ ok: true; eintrag: Eintrag } | { ok: false; grund: string }> {
  const o = await optionenLaden(userId);
  if (!o.gedaechtnis) return { ok: false, grund: 'Das Gedächtnis ist aus. Der Nutzer kann es im Konto einschalten.' };
  const b = eintragBereinigen(roh);
  if (!b.ok) return b;
  const db = createServiceClient();
  if (ersetzt) await db.from('spb_gedaechtnis').delete().eq('user_id', userId).eq('id', ersetzt);
  const alle = await eintraegeLaden(userId);
  if (alle.some((e) => e.text.toLowerCase() === b.text.toLowerCase())) return { ok: true, eintrag: alle.find((e) => e.text.toLowerCase() === b.text.toLowerCase())! };
  if (alle.length >= MAX_EINTRAEGE) await db.from('spb_gedaechtnis').delete().eq('id', alle[alle.length - 1].id);
  const { data, error } = await db.from('spb_gedaechtnis').insert({ user_id: userId, text: b.text }).select('id, text, erstellt_at').single();
  if (error || !data) return { ok: false, grund: 'Speichern fehlgeschlagen.' };
  return { ok: true, eintrag: data as Eintrag };
}

export async function vergessen(userId: string, id?: string): Promise<void> {
  const q = createServiceClient().from('spb_gedaechtnis').delete().eq('user_id', userId);
  await (id ? q.eq('id', id) : q);
}

/** Block für die KI, wenn eingeschaltet – sonst null */
export async function gedaechtnisFuerKi(userId: string): Promise<Eintrag[] | null> {
  if (!userId) return null;
  try {
    const o = await optionenLaden(userId);
    return o.gedaechtnis ? await eintraegeLaden(userId) : null;
  } catch { return null; }
}

// ---------------- Chats ----------------

export async function chatsListe(userId: string): Promise<{ id: string; titel: string; ts: number }[]> {
  const { data } = await createServiceClient().from('spb_chats').select('id, titel, ts').eq('user_id', userId).order('ts', { ascending: false }).limit(MAX_CHATS_SERVER);
  return ((data ?? []) as { id: string; titel: string; ts: number }[]).map((c) => ({ ...c, ts: Number(c.ts) }));
}

export async function chatHolen(userId: string, id: string): Promise<ServerChat | null> {
  const { data } = await createServiceClient().from('spb_chats').select('id, titel, ts, daten').eq('user_id', userId).eq('id', id).maybeSingle();
  if (!data) return null;
  const d = data as { id: string; titel: string; ts: number; daten: { verlauf: unknown[]; anzeige: unknown[] } };
  return { id: d.id, titel: d.titel, ts: Number(d.ts), verlauf: d.daten.verlauf ?? [], anzeige: d.daten.anzeige ?? [] };
}

export async function chatSpeichern(userId: string, roh: unknown): Promise<{ ok: true } | { ok: false; grund: string }> {
  const o = await optionenLaden(userId);
  if (!o.sync) return { ok: false, grund: 'Chats auf allen Geräten sind aus.' };
  const p = chatPruefen(roh);
  if (!p.ok) return p;
  const db = createServiceClient();
  const { data: alt } = await db.from('spb_chats').select('ts').eq('user_id', userId).eq('id', p.chat.id).maybeSingle();
  if (alt && Number((alt as { ts: number }).ts) > p.chat.ts) return { ok: true }; // Server ist neuer
  const { error } = await db.from('spb_chats').upsert({ user_id: userId, id: p.chat.id, titel: p.chat.titel, ts: p.chat.ts, daten: { verlauf: p.chat.verlauf, anzeige: p.chat.anzeige }, stand: new Date().toISOString() }, { onConflict: 'user_id,id' });
  if (error) return { ok: false, grund: 'Speichern fehlgeschlagen.' };
  // Höchstens MAX_CHATS_SERVER – älteste fallen weg
  const liste = await chatsListe(userId);
  if (liste.length >= MAX_CHATS_SERVER) {
    const { data: alle } = await db.from('spb_chats').select('id').eq('user_id', userId).order('ts', { ascending: false }).range(MAX_CHATS_SERVER, MAX_CHATS_SERVER + 50);
    const weg = ((alle ?? []) as { id: string }[]).map((c) => c.id);
    if (weg.length) await db.from('spb_chats').delete().eq('user_id', userId).in('id', weg);
  }
  return { ok: true };
}

export async function chatLoeschen(userId: string, id: string): Promise<void> {
  await createServiceClient().from('spb_chats').delete().eq('user_id', userId).eq('id', id);
}
