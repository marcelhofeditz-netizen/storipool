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

export interface ChatAntwort { neu: ChatMessage[]; antwort: string; links: string[] }
export const chat = (messages: ChatMessage[]) => call<ChatAntwort>('/api/app/chat', { method: 'POST', body: JSON.stringify({ messages }) });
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
