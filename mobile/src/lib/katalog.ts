// Regal-Details (Klappentext, Leseprobe, Hörprobe, Kauf) aus selfpublishbot.de/regal/katalog.json
// und Sterne/Rezensionen über denselben öffentlichen Lesezugang wie die Website (Schreiben nur über spb_rate).
import * as Crypto from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { ORIGIN } from './config';

export interface Absatz { h: boolean; t: string }
export interface KatalogBuch {
  id: string; titel: string; unter: string; autor: string; genre: string; alter: number | null;
  klappentext: string[]; worum: string[]; leseprobe: Absatz[];
  hoerprobe: { url: string; titel: string; laenge: string } | null;
  kauf: { produkt: string; preis: string; lieferbar: boolean } | null;
}
export interface Rezension { stars: number; review: string | null; reviewer_name: string | null; created_at: string }

let cache: KatalogBuch[] | null = null;
export async function katalog(): Promise<KatalogBuch[]> {
  if (cache) return cache;
  const r = await fetch(`${ORIGIN}/regal/katalog.json`);
  if (!r.ok) throw new Error('Das Regal ist gerade nicht erreichbar.');
  cache = ((await r.json()) as { buecher: KatalogBuch[] }).buecher;
  return cache;
}
export async function katalogBuch(id: string): Promise<KatalogBuch | null> {
  return (await katalog()).find((b) => b.id === id) ?? null;
}

const SB = 'https://rfldzzgeikcntmhvwjwk.supabase.co/rest/v1/';
const KEY = 'sb_publishable_yztsoo_gSmwHJffGR_Jjsg_EJxGSx-3';
const H = { apikey: KEY, Authorization: `Bearer ${KEY}`, 'Content-Type': 'application/json' };

async function voter(): Promise<string> {
  let v = await SecureStore.getItemAsync('spb_voter');
  if (!v) { v = Crypto.randomUUID(); await SecureStore.setItemAsync('spb_voter', v); }
  return v;
}
export async function meineStimme(id: string): Promise<number> {
  return Number((await SecureStore.getItemAsync(`spb_vote_${id}`)) ?? 0) || 0;
}
export async function rezensionen(id: string): Promise<Rezension[]> {
  const r = await fetch(`${SB}spb_reviews?book_id=eq.${encodeURIComponent(id)}&select=*&order=created_at.desc&limit=30`, { headers: H });
  return r.ok ? ((await r.json()) as Rezension[]) : [];
}
export async function bewerten(id: string, sterne: number, text: string, name: string): Promise<void> {
  const r = await fetch(`${SB}rpc/spb_rate`, {
    method: 'POST', headers: H,
    body: JSON.stringify({ p_book: id, p_voter: await voter(), p_stars: sterne, p_review: text.trim() || null, p_name: name.trim() || null }),
  });
  if (!r.ok) {
    const j = (await r.json().catch(() => ({}))) as { message?: string };
    throw new Error(j.message ?? 'Die Bewertung hat nicht geklappt.');
  }
  await SecureStore.setItemAsync(`spb_vote_${id}`, String(sterne));
}
