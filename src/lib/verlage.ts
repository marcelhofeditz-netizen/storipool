// Reine Logik (getestet in src/__tests__/verlage.test.ts): Manuskripte an Verlage und Literaturagenturen vorschlagen.
// Nur mit ausdrücklicher Einwilligung des Autors; Verlage sehen Exposé und gewählte Leseprobe-Kapitel, nie die E-Mail des Autors.
// Interesse eines Verlags geht per Mail an den Autor – er entscheidet selbst, ob er antwortet. Rechte bleiben beim Autor.

export const VERLAGE_EINWILLIGUNG_VERSION = '1';
export function verlageEinwilligungText(titel: string): string {
  return `Ich bin einverstanden, dass Selfpublishbot mein Buch „${titel}“ mit Titel, Autorenname, Genre, Exposé und den gewählten Leseprobe-Kapiteln freigeschalteten Verlagen und Literaturagenturen zeigt. Meine E-Mail-Adresse wird nicht weitergegeben; Interesse eines Verlags bekomme ich per Mail und entscheide selbst, ob ich antworte. Die Rechte an meinem Buch bleiben bei mir. Ich kann die Freigabe jederzeit zurückziehen.`;
}

export const EXPOSE_MIN = 200;
export const EXPOSE_MAX = 4000;
export const LESEPROBE_MAX_KAPITEL = 3;

export function exposePruefen(t: string): { text: string; fehler: string | null } {
  const text = String(t ?? '').replace(/\r/g, '').replace(/\n{3,}/g, '\n\n').trim();
  if (text.length < EXPOSE_MIN) return { text, fehler: `Das Exposé ist zu kurz (mindestens ${EXPOSE_MIN} Zeichen: Worum geht es, für wen, was ist besonders, wie weit ist das Buch?).` };
  if (text.length > EXPOSE_MAX) return { text, fehler: `Das Exposé ist zu lang (höchstens ${EXPOSE_MAX} Zeichen).` };
  if (/[\w.+-]+@[\w-]+\.[\w.]+/.test(text) || /(\+?\d[\d\s/-]{7,}\d)/.test(text)) return { text, fehler: 'Bitte keine E-Mail-Adressen oder Telefonnummern ins Exposé – Kontakt läuft über Selfpublishbot.' };
  return { text, fehler: null };
}

/** Leseprobe: bis zu 3 vorhandene Kapitel; ohne Angabe die ersten (bis zu 3). */
export function leseprobeWaehlen(gewuenscht: number[] | undefined, vorhanden: number[]): { kapitel: number[]; fehler: string | null } {
  const da = [...new Set(vorhanden)].sort((a, b) => a - b);
  if (!da.length) return { kapitel: [], fehler: 'Das Buch hat noch keine Kapitel – erst ein Kapitel speichern.' };
  if (!gewuenscht?.length) return { kapitel: da.slice(0, LESEPROBE_MAX_KAPITEL), fehler: null };
  const w = [...new Set(gewuenscht)];
  const fehlt = w.filter((n) => !da.includes(n));
  if (fehlt.length) return { kapitel: [], fehler: `Kapitel ${fehlt.join(', ')} gibt es nicht.` };
  if (w.length > LESEPROBE_MAX_KAPITEL) return { kapitel: [], fehler: `Höchstens ${LESEPROBE_MAX_KAPITEL} Kapitel als Leseprobe.` };
  return { kapitel: w.sort((a, b) => a - b), fehler: null };
}

const norm = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9äöüß ]+/g, ' ').trim();

/** Passt ein Buch (Genre) zum Programm eines Verlags? Ohne Programmangabe: alles. Ohne Genre: nur Verlage ohne Einschränkung. */
export function passtZumProgramm(genre: string | null | undefined, programm: string[] | null | undefined): boolean {
  const p = (programm ?? []).map(norm).filter(Boolean);
  if (!p.length) return true;
  const g = norm(genre ?? '');
  if (!g) return false;
  return p.some((x) => g.includes(x) || x.includes(g) || x.split(' ').some((w) => w.length > 3 && g.includes(w)));
}

export function interesseNachrichtPruefen(t: string): { text: string; fehler: string | null } {
  const text = String(t ?? '').trim();
  if (text.length < 20) return { text, fehler: 'Bitte ein, zwei Sätze an den Autor schreiben (mindestens 20 Zeichen).' };
  if (text.length > 1500) return { text, fehler: 'Höchstens 1500 Zeichen.' };
  return { text, fehler: null };
}
