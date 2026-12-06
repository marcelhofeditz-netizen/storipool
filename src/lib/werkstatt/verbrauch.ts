// Nur serverseitig: Usage Metering mit versionierten Providerpreisen. Kosten in Euro-Cent (kalkuliert).
import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Preistabelle – Version bei jeder Änderung hochzählen, alte Zeilen behalten ihre Version.
 * Stand: Schätzwerte für die Pilotphase, gegen echte Rechnungen abgleichen (KNOWN: nicht geprüft).
 */
export const PREISE = {
  version: '2026-12-06-schaetzung',
  usd_eur: 0.92,
  llm: { input_usd_mtok: 3, output_usd_mtok: 15 },        // Claude Sonnet über Anthropic/Gateway
  stt: { usd_stunde: 0.4 },                                 // ElevenLabs Scribe (Schätzung)
  tts: { usd_mio_zeichen: 60 },                             // ElevenLabs/Gemini Vorlesen (Schätzung)
} as const;

export function kostenCent(e: { input_tokens?: number; output_tokens?: number; minuten?: number; zeichen?: number; art: 'llm' | 'stt' | 'tts' }): number {
  const usd = e.art === 'llm'
    ? ((e.input_tokens ?? 0) * PREISE.llm.input_usd_mtok + (e.output_tokens ?? 0) * PREISE.llm.output_usd_mtok) / 1e6
    : e.art === 'stt' ? ((e.minuten ?? 0) / 60) * PREISE.stt.usd_stunde
    : ((e.zeichen ?? 0) / 1e6) * PREISE.tts.usd_mio_zeichen;
  return Math.round(usd * PREISE.usd_eur * 100 * 1000) / 1000;
}

export async function verbrauchBuchen(db: SupabaseClient, v: {
  user_id: string; buch_id?: string | null; funktion: string; anbieter: string; modell?: string | null; art: 'llm' | 'stt' | 'tts';
  input_tokens?: number; output_tokens?: number; minuten?: number; zeichen?: number; ok?: boolean; schluessel?: string;
}) {
  try {
    const { art, ...rest } = v;
    await db.from('spb_verbrauch').upsert({ ...rest, ok: v.ok ?? true, kosten_cent: kostenCent({ ...v, art }), preis_version: PREISE.version },
      v.schluessel ? { onConflict: 'schluessel', ignoreDuplicates: true } : undefined);
  } catch { /* Metering darf nie die Arbeit blockieren */ }
}

/** Kosten je Buch für die Übersicht */
export async function kostenBuch(db: SupabaseClient, userId: string, buchId: string) {
  const { data } = await db.from('spb_verbrauch').select('funktion, kosten_cent, minuten, input_tokens, output_tokens').eq('user_id', userId).eq('buch_id', buchId);
  const z = (data ?? []) as { funktion: string; kosten_cent: number; minuten: number; input_tokens: number; output_tokens: number }[];
  const je: Record<string, number> = {};
  for (const r of z) je[r.funktion] = (je[r.funktion] ?? 0) + Number(r.kosten_cent);
  return { gesamt_cent: Math.round(z.reduce((s, r) => s + Number(r.kosten_cent), 0) * 100) / 100, je_funktion: je, preis_version: PREISE.version };
}
