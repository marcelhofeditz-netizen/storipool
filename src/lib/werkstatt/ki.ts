// Nur serverseitig: einzelner Modellaufruf ohne Werkzeuge, strukturierte JSON-Antwort, Verbrauch wird gebucht.
import type { SupabaseClient } from '@supabase/supabase-js';
import { getVercelOidcToken } from '@vercel/oidc';
import { GATEWAY_MODEL } from '../chat-lauf';
import { verbrauchBuchen } from './verbrauch';

export const WERKSTATT_MODELL = process.env.SELFPUBLISHBOT_WERKSTATT_MODEL || 'claude-sonnet-4-5';

/** JSON aus einer Modellantwort lösen (auch wenn das Modell Text drumherum schreibt) */
export function jsonAusText(t: string): unknown {
  const s = t.indexOf('{');
  const e = t.lastIndexOf('}');
  if (s < 0 || e <= s) throw new Error('Keine strukturierte Antwort');
  return JSON.parse(t.slice(s, e + 1));
}

export async function kiJson(db: SupabaseClient, o: { userId: string; buchId: string; funktion: string; system: string; user: string; maxTokens?: number }) {
  const direkt = !!process.env.ANTHROPIC_API_KEY;
  const key = direkt ? process.env.ANTHROPIC_API_KEY! : (process.env.AI_GATEWAY_API_KEY || await getVercelOidcToken());
  const modell = direkt ? WERKSTATT_MODELL : GATEWAY_MODEL();
  let ok = false;
  let usage = { input_tokens: 0, output_tokens: 0 };
  try {
    for (let versuch = 0; versuch < 2; versuch++) {
      const res = await fetch(direkt ? 'https://api.anthropic.com/v1/messages' : 'https://ai-gateway.vercel.sh/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', ...(direkt ? {} : { authorization: `Bearer ${key}` }) },
        body: JSON.stringify({ model: modell, max_tokens: o.maxTokens ?? 4000, temperature: 0.2, system: o.system, messages: [{ role: 'user', content: o.user }] }),
      });
      if (res.status === 429 || res.status === 529) { await new Promise((r) => setTimeout(r, 1500)); continue; }
      if (!res.ok) throw new Error('Die KI ist gerade nicht erreichbar – nichts wurde verändert.');
      const j = (await res.json()) as { content: { type: string; text?: string }[]; usage?: { input_tokens: number; output_tokens: number } };
      usage = { input_tokens: j.usage?.input_tokens ?? 0, output_tokens: j.usage?.output_tokens ?? 0 };
      const text = j.content.filter((b) => b.type === 'text').map((b) => b.text).join('');
      const daten = jsonAusText(text);
      ok = true;
      return { daten, modell };
    }
    throw new Error('Die KI ist gerade ausgelastet – bitte gleich nochmal. Nichts wurde verändert.');
  } finally {
    await verbrauchBuchen(db, { user_id: o.userId, buch_id: o.buchId, funktion: o.funktion, anbieter: direkt ? 'anthropic' : 'vercel-gateway', modell, art: 'llm', ...usage, ok });
  }
}
