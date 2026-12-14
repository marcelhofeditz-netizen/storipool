// Mehrere Chats wie bei Claude (Marcel 13.12.2026) – nur auf diesem Gerät, je Chat eine Datei im App-Ordner.
// Der bisherige Einzelverlauf (chat.json) wird beim ersten Start als erster Chat übernommen.
import { File, type Directory } from 'expo-file-system';
import type { ChatMessage } from './types';

export interface ChatEintrag { id: string; titel: string; ts: number }
const MAX_CHATS = 40;

const neueId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

/** Titel aus der ersten eigenen Nachricht (ohne Anhang-Zeile) */
export function chatTitel(m: ChatMessage[]): string {
  const u = m.find((x) => x.role === 'user' && x.content.some((b) => b.type === 'text'));
  const t = u ? u.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join(' ') : '';
  return (t.replace(/\n📎[^\n]*/g, '').replace(/\s+/g, ' ').trim() || 'Neuer Chat').slice(0, 60);
}

/** Gruppe für die Liste: Heute · Gestern · Letzte 7 Tage · Älter */
export function chatGruppe(ts: number, jetzt = Date.now()): 'heute' | 'gestern' | 'woche' | 'aelter' {
  const h = new Date(jetzt); h.setHours(0, 0, 0, 0);
  const tage = (h.getTime() - ts) / 864e5;
  return ts >= h.getTime() ? 'heute' : tage < 1 ? 'gestern' : tage < 7 ? 'woche' : 'aelter';
}

export function chatSpeicher(ordner: () => Directory) {
  type Index = { aktiv: string; chats: ChatEintrag[] };
  const indexDatei = () => new File(ordner(), 'chats.json');
  const datei = (id: string) => new File(ordner(), `chat-${id.replace(/[^a-z0-9]/gi, '')}.json`);
  const schreibe = (f: File, inhalt: unknown) => { if (!f.exists) f.create(); f.write(JSON.stringify(inhalt)); };

  function index(): Index {
    try {
      const f = indexDatei();
      if (f.exists) {
        const i = JSON.parse(f.textSync()) as Index;
        if (i && Array.isArray(i.chats) && typeof i.aktiv === 'string') return i;
      }
    } catch { /* neu anlegen */ }
    // Übernahme des alten Einzelverlaufs
    const i: Index = { aktiv: neueId(), chats: [] };
    try {
      const alt = new File(ordner(), 'chat.json');
      if (alt.exists) {
        const m = JSON.parse(alt.textSync()) as ChatMessage[];
        if (Array.isArray(m) && m.length) { schreibe(datei(i.aktiv), m); i.chats = [{ id: i.aktiv, titel: chatTitel(m), ts: Date.now() }]; }
        alt.delete();
      }
    } catch { /* egal */ }
    schreibe(indexDatei(), i);
    return i;
  }

  function lade(id?: string): ChatMessage[] {
    try {
      const f = datei(id ?? index().aktiv);
      return f.exists ? (JSON.parse(f.textSync()) as ChatMessage[]) : [];
    } catch { return []; }
  }

  /** Verlauf des aktiven Chats speichern; leer = aktiven Chat löschen und einen neuen beginnen */
  function speichere(m: ChatMessage[]) {
    const i = index();
    if (!m.length) { loesche(i.aktiv); return; }
    schreibe(datei(i.aktiv), m);
    const alt = i.chats.find((c) => c.id === i.aktiv);
    const rest = i.chats.filter((c) => c.id !== i.aktiv);
    const chats = [{ id: i.aktiv, titel: alt?.titel ?? chatTitel(m), ts: Date.now() }, ...rest].sort((a, b) => b.ts - a.ts);
    for (const weg of chats.slice(MAX_CHATS)) { try { datei(weg.id).delete(); } catch { /* egal */ } }
    schreibe(indexDatei(), { aktiv: i.aktiv, chats: chats.slice(0, MAX_CHATS) });
  }

  function liste(): ChatEintrag[] { return index().chats; }
  function aktiv(): string { return index().aktiv; }
  /** Neuen leeren Chat beginnen (wird erst mit der ersten Nachricht gespeichert) */
  function neu() { const i = index(); schreibe(indexDatei(), { ...i, aktiv: neueId() }); }
  /** Zu einem Chat wechseln und dessen Verlauf liefern */
  function wechsle(id: string): ChatMessage[] { const i = index(); schreibe(indexDatei(), { ...i, aktiv: id }); return lade(id); }
  function loesche(id: string) {
    const i = index();
    try { const f = datei(id); if (f.exists) f.delete(); } catch { /* egal */ }
    schreibe(indexDatei(), { aktiv: i.aktiv === id ? neueId() : i.aktiv, chats: i.chats.filter((c) => c.id !== id) });
  }
  /** Chat von einem anderen Gerät übernehmen (Abgleich) – ohne den aktiven zu wechseln */
  function uebernehmen(c: { id: string; titel: string; ts: number; verlauf: ChatMessage[] }) {
    if (!/^[a-z0-9]{6,40}$/i.test(c.id) || !Array.isArray(c.verlauf)) return;
    const i = index();
    schreibe(datei(c.id), c.verlauf);
    const chats = [{ id: c.id, titel: c.titel || chatTitel(c.verlauf), ts: c.ts }, ...i.chats.filter((x) => x.id !== c.id)].sort((a, b) => b.ts - a.ts).slice(0, MAX_CHATS);
    schreibe(indexDatei(), { aktiv: i.aktiv, chats });
  }
  /** Suche in Titel und Text aller Chats; liefert je Treffer einen kurzen Ausschnitt */
  function suche(q: string): Record<string, string> {
    const n = q.trim().toLowerCase(); const out: Record<string, string> = {};
    if (!n) return out;
    for (const c of index().chats) {
      if (c.titel.toLowerCase().includes(n)) { out[c.id] = ''; continue; }
      for (const m of lade(c.id)) {
        const t = m.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join(' ');
        const p = t.toLowerCase().indexOf(n);
        if (p >= 0) { out[c.id] = `…${t.slice(Math.max(0, p - 20), p + 60).replace(/\s+/g, ' ')}…`; break; }
      }
    }
    return out;
  }
  return { lade, speichere, liste, aktiv, neu, wechsle, loesche, uebernehmen, suche };
}
