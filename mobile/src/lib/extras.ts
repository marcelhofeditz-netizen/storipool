// Chat wie Claude, Teil 3 (Marcel 13.12.2026): Vorschläge, Teilen, Vorlesen/Sprachmodus, Gedächtnis und Chats auf allen Geräten.
// In allen Bot-Apps gleich (keine Bot-Namen hier) – Änderungen in der Vorlage machen und in die Apps kopieren.
import * as Speech from 'expo-speech';
import { accessToken } from './auth';
import { ORIGIN } from './config';
import type { ChatMessage } from './types';

/** Vorschlags-Zeile [[VORSCHLAEGE: …]] während des Tippens ausblenden (kommt am Ende als Knöpfe) */
export function ohneMarker(t: string): string {
  const i = t.lastIndexOf('[[');
  if (i < 0) return t;
  const rest = t.slice(i).toUpperCase().replace('Ä', 'AE');
  const ziel = '[[VORSCHLAEGE:';
  const n = Math.min(rest.length, ziel.length);
  return rest.slice(0, n) === ziel.slice(0, n) ? t.slice(0, i).trimEnd() : t;
}

const textVon = (m: ChatMessage) => m.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n').trim();
const istFrage = (m: ChatMessage) => m.role === 'user' && !m.content.every((b) => b.type === 'tool_result');

/** Ganzer Chat als Text zum Teilen */
export function chatAlsText(verlauf: ChatMessage[], name: string, titel: string): string {
  const teile = verlauf.filter((m) => (m.role === 'assistant' || istFrage(m)) && textVon(m))
    .map((m) => `${m.role === 'user' ? 'Du' : name}: ${textVon(m).replace(/\n📎[^\n]*$/, '').replace(/^\[Unterlage wurde[^\]]*\]\s*/, '')}`);
  return `${titel}\n\n${teile.join('\n\n')}\n\n– Aus dem Chat mit ${name}`;
}

// ---------------- Vorlesen (Stimme des Geräts) ----------------
export function sprechbar(t: string): string {
  return t.replace(/```[\s\S]*?```/g, ' ').replace(/\|[^\n]*\|/g, ' ').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/[#*_`>•]/g, '').replace(/\s+/g, ' ').trim();
}
export function vorlesen(t: string, danach?: () => void) {
  Speech.stop();
  Speech.speak(sprechbar(t).slice(0, 3900), { language: 'de-DE', rate: 1.0, onDone: danach, onStopped: undefined, onError: () => danach?.() });
}
export const stillsein = () => { void Speech.stop(); };

// ---------------- Server: Gedächtnis und Chats auf allen Geräten ----------------
async function rufen<T>(pfad: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  if (!token) throw new Error('Bitte neu anmelden.');
  const r = await fetch(`${ORIGIN}${pfad}`, { ...init, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers ?? {}) } });
  const j = (await r.json().catch(() => ({}))) as T & { error?: string };
  if (!r.ok) throw new Error(j.error || 'Das hat nicht geklappt.');
  return j;
}
export interface GdEintrag { id: string; text: string; erstellt_at: string }
export interface GdStand { optionen: { gedaechtnis: boolean; sync: boolean }; eintraege: GdEintrag[]; texte: { gedaechtnis: { text: string; version: string }; sync: { text: string; version: string } } }
export const gedaechtnisStand = () => rufen<GdStand>('/api/gedaechtnis');
export const gedaechtnisAktion = (body: Record<string, unknown>) => rufen<Partial<GdStand>>('/api/gedaechtnis', { method: 'POST', body: JSON.stringify(body) });

/** App speichert nur den Verlauf; für die anderen Geräte daraus die Anzeige bauen (Bilder/PDFs bleiben auf dem Gerät) */
function anzeigeAus(verlauf: ChatMessage[]) {
  return verlauf.filter((m) => (m.role === 'assistant' || istFrage(m)) && textVon(m)).map((m) => ({ rolle: m.role === 'user' ? 'u' : 'a', text: textVon(m).replace(/^\[Unterlage wurde[^\]]*\]\s*/, '') }));
}

interface Speicher {
  liste: () => { id: string; titel: string; ts: number }[];
  lade: (id?: string) => ChatMessage[];
  uebernehmen: (c: { id: string; titel: string; ts: number; verlauf: ChatMessage[] }) => void;
}
let syncAn: boolean | null = null;
const timer: Record<string, ReturnType<typeof setTimeout>> = {};
export function syncHochladen(store: Speicher, id: string) {
  if (!syncAn) return;
  clearTimeout(timer[id]);
  timer[id] = setTimeout(() => {
    const meta = store.liste().find((c) => c.id === id); if (!meta) return;
    const verlauf = store.lade(id);
    void rufen('/api/chats', { method: 'PUT', body: JSON.stringify({ id, titel: meta.titel, ts: meta.ts, verlauf, anzeige: anzeigeAus(verlauf) }) }).catch(() => undefined);
  }, 1500);
}
export function syncLoeschen(id: string) { if (syncAn) void rufen(`/api/chats?id=${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => undefined); }
/** Beim Start/Fokus: neuere Chats vom Server holen, neuere eigene hochladen. Liefert true, wenn sich etwas geändert hat. */
export async function syncAbgleichen(store: Speicher): Promise<boolean> {
  try {
    const j = await rufen<{ sync: boolean; chats: { id: string; titel: string; ts: number }[] }>('/api/chats');
    syncAn = !!j.sync;
    if (!j.sync) return false;
    const lokal = new Map(store.liste().map((c) => [c.id, c]));
    let neu = false;
    for (const c of j.chats.filter((s) => !lokal.has(s.id) || lokal.get(s.id)!.ts < s.ts).slice(0, 20)) {
      const x = await rufen<{ chat: { id: string; titel: string; ts: number; verlauf: ChatMessage[] } }>(`/api/chats?id=${encodeURIComponent(c.id)}`).catch(() => null);
      if (x?.chat) { store.uebernehmen(x.chat); neu = true; }
    }
    const server = new Map(j.chats.map((c) => [c.id, c.ts]));
    for (const c of store.liste()) if ((server.get(c.id) ?? 0) < c.ts) syncHochladen(store, c.id);
    return neu;
  } catch { return false; }
}
export const syncSetzen = (an: boolean) => { syncAn = an; };
