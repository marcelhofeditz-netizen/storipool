// Demo-Manuskript für das App-Prüfkonto (Apple/Google): ohne eigenes Manuskript wäre die Werkstatt dort leer.
// Eigener Text, frei von Rechten Dritter. Wird nur für das Konto aus SELFPUBLISHBOT_REVIEW_LOGIN angelegt.
import type { SupabaseClient } from '@supabase/supabase-js';
import { buchAnlegen } from '../buecher';
import { reviewZugang } from '../review-login';
import { manuskriptImportieren } from './daten';
import { DEMO } from './demo-text';



/** Legt für das Prüfkonto einmalig ein Demo-Manuskript an. Gibt true zurück, wenn neu angelegt. */
export async function demoFuerPruefer(db: SupabaseClient, nutzer: { id: string; email: string | null }): Promise<boolean> {
  if (!nutzer.email || !reviewZugang(nutzer.email, null, process.env.SELFPUBLISHBOT_REVIEW_LOGIN).istReview) return false;
  const buch = await buchAnlegen(db, nutzer.id, { titel: 'Demo: Lenas erstes Buch', autor: 'Prüfkonto', genre: 'roman', email: nutzer.email });
  await manuskriptImportieren(db, nutzer.id, buch.id, { text: DEMO, modus: 'neu', quelle: 'demo-pruefkonto' });
  return true;
}
