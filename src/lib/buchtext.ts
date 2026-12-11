// Nur serverseitig: Text eines Buchs als Kapitel – aus dem Schreib-Chat (spb_kapitel) oder aus der Werkstatt (Abschnitte).
import type { SupabaseClient } from '@supabase/supabase-js';
import { kapitelLaden } from './buecher';

export interface TextKapitel { nr: number; titel: string | null; text: string }

export async function buchKapitel(db: SupabaseClient, buchId: string): Promise<TextKapitel[]> {
  const k = (await kapitelLaden(db, buchId)).filter((x) => x.text.trim());
  if (k.length) return k.map((x) => ({ nr: x.nr, titel: x.titel, text: x.text }));
  const { data } = await db.from('spb_abschnitte').select('kapitel_nr, kapitel_titel, pos, original').eq('buch_id', buchId).neq('status', 'archiviert').order('kapitel_nr').order('pos');
  const out = new Map<number, TextKapitel>();
  for (const a of (data ?? []) as { kapitel_nr: number; kapitel_titel: string | null; original: string }[]) {
    const e = out.get(a.kapitel_nr) ?? { nr: a.kapitel_nr, titel: a.kapitel_titel, text: '' };
    e.text += (e.text ? '\n\n' : '') + a.original;
    out.set(a.kapitel_nr, e);
  }
  return [...out.values()];
}

/** Leseprobe: vom Anfang bis etwa 10 % des Buchs, mindestens das erste Kapitel-Stück, höchstens ~15.000 Zeichen, am Absatz geschnitten. */
export function leseprobe(kapitel: TextKapitel[], max = 15_000): string {
  const gesamt = kapitel.reduce((s, k) => s + k.text.length, 0);
  const ziel = Math.min(max, Math.max(3000, Math.round(gesamt * 0.1)));
  let out = '';
  for (const k of kapitel) {
    const kopf = `## ${k.titel || `Kapitel ${k.nr}`}\n\n`;
    if (out.length + kopf.length >= ziel) break;
    out += kopf;
    for (const absatz of k.text.split(/\n{2,}/)) {
      if (out.length + absatz.length > ziel && out.length > 1500) return out.trim() + '\n\n…';
      out += absatz.trim() + '\n\n';
    }
  }
  return out.trim();
}

/** Stichprobe über das ganze Buch für die KI (Anfang, Mitte, Ende), begrenzt. */
export function textProbe(kapitel: TextKapitel[], max = 24_000): string {
  const voll = kapitel.map((k) => `## ${k.titel || `Kapitel ${k.nr}`}\n${k.text}`).join('\n\n');
  if (voll.length <= max) return voll;
  const t = Math.floor(max / 3);
  const mitte = Math.floor(voll.length / 2 - t / 2);
  return `${voll.slice(0, t)}\n\n[…]\n\n${voll.slice(mitte, mitte + t)}\n\n[…]\n\n${voll.slice(-t)}`;
}
