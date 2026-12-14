/**
 * Kostenbremse für den Leserunde-Abgleich (Marcel 14.12.2026).
 * Anlass: Der Abgleich lief stundenlang für ~2,66 $/h, weil abgebrochene Läufe (Zeitlimit der Funktion,
 * Fehler) nie als Versuch gespeichert wurden und jeder neue Aufruf dasselbe Kapitel von vorn suchte.
 * Jetzt: Versuch wird VOR dem Transkribieren gezählt, Tages- und Aufrufbudget in Sekunden Audio.
 */

/** Höchstens so viele Sekunden Audio je Aufruf (Whisper ≈ 0,006 $/Min.) */
export const MAX_SEK_JE_AUFRUF = 600;
/** Höchstens so viele Sekunden Audio je Tag über alle Bücher (3600 s ≈ 0,36 $) */
export const MAX_SEK_JE_TAG = 3600;
/** Nach so vielen Versuchen gilt für ein Kapitel die Schätzung – nie endlos neu suchen */
export const MAX_VERSUCHE = 2;
/** Zeitbudget je Aufruf in ms: deutlich unter maxDuration (300 s), damit Speichern sicher noch klappt */
export const MAX_BUDGET_MS = 200_000;

/** Hat das Kapitel seine Versuche aufgebraucht? Dann Schätzung statt Suche. */
export function schaetzungStattSuche(versuche: number | null | undefined, max = MAX_VERSUCHE): boolean {
  return (versuche ?? 0) >= max;
}

/** Darf noch ein Ausschnitt dieser Länge in diesem Aufruf transkribiert werden? */
export function ausschnittErlaubt(opts: { bisher: number; dauer: number; maxSek: number; vergangenMs: number; budgetMs: number }): boolean {
  if (opts.vergangenMs > opts.budgetMs) return false;
  return opts.bisher + opts.dauer <= opts.maxSek;
}

/** Zeitbudget aus dem Aufruf, gedeckelt */
export function budgetMs(param: string | null): number {
  const s = Number(param ?? 180);
  return Math.min(Number.isFinite(s) && s > 0 ? s * 1000 : 180_000, MAX_BUDGET_MS);
}
