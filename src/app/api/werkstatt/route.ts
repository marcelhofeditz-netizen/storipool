import { z } from 'zod';
import { createServiceClient } from '@/lib/supabase';
import { meineBuecher } from '@/lib/buecher';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';
import { abschnittLesen, abschnittTeilen, abschnitteZusammenfuehren, werkstattUebersicht } from '@/lib/werkstatt/daten';
import { aufnahmeAbschliessen, aufnahmeLink, aufnahmeStarten, fassungSpeichern, freigeben, interviewFrage, lektoratAusfuehren, pruefen, transkriptionAktiv } from '@/lib/werkstatt/arbeit';
import { kostenBuch } from '@/lib/werkstatt/verbrauch';
import { demoFuerPruefer } from '@/lib/werkstatt/demo';
import { profilLesen, profilSpeichern, profilVorschlagen } from '@/lib/werkstatt/profil';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 300;

/** GET ?buch= Übersicht · ?abschnitt= Abschnitt mit Fassungen · ?aufnahme= Hör-Link · ohne Parameter: Werkstatt-Bücher */
export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const q = new URL(req.url).searchParams;
  const db = createServiceClient();
  try {
    if (q.get('profil')) return json(200, await profilLesen(db, u.id));
    if (q.get('abschnitt')) return json(200, { ...(await abschnittLesen(db, u.id, q.get('abschnitt')!)), transkription: transkriptionAktiv() });
    if (q.get('aufnahme')) return json(200, await aufnahmeLink(db, u.id, q.get('aufnahme')!));
    if (q.get('buch')) return json(200, { ...(await werkstattUebersicht(db, u.id, q.get('buch')!)), kosten: await kostenBuch(db, u.id, q.get('buch')!) });
    let liste = (await meineBuecher(db, u.id)).filter((b) => b.werkstatt);
    if (!liste.length && (await demoFuerPruefer(db, u).catch(() => false))) liste = (await meineBuecher(db, u.id)).filter((b) => b.werkstatt);
    return json(200, { buecher: liste });
  } catch (e) {
    return json(404, { error: e instanceof Error ? e.message : 'Nicht gefunden' });
  }
}

const id = z.string().uuid();
const Aktion = z.discriminatedUnion('aktion', [
  z.object({ aktion: z.literal('aufnahme_start'), abschnitt_id: id, mime: z.string().max(80) }),
  z.object({ aktion: z.literal('aufnahme_fertig'), abschnitt_id: id, pfad: z.string().max(300), mime: z.string().max(80), dauer_s: z.number().min(0).max(14_400).optional() }),
  z.object({ aktion: z.literal('text'), abschnitt_id: id, art: z.enum(['geschrieben', 'korrigiertes_transkript', 'autorenfassung']), text: z.string().min(1).max(60_000), basis_id: id.optional() }),
  z.object({ aktion: z.literal('lektorat'), abschnitt_id: id, stufe: z.number().int().min(1).max(4).optional(), basis_id: id.optional() }),
  z.object({ aktion: z.literal('interview'), abschnitt_id: id, verlauf: z.array(z.object({ frage: z.string().max(800), antwort: z.string().max(20_000) })).max(30) }),
  z.object({ aktion: z.literal('pruefen'), abschnitt_id: id, fassung_id: id }),
  z.object({ aktion: z.literal('freigeben'), abschnitt_id: id, fassung_id: id, bestaetigt: z.literal(true) }),
  z.object({ aktion: z.literal('teilen'), abschnitt_id: id, nach_absatz: z.number().int().min(1) }),
  z.object({ aktion: z.literal('zusammenfuehren'), abschnitt_id: id, zweiter_id: id }),
  z.object({ aktion: z.literal('profil_speichern'), profil: z.unknown(), aus_vorschlag: z.boolean().optional(), buch_id: id.optional() }),
  z.object({ aktion: z.literal('profil_vorschlag'), buch_id: id }),
  z.object({ aktion: z.literal('einstellungen'), buch_id: id, verlagsmodus: z.boolean().optional(), stufe: z.number().int().min(1).max(4).optional(), anforderungen: z.string().max(4000).optional() }),
]);

export async function POST(req: Request) {
  const u = await nutzerAusAnfrage(req, true);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const p = Aktion.safeParse(await req.json().catch(() => null));
  if (!p.success) return json(400, { error: 'Ungültige Anfrage', details: p.error.issues.slice(0, 3).map((i) => i.message) });
  const a = p.data;
  const db = createServiceClient();
  try {
    switch (a.aktion) {
      case 'aufnahme_start': return json(200, await aufnahmeStarten(db, u.id, a.abschnitt_id, a.mime));
      case 'aufnahme_fertig': return json(200, await aufnahmeAbschliessen(db, u.id, a.abschnitt_id, a));
      case 'text': return json(200, await fassungSpeichern(db, u.id, a.abschnitt_id, { art: a.art, text: a.text, basis_id: a.basis_id }));
      case 'lektorat': return json(200, await lektoratAusfuehren(db, u.id, a.abschnitt_id, a));
      case 'interview': return json(200, await interviewFrage(db, u.id, a.abschnitt_id, a.verlauf));
      case 'pruefen': return json(200, await pruefen(db, u.id, a.abschnitt_id, a.fassung_id));
      case 'freigeben': return json(200, await freigeben(db, u.id, a.abschnitt_id, a.fassung_id, a.bestaetigt));
      case 'profil_speichern': return json(200, { profil: await profilSpeichern(db, u.id, a.profil, a.aus_vorschlag === true, a.buch_id ?? null) });
      case 'profil_vorschlag': return json(200, { vorschlag: await profilVorschlagen(db, u.id, a.buch_id), hinweis: 'Vorschlag – erst nach deiner Bestätigung gespeichert.' });
      case 'teilen': return json(200, await abschnittTeilen(db, u.id, a.abschnitt_id, a.nach_absatz));
      case 'zusammenfuehren': return json(200, await abschnitteZusammenfuehren(db, u.id, a.abschnitt_id, a.zweiter_id));
      case 'einstellungen': {
        const { data } = await db.from('spb_buecher').select('id').eq('id', a.buch_id).eq('user_id', u.id).maybeSingle();
        if (!data) return json(404, { error: 'Unbekanntes Buch' });
        const upd = Object.fromEntries(Object.entries({ verlagsmodus: a.verlagsmodus, stufe: a.stufe, anforderungen: a.anforderungen }).filter(([, v]) => v !== undefined));
        await db.from('spb_buecher').update({ ...upd, updated_at: new Date().toISOString() }).eq('id', a.buch_id);
        return json(200, { gespeichert: true });
      }
    }
  } catch (e) {
    return json(400, { error: e instanceof Error ? e.message : 'Fehler' });
  }
}
