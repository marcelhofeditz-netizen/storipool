import { createServiceClient } from '@/lib/supabase';
import { buchAnlegen } from '@/lib/buecher';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';
import { dateiZuText } from '@/lib/werkstatt/dateien';
import { manuskriptImportieren } from '@/lib/werkstatt/daten';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 120;

/** Manuskript hochladen (multipart: datei, buch_id ODER titel+autor+genre, verlagsmodus, modus) */
export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  try {
    const form = await req.formData();
    const datei = form.get('datei');
    if (!(datei instanceof File)) return json(400, { error: 'Datei fehlt' });
    const { text, hinweise } = await dateiZuText(new Uint8Array(await datei.arrayBuffer()), datei.name);
    const db = createServiceClient();
    let buchId = String(form.get('buch_id') ?? '');
    if (!buchId) {
      const titel = String(form.get('titel') ?? '').trim() || datei.name.replace(/\.[^.]+$/, '');
      const autor = String(form.get('autor') ?? '').trim() || (u.email ?? 'Autor');
      const genre = String(form.get('genre') ?? 'sachbuch');
      buchId = (await buchAnlegen(db, u.id, { titel: titel.slice(0, 200), autor: autor.slice(0, 120), genre, email: u.email })).id;
    }
    const r = await manuskriptImportieren(db, u.id, buchId, {
      text, modus: form.get('modus') === 'anhaengen' ? 'anhaengen' : 'neu', quelle: datei.name.slice(0, 200), verlagsmodus: form.get('verlagsmodus') === 'true',
    });
    return json(200, { buch_id: buchId, ...r, hinweise: [...hinweise, ...r.hinweise] });
  } catch (e) {
    return json(400, { error: e instanceof Error ? e.message : 'Import fehlgeschlagen' });
  }
}
