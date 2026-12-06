// Demo-Manuskript für das App-Prüfkonto (Apple/Google): ohne eigenes Manuskript wäre die Werkstatt dort leer.
// Eigener Text, frei von Rechten Dritter. Wird nur für das Konto aus SELFPUBLISHBOT_REVIEW_LOGIN angelegt.
import type { SupabaseClient } from '@supabase/supabase-js';
import { buchAnlegen } from '../buecher';
import { reviewZugang } from '../review-login';
import { manuskriptImportieren } from './daten';

const DEMO = `# Kapitel 1: Der erste Satz

Jedes Buch beginnt mit einem Satz, der zu groß wirkt. Man schreibt ihn hin, streicht ihn wieder und schreibt ihn noch einmal, nur ein wenig kleiner. Irgendwann bleibt er stehen, nicht weil er perfekt ist, sondern weil man weiterwill.

Lena hatte zwölf Jahre lang Geschichten erzählt, beim Abendessen, auf langen Autofahrten, am Telefon mit ihrer Schwester. Aufgeschrieben hatte sie keine davon. Es fehlte nie an Erinnerungen, es fehlte an der Ruhe, sie festzuhalten.

An einem Sonntag im November setzte sie sich an den Küchentisch, legte das Telefon neben die Kaffeetasse und begann zu sprechen. Nicht zu schreiben, sondern zu sprechen, so wie sie es immer getan hatte.

# Kapitel 2: Die Werkstatt

Am nächsten Morgen lag der Text vor ihr, Wort für Wort, wie sie ihn gesagt hatte. Manche Sätze waren zu lang, manche brachen mitten im Gedanken ab. Aber es waren ihre Sätze.

Sie ließ sich den ersten Abschnitt vorlesen und hörte zum ersten Mal, wie ihre Geschichte klang, wenn jemand anderes sie erzählte. An zwei Stellen hielt sie an und sprach die Passage neu ein, genauer und ruhiger.

Das Lektorat glättete die Übergänge, ohne etwas hinzuzufügen, das sie nicht gesagt hatte. Wo ihm etwas fehlte, stellte es eine Frage, statt die Lücke zu füllen. Erst als jeder Satz wieder nach ihr klang, gab sie den Abschnitt frei.

# Kapitel 3: Das Ende vom Anfang

Ein Buch ist nie fertig, es wird nur irgendwann abgegeben. Lena wusste das, und es beruhigte sie. Jeder freigegebene Abschnitt war ein kleiner Beweis, dass sie es konnte.

Am Ende des Monats hatte sie zwanzig Abschnitte freigegeben. Das Original lag unverändert daneben, jede Fassung war gespeichert. Wer wissen wollte, wie das Buch entstanden war, konnte es nachlesen.
`;

/** Legt für das Prüfkonto einmalig ein Demo-Manuskript an. Gibt true zurück, wenn neu angelegt. */
export async function demoFuerPruefer(db: SupabaseClient, nutzer: { id: string; email: string | null }): Promise<boolean> {
  if (!nutzer.email || !reviewZugang(nutzer.email, null, process.env.SELFPUBLISHBOT_REVIEW_LOGIN).istReview) return false;
  const buch = await buchAnlegen(db, nutzer.id, { titel: 'Demo: Lenas erstes Buch', autor: 'Prüfkonto', genre: 'roman', email: nutzer.email });
  await manuskriptImportieren(db, nutzer.id, buch.id, { text: DEMO, modus: 'neu', quelle: 'demo-pruefkonto' });
  return true;
}
