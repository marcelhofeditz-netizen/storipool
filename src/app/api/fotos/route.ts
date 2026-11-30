import { nutzerAusAnfrage, json } from '@/lib/web-nutzer';
import { beschreiben, momenteText, type FotoMoment } from '@/lib/bildbeschreibung';
import { rateLimit } from '@/lib/http';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

const MAX_BILDER = 10;          // je Anfrage (Client schickt größere Auswahl in Paketen)
const MAX_BYTES = 400_000;      // je Bild (Base64), Client verkleinert auf ~1024 px

/**
 * Eigene Fotos → Momente (Datum + Szenenbeschreibung). Für Web-App (Cookie) und App (Bearer).
 * Die Bilder werden nur für diese Anfrage an die KI gegeben und nirgends gespeichert.
 */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte zuerst anmelden.', login_noetig: true });
  if (!rateLimit(`fotos:${u.id}`, 12, 10 * 60_000)) return json(429, { error: 'Zu viele Fotos auf einmal – bitte kurz warten.' });
  let body: { bilder?: { daten?: unknown; datum?: unknown }[]; zusammenfassen?: boolean };
  try { body = await req.json(); } catch { return json(400, { error: 'Ungültige Anfrage.' }); }
  const roh = Array.isArray(body.bilder) ? body.bilder.slice(0, MAX_BILDER) : [];
  const bilder = roh.map((b, i) => {
    const d = typeof b.daten === 'string' ? b.daten.replace(/^data:image\/jpeg;base64,/, '') : '';
    const datum = typeof b.datum === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(b.datum) ? b.datum : null;
    return d && d.length <= MAX_BYTES && /^[A-Za-z0-9+/=]+$/.test(d) ? { i: i + 1, jpegBase64: d, datum } : null;
  }).filter((x): x is { i: number; jpegBase64: string; datum: string | null } => !!x);
  if (!bilder.length) return json(400, { error: 'Keine lesbaren Fotos (JPEG, max. 1024 px).' });
  const sz = await beschreiben(bilder.map(({ i, jpegBase64 }) => ({ i, jpegBase64 })));
  const momente: FotoMoment[] = bilder.map((b) => ({ datum: b.datum, szene: sz[b.i] ?? null }));
  return json(200, { momente, text: momenteText(momente) });
}
