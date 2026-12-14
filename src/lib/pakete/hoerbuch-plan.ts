// Rein (ohne Server): aus den Kapiteln eines Buchs die Sprech-Teile für das automatische Hörbuch planen.
import { teileText } from '../leserunde/tts';

export interface PlanKapitel { nr: number; titel: string | null; text: string }
export interface PlanTeil { kapitel_nr: number; teil_nr: number; text: string }

/** Pakete, zu denen ein Hörbuch gehört. */
export const HOERBUCH_PAKETE = ['hoerbuch', 'komplett'] as const;
export const mitHoerbuch = (produkt: string) => (HOERBUCH_PAKETE as readonly string[]).includes(produkt);

/** Sprechanweisung für Autorenbücher (Roman, Sachbuch, Lebensgeschichte). */
export const HOERBUCH_ANWEISUNG =
  'Lies diesen Abschnitt eines deutschen Buchs als ruhiger, warmer Hörbuchsprecher. Gemessenes Tempo, natürliche Pausen an Satzenden ' +
  'und zwischen Absätzen, keine Übertreibung. Wörtliche Rede leicht abgesetzt, ohne Stimmen zu verstellen. Kapitelüberschriften etwas langsamer.';

/** Ansage am Kapitelanfang, z. B. „Kapitel 3. Der Sommer am See.“ */
export function kapitelAnsage(k: Pick<PlanKapitel, 'nr' | 'titel'>): string {
  const titel = (k.titel ?? '').trim().replace(/[.:!?]+$/, '');
  if (!titel) return `Kapitel ${k.nr}.`;
  return /^kapitel\b/i.test(titel) ? `${titel}.` : `Kapitel ${k.nr}. ${titel}.`;
}

/** Leere Kapitel überspringen, Ansage vor das erste Teil, Teile je Kapitel ab 1 nummerieren. */
export function planeTeile(kapitel: PlanKapitel[], max = 1800): PlanTeil[] {
  const out: PlanTeil[] = [];
  for (const k of kapitel) {
    const text = k.text.trim();
    if (!text) continue;
    const teile = teileText(`${kapitelAnsage(k)}\n\n${text}`, max);
    teile.forEach((t, i) => out.push({ kapitel_nr: k.nr, teil_nr: i + 1, text: t }));
  }
  return out;
}

/** Dateiname für den Download einer Kapitel-MP3. */
export function kapitelDatei(buchTitel: string, nr: number): string {
  const basis = buchTitel.normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss').replace(/[^A-Za-z0-9]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 50) || 'Hoerbuch';
  return `${basis}_${String(nr).padStart(2, '0')}.mp3`;
}

/** Hörprobe: die ersten Sekunden einer Kapitel-MP3, am Frame geschnitten (ohne Xing-Kopf). Rein. */
export function hoerprobeSchneiden(mp3: Uint8Array, frame: { start: number; kbps: number; laenge: number; xing: boolean } | null, sekunden = 180): Uint8Array {
  if (!frame) return mp3.subarray(0, Math.min(mp3.length, 64_000 / 8 * sekunden));
  const ab = frame.xing ? frame.start + frame.laenge : frame.start;
  return mp3.subarray(ab, Math.min(mp3.length, ab + Math.round((frame.kbps * 1000 / 8) * sekunden)));
}

/** Eintrag für public/regal/katalog.json (nur nach Zustimmung des Autors einfügen). */
export function katalogHoerprobe(url: string, kapitelTitel: string | null): { url: string; titel: string; laenge: string } {
  return { url, titel: (kapitelTitel ?? '').trim() || 'Der Anfang', laenge: 'ca. 3 Min.' };
}
