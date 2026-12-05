import { createServiceClient } from '@/lib/supabase';
import { BUCKET } from '@/lib/leserunde/daten';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const BUECHER = ['die-rueckkehr', 'das-ganze', 'die-linie', 'sonstiges'];

async function pruefen(key: string | null) {
  const db = createServiceClient();
  const { data: soll } = await db.rpc('spb_geheimnis', { p_name: 'leserunde_upload_key' });
  return soll && key === soll ? db : null;
}

function sauber(name: string) {
  return name.normalize('NFKD').replace(/[^\w.\- ]+/g, '').replace(/\s+/g, '_').slice(0, 120) || 'datei';
}

/** Liste der schon hochgeladenen Dateien je Buch. */
export async function GET(req: Request) {
  const u = new URL(req.url);
  const db = await pruefen(u.searchParams.get('key'));
  if (!db) return Response.json({ fehler: 'nicht erlaubt' }, { status: 401 });
  if (u.searchParams.get('info')) return Response.json({ info: await mp3Infos(db) });
  const liste: Record<string, { name: string; groesse: number }[]> = {};
  for (const b of BUECHER) {
    const { data } = await db.storage.from(BUCKET).list(`eingang/${b}`, { limit: 500, sortBy: { column: 'name', order: 'asc' } });
    liste[b] = (data ?? []).filter((f) => f.id).map((f) => ({ name: f.name, groesse: Number(f.metadata?.size ?? 0) }));
  }
  return Response.json({ liste });
}

/** Gibt eine signierte Upload-Adresse zurück; die Datei geht direkt vom Handy in den Speicher. */
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const db = await pruefen(body.key ?? null);
  if (!db) return Response.json({ fehler: 'nicht erlaubt' }, { status: 401 });
  const buch = BUECHER.includes(body.buch) ? body.buch : 'sonstiges';
  const pfad = `eingang/${buch}/${sauber(String(body.name ?? 'datei'))}`;
  const { data, error } = await db.storage.from(BUCKET).createSignedUploadUrl(pfad, { upsert: true });
  if (error || !data) return Response.json({ fehler: error?.message ?? 'Fehler' }, { status: 500 });
  return Response.json({ url: data.signedUrl, pfad });
}

/** Liest die ersten Bytes jeder hochgeladenen MP3 und schätzt Bitrate und Dauer (für die Zuordnung zu Kapiteln). */
async function mp3Infos(db: NonNullable<Awaited<ReturnType<typeof pruefen>>>) {
  const KBPS1 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const KBPS2 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];
  const RATES: Record<number, number[]> = { 3: [44100, 48000, 32000], 2: [22050, 24000, 16000], 0: [11025, 12000, 8000] };
  const aus: Record<string, unknown>[] = [];
  for (const b of BUECHER) {
    const { data } = await db.storage.from(BUCKET).list(`eingang/${b}`, { limit: 500, sortBy: { column: 'name', order: 'asc' } });
    for (const f of (data ?? []).filter((x) => x.id)) {
      const pfad = `eingang/${b}/${f.name}`;
      const groesse = Number(f.metadata?.size ?? 0);
      const { data: s } = await db.storage.from(BUCKET).createSignedUrl(pfad, 120);
      if (!s) continue;
      const r = await fetch(s.signedUrl, { headers: { Range: 'bytes=0-131071' } });
      const buf = new Uint8Array(await r.arrayBuffer());
      let i = 0;
      if (buf[0] === 0x49 && buf[1] === 0x44 && buf[2] === 0x33) i = 10 + ((buf[6] << 21) | (buf[7] << 14) | (buf[8] << 7) | buf[9]);
      let info: Record<string, unknown> = { pfad, groesse };
      for (; i < buf.length - 4; i++) {
        if (buf[i] !== 0xff || (buf[i + 1] & 0xe0) !== 0xe0) continue;
        const ver = (buf[i + 1] >> 3) & 3, layer = (buf[i + 1] >> 1) & 3, bi = buf[i + 2] >> 4, si = (buf[i + 2] >> 2) & 3;
        if (ver === 1 || layer !== 1 || bi === 0 || bi === 15 || si === 3) continue;
        const kbps = (ver === 3 ? KBPS1 : KBPS2)[bi];
        const hz = RATES[ver][si];
        const kanal = (buf[i + 3] >> 6) === 3 ? 'mono' : 'stereo';
        const txt = new TextDecoder('latin1').decode(buf.slice(i, i + 200));
        const vbr = txt.includes('Xing') || txt.includes('VBRI');
        let frames: number | null = null;
        const xi = txt.indexOf('Xing') >= 0 ? txt.indexOf('Xing') : txt.indexOf('Info');
        if (xi >= 0 && (buf[i + xi + 7] & 1)) frames = (buf[i + xi + 8] << 24) | (buf[i + xi + 9] << 16) | (buf[i + xi + 10] << 8) | buf[i + xi + 11];
        const spf = ver === 3 ? 1152 : 576;
        info = { ...info, kbps, hz, kanal, vbr, sekunden_cbr: Math.round((groesse * 8) / (kbps * 1000)), sekunden_xing: frames ? Math.round((frames * spf) / hz) : null };
        break;
      }
      aus.push(info);
    }
  }
  return aus;
}
