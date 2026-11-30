// Nur serverseitig: kurze Szenenbeschreibungen von Fotos für eine Lebensgeschichte (Claude Vision).
// Keine Personen erkennen, kein Alter/Geschlecht schätzen. Bilder werden nur für diese Anfrage verarbeitet, nie gespeichert.
import { getVercelOidcToken } from '@vercel/oidc';

export type Bild = { i: number; url: string } | { i: number; jpegBase64: string };

export const BESCHREIBUNG_AUFTRAG = 'Beschreibe jedes Bild in einem kurzen deutschen Satz für eine Lebensgeschichte: Ort/Umgebung, Tageszeit oder Jahreszeit, Anlass oder Tätigkeit, Stimmung. Erkenne oder benenne keine Personen und schätze kein Alter, Geschlecht oder andere Merkmale von Menschen – höchstens „eine Person“, „eine Gruppe“. Antworte nur als JSON-Objekt {"1":"…","2":"…"} mit den Bildnummern.';

/** Liest das JSON-Objekt {"1":"…"} aus der Modellantwort (tolerant gegenüber Text drumherum) */
export function beschreibungenLesen(text: string): Record<number, string> {
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) return {};
  try {
    const o = JSON.parse(text.slice(a, b + 1)) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(o).filter(([k, v]) => /^\d+$/.test(k) && typeof v === 'string').map(([k, v]) => [Number(k), String(v).slice(0, 300)]));
  } catch { return {}; }
}

export async function beschreiben(bilder: Bild[]): Promise<Record<number, string>> {
  if (!bilder.length) return {};
  try {
    const direkt = !!process.env.ANTHROPIC_API_KEY;
    const key = direkt ? process.env.ANTHROPIC_API_KEY! : (process.env.AI_GATEWAY_API_KEY || await getVercelOidcToken());
    const content = [
      ...bilder.flatMap((b) => [
        { type: 'text', text: `Bild ${b.i}:` },
        'url' in b ? { type: 'image', source: { type: 'url', url: b.url } } : { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: b.jpegBase64 } },
      ]),
      { type: 'text', text: BESCHREIBUNG_AUFTRAG },
    ];
    const res = await fetch(direkt ? 'https://api.anthropic.com/v1/messages' : 'https://ai-gateway.vercel.sh/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', ...(direkt ? {} : { authorization: `Bearer ${key}` }) },
      body: JSON.stringify({ model: direkt ? (process.env.SELFPUBLISHBOT_APP_MODEL || 'claude-sonnet-5-5') : (process.env.SELFPUBLISHBOT_GATEWAY_MODEL || 'anthropic/claude-sonnet-4.5'), max_tokens: 2000, messages: [{ role: 'user', content }] }),
      signal: AbortSignal.timeout(90000),
    });
    if (!res.ok) { console.error('[bildbeschreibung]', res.status); return {}; }
    const j = (await res.json()) as { content?: { type: string; text?: string }[] };
    return beschreibungenLesen(j.content?.find((c) => c.type === 'text')?.text ?? '');
  } catch (e) { console.error('[bildbeschreibung]', e instanceof Error ? e.message : e); return {}; }
}

export interface FotoMoment { datum: string | null; szene: string | null }

/** Text für den Chat: Momente aus eigenen Fotos (älteste zuerst) – geht als Nachricht des Nutzers an den Bot */
export function momenteText(m: FotoMoment[]): string {
  const zeilen = m.map((x, i) => `${i + 1}. ${x.datum ? x.datum.split('-').reverse().join('.') : 'ohne Datum'} – ${x.szene ?? 'nicht erkennbar'}`);
  return `Ich habe ${m.length} eigene Fotos hinzugefügt. Hier sind sie als Momente (älteste zuerst, Beschreibung von der KI):\n${zeilen.join('\n')}\n\nBau daraus bitte einen Zeitstrahl, schlag Kapitel vor und frag mich zu den Momenten.`;
}
