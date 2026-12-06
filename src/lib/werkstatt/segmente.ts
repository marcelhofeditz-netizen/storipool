// Autorenwerkstatt: Manuskript in Kapitel und Abschnitte zerlegen (rein, ohne Server-Abhängigkeiten, testbar).
// Grenzen: Abschnitte enden nur an Absatzgrenzen; Szenenwechsel (***, * * *, #) beenden einen Abschnitt immer;
// Überschriften (Markdown # / ##, „Kapitel 3“, „Teil II“) beginnen ein neues Kapitel.

export type Genre = 'sachbuch' | 'erinnerungen' | 'roman' | string | null | undefined;

export interface Groesse { min: number; ziel: number; max: number }

/** Empfohlene Abschnittsgrößen in Wörtern (Spezifikation Abschnitt 10), konfigurierbar */
export function abschnittsGroesse(genre: Genre, eigen?: Partial<Groesse>): Groesse {
  const basis: Groesse = genre === 'roman' ? { min: 400, ziel: 700, max: 1000 }
    : genre === 'erinnerungen' ? { min: 300, ziel: 550, max: 800 }
    : { min: 300, ziel: 450, max: 600 };
  const g = { ...basis, ...eigen };
  if (!(g.min > 0 && g.min <= g.ziel && g.ziel <= g.max)) throw new Error('Abschnittsgröße ungültig (min ≤ ziel ≤ max)');
  return g;
}

export interface Kapitel { nr: number; titel: string | null; absaetze: string[] }
export interface Abschnitt { kapitel_nr: number; kapitel_titel: string | null; pos: number; text: string; woerter: number }

export const woerter = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

const SZENE = /^\s*(\*\s*\*\s*\*|\*{3,}|#{1}\s*$|~{3,}|-{3,}|—\s*—\s*—)\s*$/;
const MD_UEBERSCHRIFT = /^\s{0,3}(#{1,2})\s+(.+?)\s*#*\s*$/;
const ZWISCHEN = /^\s{0,3}#{3,6}\s+(.+?)\s*#*\s*$/;
const WORT_UEBERSCHRIFT = /^\s*((Kapitel|Teil|Chapter|Part|Prolog|Epilog|Vorwort|Nachwort|Einleitung|Schluss)\b[^\n]{0,80})$/i;

/** Text normalisieren: Zeilenenden, geschützte Leerzeichen, überflüssige Leerzeilen */
export function normalisieren(text: string): string {
  return text.replace(/\r\n?/g, '\n').replace(/ /g, ' ').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** Ist dieser Absatz eine Kapitelüberschrift? Liefert den Titel oder null. */
export function ueberschrift(absatz: string, nurMarkdown = false): string | null {
  if (absatz.includes('\n')) return null;
  const md = absatz.match(MD_UEBERSCHRIFT);
  if (md) return md[2].trim();
  if (nurMarkdown) return null;
  const w = absatz.match(WORT_UEBERSCHRIFT);
  if (w && woerter(absatz) <= 12 && !/[.!?]$/.test(absatz.trim())) return w[1].trim();
  return null;
}

export const SZENENWECHSEL = '* * *';

/** Manuskript in Kapitel mit Absätzen zerlegen. Szenenwechsel bleiben als Marker-Absatz erhalten. */
export function kapitelErkennen(text: string): Kapitel[] {
  const absaetze = normalisieren(text).split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean);
  // Hat das Manuskript echte Überschriften (Word/Markdown), gelten nur diese – sonst die Wort-Heuristik („Kapitel 3“)
  const nurMarkdown = absaetze.some((a) => MD_UEBERSCHRIFT.test(a));
  const kapitel: Kapitel[] = [];
  let akt: Kapitel = { nr: 0, titel: null, absaetze: [] };
  for (const a of absaetze) {
    const t = ueberschrift(a, nurMarkdown);
    if (t !== null) {
      // „Teil I“ direkt gefolgt von „Kapitel 1“ → ein Kapitel „Teil I – Kapitel 1“
      if (!akt.absaetze.length && akt.titel) { akt.titel = `${akt.titel} – ${t}`; continue; }
      if (akt.absaetze.length) kapitel.push(akt);
      akt = { nr: 0, titel: t, absaetze: [] };
      continue;
    }
    akt.absaetze.push(SZENE.test(a) ? SZENENWECHSEL : a);
  }
  if (akt.absaetze.length || akt.titel) kapitel.push(akt);
  return kapitel.filter((k) => !/^inhalt(sverzeichnis)?$/i.test(k.titel ?? '')).map((k, i) => ({ ...k, nr: kapitel[0]?.titel === null ? i : i + 1 }));
}

/** Absätze eines Kapitels zu Abschnitten bündeln */
export function abschnitteBilden(kapitel: Kapitel[], g: Groesse): Abschnitt[] {
  const out: Abschnitt[] = [];
  for (const k of kapitel) {
    let puffer: string[] = [];
    let n = 0;
    let pos = 0;
    const schliessen = () => {
      if (!puffer.length) return;
      const text = puffer.join('\n\n');
      out.push({ kapitel_nr: k.nr, kapitel_titel: k.titel, pos: pos++, text, woerter: woerter(text) });
      puffer = []; n = 0;
    };
    for (const roh of k.absaetze) {
      if (roh === SZENENWECHSEL) { if (n >= g.min / 2) schliessen(); continue; }
      // Zwischenüberschrift: bevorzugte Grenze – vorher schließen, Überschrift beginnt den neuen Abschnitt
      const zw = roh.match(ZWISCHEN);
      if (zw && n >= g.min * 0.8) schliessen();
      const a = zw ? zw[1] : roh;
      const w = woerter(a);
      // Absatz würde die Obergrenze sprengen und der Puffer ist schon brauchbar → vorher schließen
      if (n > 0 && n + w > g.max && n >= g.min / 2) schliessen();
      puffer.push(a); n += w;
      if (n >= g.ziel) schliessen();
    }
    // kurzen Rest an den letzten Abschnitt desselben Kapitels hängen, wenn er sonst zu klein wäre
    if (puffer.length && n < g.min / 2 && out.length && out[out.length - 1].kapitel_nr === k.nr && out[out.length - 1].woerter + n <= g.max * 1.25) {
      const letzter = out[out.length - 1];
      letzter.text = `${letzter.text}\n\n${puffer.join('\n\n')}`;
      letzter.woerter += n;
      puffer = [];
    }
    schliessen();
  }
  return out;
}

export interface Segmentierung { kapitel: number; abschnitte: Abschnitt[]; woerter: number; hinweise: string[] }

/** Ganzes Manuskript → Abschnitte, mit Hinweisen für die manuelle Prüfung */
export function segmentieren(text: string, genre: Genre, eigen?: Partial<Groesse>): Segmentierung {
  const g = abschnittsGroesse(genre, eigen);
  const kapitel = kapitelErkennen(text);
  const abschnitte = abschnitteBilden(kapitel, g);
  const hinweise: string[] = [];
  if (kapitel.length <= 1) hinweise.push('Keine Kapitelüberschriften erkannt – bitte Kapitelstruktur prüfen (z. B. „# Titel“ oder „Kapitel 1“).');
  const riesen = abschnitte.filter((a) => a.woerter > g.max * 1.5).length;
  if (riesen) hinweise.push(`${riesen} Abschnitt(e) deutlich über ${g.max} Wörtern (sehr lange Absätze) – ggf. von Hand teilen.`);
  return { kapitel: kapitel.length, abschnitte, woerter: abschnitte.reduce((s, a) => s + a.woerter, 0), hinweise };
}
