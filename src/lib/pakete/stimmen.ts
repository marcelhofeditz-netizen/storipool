// Stimmen für Autoren-Hörbücher (Gemini TTS über den AI Gateway). Rein, getestet.
// Kunden wählen vor dem Kauf; jede Stimme hat eine Probe (/api/hoerbuch/stimmprobe?stimme=…).

export interface Stimme { id: string; name: string; beschreibung: string }

export const STIMMEN: Stimme[] = [
  { id: 'Charon', name: 'Karl', beschreibung: 'männlich, ruhig und warm – klassischer Hörbuchsprecher' },
  { id: 'Orus', name: 'Oskar', beschreibung: 'männlich, kräftig und klar' },
  { id: 'Achird', name: 'Anton', beschreibung: 'männlich, freundlich und locker' },
  { id: 'Sulafat', name: 'Sophie', beschreibung: 'weiblich, warm und nah' },
  { id: 'Kore', name: 'Klara', beschreibung: 'weiblich, klar und sachlich' },
  { id: 'Aoede', name: 'Anna', beschreibung: 'weiblich, leicht und lebendig' },
];

export const STANDARD_STIMME = 'Charon';

/** Gültige Stimme oder Standard (nie freie Werte an die TTS weitergeben). */
export function stimmeOderStandard(id: string | null | undefined): string {
  return STIMMEN.some((s) => s.id === id) ? (id as string) : STANDARD_STIMME;
}

export function istStimme(id: string | null | undefined): boolean {
  return STIMMEN.some((s) => s.id === id);
}

export const PROBE_TEXT =
  'Kapitel eins. Es war ein stiller Morgen, als ich das alte Haus zum ersten Mal betrat. ' +
  'Das Licht fiel schräg durch die staubigen Fenster, und irgendwo tickte eine Uhr. ' +
  'Ich wusste damals noch nicht, dass hier meine Geschichte beginnen würde.';

export const probePfad = (id: string) => `stimmproben/${id}.mp3`;
