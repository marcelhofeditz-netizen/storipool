import { fetch as expoFetch } from 'expo/fetch';
import { accessToken, signOut } from './auth';
import { ORIGIN } from './config';
import type { Buch, ChatMessage, KontoInfo, RegalBuch } from './types';

export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message); }
}

export async function call<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = await accessToken();
  if (!token) throw new ApiError('Bitte neu anmelden.', 401);
  let res: Response;
  try {
    res = await fetch(`${ORIGIN}${path}`, {
      ...init,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
    });
  } catch {
    throw new ApiError('Keine Verbindung – bitte Internet prüfen.', 0);
  }
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (res.status === 401) { await signOut(); throw new ApiError('Bitte neu anmelden.', 401); }
  if (!res.ok) throw new ApiError(body.error ?? 'Da ist etwas schiefgelaufen.', res.status);
  return body;
}

export interface ChatAntwort { neu: ChatMessage[]; antwort: string; links: string[]; vorschlaege?: string[] }
export const chat = (messages: ChatMessage[]) => call<ChatAntwort>('/api/app/chat', { method: 'POST', body: JSON.stringify({ messages }) });

// Streaming wie bei Claude (Marcel 13.12.2026): Text kommt Stück für Stück, dazu welches Werkzeug gerade läuft.
// expo/fetch kann den Antwortstrom lesen (das normale fetch in React Native nicht).
export type ChatEreignis = { t: 'text'; x: string } | { t: 'runde' } | { t: 'werkzeug'; name: string; titel: string };
export class Abbruch extends Error { constructor() { super('abgebrochen'); } }
export async function chatStream(messages: ChatMessage[], onEreignis: (e: ChatEreignis) => void, signal?: AbortSignal): Promise<ChatAntwort> {
  const token = await accessToken();
  if (!token) throw new ApiError('Bitte neu anmelden.', 401);
  let res: Awaited<ReturnType<typeof expoFetch>>;
  try {
    res = await expoFetch(`${ORIGIN}/api/app/chat`, {
      method: 'POST', signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ messages, stream: true }),
    });
  } catch {
    if (signal?.aborted) throw new Abbruch();
    throw new ApiError('Keine Verbindung – bitte Internet prüfen.', 0);
  }
  if (res.status === 401) { await signOut(); throw new ApiError('Bitte neu anmelden.', 401); }
  if (!(res.headers.get('content-type') ?? '').includes('ndjson') || !res.body) {
    const body = (await res.json().catch(() => ({}))) as ChatAntwort & { error?: string };
    if (!res.ok) throw new ApiError(body.error ?? 'Da ist etwas schiefgelaufen.', res.status);
    return body;
  }
  const leser = res.body.getReader();
  const dec = new TextDecoder();
  let puffer = '';
  let ende: ChatAntwort | null = null;
  let fehler: string | null = null;
  const zeile = (z: string) => {
    if (!z.trim()) return;
    let e: { t?: string; error?: string } & Record<string, unknown>;
    try { e = JSON.parse(z); } catch { return; }
    if (e.t === 'ende') ende = e as unknown as ChatAntwort;
    else if (e.t === 'fehler') fehler = e.error ?? 'Da ist etwas schiefgelaufen.';
    else if (e.t === 'text' || e.t === 'runde' || e.t === 'werkzeug') onEreignis(e as ChatEreignis);
  };
  try {
    for (;;) {
      const { done, value } = await leser.read();
      if (done) break;
      puffer += dec.decode(value, { stream: true });
      const teile = puffer.split('\n');
      puffer = teile.pop() ?? '';
      teile.forEach(zeile);
    }
    zeile(puffer + dec.decode());
  } catch {
    if (signal?.aborted) throw new Abbruch();
    throw new ApiError('Keine Verbindung – bitte Internet prüfen.', 0);
  }
  if (fehler) throw new ApiError(fehler, 502);
  if (!ende) throw new ApiError('Keine Verbindung – bitte Internet prüfen.', 0);
  return ende;
}

/** Daumen hoch/runter – nur die Bewertung, nie Inhalte */
export const bewerten = (bewertung: 'gut' | 'schlecht') => {
  void fetch(`${ORIGIN}/api/feedback`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ bewertung, quelle: 'app' }) }).catch(() => undefined);
};
export interface FotoMoment { datum: string | null; szene: string | null }
export const fotos = (bilder: { daten: string; datum: string | null }[]) => call<{ momente: FotoMoment[]; text: string }>('/api/fotos', { method: 'POST', body: JSON.stringify({ bilder }) });
export const buecher = () => call<{ buecher: Buch[] }>('/api/web/buecher');
export const konto = () => call<KontoInfo>('/api/web/konto');
export const kontoLoeschen = () => call<{ geloescht: boolean }>('/api/web/konto', { method: 'DELETE', body: JSON.stringify({ bestaetigt: true }) });

// Öffentliches Regal (Sterne-Statistik, ohne Anmeldung – derselbe Lesezugang wie die Website).
const SB = 'https://rfldzzgeikcntmhvwjwk.supabase.co/rest/v1/';
const KEY = 'sb_publishable_yztsoo_gSmwHJffGR_Jjsg_EJxGSx-3';
export async function regal(): Promise<RegalBuch[]> {
  const r = await fetch(`${SB}spb_book_stats?select=*&order=score.desc`, { headers: { apikey: KEY, Authorization: `Bearer ${KEY}` } });
  if (!r.ok) throw new ApiError('Das Regal ist gerade nicht erreichbar.', r.status);
  return (await r.json()) as RegalBuch[];
}
export const melden = (book_id: string, grund: string) => call<{ gemeldet: boolean }>('/api/web/melden', { method: 'POST', body: JSON.stringify({ book_id, grund }) });

// Weg-Leiste (Marcel 14.12.2026): Ziel, Schritte und Stand vom Server
export const wegLaden = () => call<{ weg: import('./weg').WegKonfig; arten: string[] }>('/api/weg');
