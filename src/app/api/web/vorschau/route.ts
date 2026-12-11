import { createServiceClient } from '@/lib/supabase';
import { eigenesBuch } from '@/lib/buecher';
import { buchKapitel } from '@/lib/buchtext';
import { innenteil } from '@/lib/druck/satz';
import { json, nutzerAusAnfrage } from '@/lib/web-nutzer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const SIEGEL: Record<string, string> = { eigene_worte: 'Eigene Worte · KI als Hilfsmittel', selbst_erzaehlt: 'Selbst erzählt', mit_ki: 'Eigene Geschichte · mit KI erzählt', ki_erzaehlt: 'KI-erzählt' };

/** ?buch=<id> → Satz-Vorschau des Innenteils als PDF (A5, wie gedruckt) */
export async function GET(req: Request) {
  const u = await nutzerAusAnfrage(req);
  if (!u) return json(401, { error: 'Bitte anmelden.' });
  const db = createServiceClient();
  try {
    const buch = await eigenesBuch(db, u.id, new URL(req.url).searchParams.get('buch') ?? '');
    const kapitel = await buchKapitel(db, buch.id);
    if (!kapitel.length) return json(400, { error: 'Das Buch hat noch keinen Text.' });
    const { pdf, seiten } = await innenteil({ titel: buch.titel, autor: buch.autor, siegel: buch.siegel ? SIEGEL[buch.siegel] ?? null : null, kapitel });
    return new Response(Buffer.from(pdf), { headers: { 'Content-Type': 'application/pdf', 'Content-Disposition': 'inline; filename="buchvorschau.pdf"', 'X-Seiten': String(seiten), 'Cache-Control': 'no-store' } });
  } catch (e) { return json(400, { error: e instanceof Error ? e.message : 'Vorschau fehlgeschlagen' }); }
}
