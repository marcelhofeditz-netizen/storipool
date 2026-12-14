// KERN – Weg-Leiste (Marcel 14.12.2026): In jedem Bot ist sofort klar, wohin die Reise geht.
// Ziel (ein Satz) + 3–5 Schritte; jeder Schritt gehört zu einem Tab oder einer Frage an den Chat und gilt als erledigt,
// sobald es im Konto eine Ergebniskarte einer seiner Arten gibt. Wo etwas kostet, steht der Preis am Schritt –
// alles davor ist sichtbar kostenlos. Der Fachteil legt den Weg in src/fach/tabs.ts als FACH_WEG fest (optional).
// Reine Logik, getestet in src/__tests__/weg.test.ts.

export interface WegSchritt {
  /** kurz, a–z0–9 */
  id: string;
  /** höchstens 28 Zeichen, z. B. „Haushalt rechnen“ */
  titel: string;
  /** ein Satz: was man in diesem Schritt tut bzw. bekommt */
  text: string;
  /** Ergebnis-Arten, die den Schritt erledigen */
  arten: string[];
  /** Fach-Tab (id) zu diesem Schritt – „Weiter“ öffnet ihn */
  tab?: string;
  /** sonst: Frage, die „Weiter“ an den Chat schickt */
  frage?: string;
  /** Preis, falls dieser Schritt etwas kostet, z. B. „49 € oder Profi kostenlos“. Ohne Angabe: kostenlos. */
  preis?: string;
}

export interface WegKonfig {
  /** ein Satz: was am Ende steht, z. B. „Deine Bankmappe ist fertig“ */
  ziel: string;
  schritte: WegSchritt[];
}

export interface WegSchrittStand extends WegSchritt {
  erledigt: boolean;
  /** true für den ersten offenen Schritt */
  aktuell: boolean;
  kostenlos: boolean;
}

export interface WegStand {
  ziel: string;
  schritte: WegSchrittStand[];
  erledigt: number;
  gesamt: number;
  /** Index des nächsten offenen Schritts, null wenn alles erledigt */
  naechster: number | null;
  fertig: boolean;
  /** „Schritt 2 von 4“ bzw. „Ziel erreicht“ */
  zeile: string;
}

/** Feste Texte der Leiste (Deutsch/Englisch wie die Fach-Tabs) */
export const WEG_TEXTE = {
  de: { ziel: 'Ziel', kostenlos: 'kostenlos', weiter: 'Weiter', abHier: 'Ab hier', kostenlosSatz: 'Kostenlos.', erreicht: 'Ziel erreicht', schritt: (n: number, m: number) => `Schritt ${n} von ${m}`, label: 'Dein Weg zum Ziel' },
  en: { ziel: 'Goal', kostenlos: 'free', weiter: 'Next', abHier: 'From here', kostenlosSatz: 'Free.', erreicht: 'Goal reached', schritt: (n: number, m: number) => `Step ${n} of ${m}`, label: 'Your path to the goal' },
} as const;
export type WegSprache = keyof typeof WEG_TEXTE;

const ID = /^[a-z][a-z0-9]{1,19}$/;
export const MIN_SCHRITTE = 2;
export const MAX_SCHRITTE = 6;

/** Prüft den Weg eines Bots (Tests). tabIds = ids der Fach-Tabs bzw. des Arbeitsbereichs. */
export function wegFehler(w: WegKonfig | null | undefined, tabIds: string[] = []): string[] {
  if (!w) return [];
  const f: string[] = [];
  if (!w.ziel?.trim() || w.ziel.length > 80) f.push('Ziel fehlt oder länger als 80 Zeichen.');
  if (w.schritte.length < MIN_SCHRITTE || w.schritte.length > MAX_SCHRITTE) f.push(`Weg braucht ${MIN_SCHRITTE}–${MAX_SCHRITTE} Schritte.`);
  const ids = new Set<string>();
  for (const s of w.schritte) {
    if (!ID.test(s.id) || ids.has(s.id)) f.push(`Schritt-ID „${s.id}“ ungültig oder doppelt.`);
    ids.add(s.id);
    if (!s.titel?.trim() || s.titel.length > 28) f.push(`Schritt „${s.id}“: Titel fehlt oder länger als 28 Zeichen.`);
    if (!s.text?.trim() || s.text.length > 160) f.push(`Schritt „${s.id}“: Text fehlt oder länger als 160 Zeichen.`);
    if (!s.arten.length) f.push(`Schritt „${s.id}“: keine Ergebnis-Art.`);
    if (!s.tab && !s.frage) f.push(`Schritt „${s.id}“: braucht tab oder frage.`);
    if (s.tab && !tabIds.includes(s.tab)) f.push(`Schritt „${s.id}“: Tab „${s.tab}“ gibt es nicht.`);
    if (s.preis !== undefined && (!s.preis.trim() || s.preis.length > 60)) f.push(`Schritt „${s.id}“: Preis leer oder länger als 60 Zeichen.`);
  }
  return f;
}

/** Stand des Wegs aus den Ergebnis-Arten im Konto. Ein späterer Schritt darf vor einem früheren erledigt sein. */
export function wegStand(w: WegKonfig | null | undefined, arten: Iterable<string>, sprache: WegSprache = 'de'): WegStand | null {
  if (!w || !w.schritte.length) return null;
  const da = new Set(arten);
  let naechster: number | null = null;
  const schritte = w.schritte.map((s, i) => {
    const erledigt = s.arten.some((a) => da.has(a));
    if (!erledigt && naechster === null) naechster = i;
    return { ...s, erledigt, aktuell: false, kostenlos: !s.preis };
  });
  if (naechster !== null) schritte[naechster].aktuell = true;
  const erledigt = schritte.filter((s) => s.erledigt).length;
  const fertig = naechster === null;
  return {
    ziel: w.ziel,
    schritte,
    erledigt,
    gesamt: schritte.length,
    naechster,
    fertig,
    zeile: fertig ? WEG_TEXTE[sprache].erreicht : WEG_TEXTE[sprache].schritt((naechster ?? 0) + 1, schritte.length),
  };
}

/** Kurzfassung für die Instructions der KI: Ziel, Schritte, wo es kostet. */
export function wegAnleitung(w: WegKonfig | null | undefined): string {
  if (!w) return '';
  const teile = w.schritte.map((s, i) => `${i + 1}. ${s.titel}${s.preis ? ` (${s.preis})` : ' (kostenlos)'}`).join('; ');
  return `Weg zum Ziel (Pflicht): Das Ziel ist „${w.ziel}“. Schritte: ${teile}. Die Web-App und die App zeigen diesen Weg als Leiste mit Fortschritt. Ist ein Schritt erledigt, nenne am Ende kurz den nächsten Schritt (nicht drängen). Kosten offen nennen, genau dort, wo sie anfallen – alles andere ist kostenlos.`;
}
