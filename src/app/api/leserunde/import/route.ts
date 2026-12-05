import { createDecipheriv } from 'node:crypto';
import { gunzipSync } from 'node:zlib';
import { createServiceClient } from '@/lib/supabase';
import { teileText } from '@/lib/leserunde/tts';
import dieLinie from '@/lib/leserunde/pakete/die-linie';
import dieRueckkehr from '@/lib/leserunde/pakete/die-rueckkehr';
import dasGanze from '@/lib/leserunde/pakete/das-ganze';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

// Manuskripte liegen verschlüsselt im Repo (öffentlich auf GitHub); der Schlüssel steht nur im Vault.
const PAKETE: Record<string, string> = { 'die-linie': dieLinie, 'die-rueckkehr': dieRueckkehr, 'das-ganze': dasGanze };

type Paket = {
  runde: { token: string; admin_token: string; buch: string; titel: string; untertitel?: string; autor?: string; fassung: string; hinweis?: string };
  kapitel: { nr: number; titel: string; teil: string | null; text: string }[];
  ohne_tts?: boolean;
};

function entschluesseln(b64: string, keyHex: string): Paket {
  const raw = Buffer.from(b64, 'base64');
  const iv = raw.subarray(0, 12);
  const tag = raw.subarray(raw.length - 16);
  const ct = raw.subarray(12, raw.length - 16);
  const d = createDecipheriv('aes-256-gcm', Buffer.from(keyHex, 'hex'), iv);
  d.setAuthTag(tag);
  return JSON.parse(gunzipSync(Buffer.concat([d.update(ct), d.final()])).toString('utf8'));
}

/** Leserunde aus einem verschlüsselten Paket anlegen bzw. aktualisieren und Hörbuch-Jobs einplanen. */
export async function GET(req: Request) {
  const db = createServiceClient();
  const url = new URL(req.url);
  const { data: soll } = await db.rpc('spb_geheimnis', { p_name: 'leserunde_job_key' });
  if (!soll || url.searchParams.get('key') !== soll) return new Response('nicht erlaubt', { status: 401 });
  const name = url.searchParams.get('paket') ?? '';
  const b64 = PAKETE[name];
  if (!b64) return Response.json({ error: 'Paket unbekannt' }, { status: 404 });
  const { data: key } = await db.rpc('spb_geheimnis', { p_name: 'leserunde_import_key' });
  if (!key) return Response.json({ error: 'Schlüssel fehlt' }, { status: 500 });
  const p = entschluesseln(b64, key as string);

  const { data: r, error } = await db.from('spb_lr_runden').upsert(p.runde, { onConflict: 'token' }).select('id').single();
  if (error || !r) return Response.json({ error: error?.message }, { status: 500 });
  const rundeId = (r as { id: string }).id;
  const tts = url.searchParams.get('tts') === '1' || (!p.ohne_tts && url.searchParams.get('tts') !== '0');
  // Diese Kapitel bekommen keine Sprachfassung (z. B. Quellenverzeichnis)
  const ohneAudio = new Set((url.searchParams.get('ohne') ?? '').split(',').map((s) => s.trim()).filter(Boolean));

  let jobs = 0;
  for (const k of p.kapitel) {
    await db.from('spb_lr_kapitel').upsert(
      { runde_id: rundeId, nr: k.nr, titel: k.titel, teil: k.teil, text: k.text, ...(tts ? { audio_status: 'offen', audio_pfad: null } : {}) },
      { onConflict: 'runde_id,nr' },
    );
    if (!tts || ohneAudio.has(k.titel)) {
      if (tts) await db.from('spb_lr_kapitel').update({ audio_status: 'keins' }).eq('runde_id', rundeId).eq('nr', k.nr);
      continue;
    }
    await db.from('spb_lr_tts_jobs').delete().eq('runde_id', rundeId).eq('kapitel_nr', k.nr);
    const sprechtitel = k.titel.replace(/:\s*/, '. ') + '.';
    // Zwischenüberschriften ohne „##“, Trenner nicht vorlesen
    const sprechtext = k.text.replace(/^##\s*(.+?)([.?!:]?)$/gm, (_m, a: string, b: string) => a + (b || '.')).replace(/^\*\s\*\s\*$/gm, '');
    const teile = teileText(`${sprechtitel}\n\n${sprechtext}`);
    const rows = teile.map((text, i) => ({ runde_id: rundeId, kapitel_nr: k.nr, teil_nr: i + 1, text }));
    const { error: e2 } = await db.from('spb_lr_tts_jobs').insert(rows);
    if (e2) return Response.json({ error: e2.message, kapitel: k.nr }, { status: 500 });
    jobs += rows.length;
  }
  return Response.json({ runde: rundeId, kapitel: p.kapitel.length, jobs });
}
