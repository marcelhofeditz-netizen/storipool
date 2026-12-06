// Autorenwerkstatt: Wortvergleich und Qualitätsprüfung (rein, testbar).

export type DiffTeil = { art: 'gleich' | 'neu' | 'weg'; text: string };

const tokens = (t: string) => t.match(/\S+|\s+/g) ?? [];
const kern = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');

/** Wortweiser Vergleich (LCS über Wörter, Leerraum bleibt erhalten). Für sehr lange Texte grob nach Absätzen. */
export function diff(alt: string, neu: string): DiffTeil[] {
  const a = tokens(alt).filter((t) => t.trim());
  const b = tokens(neu).filter((t) => t.trim());
  if (a.length * b.length > 4_000_000) return [{ art: 'weg', text: alt }, { art: 'neu', text: neu }];
  const n = a.length, m = b.length;
  const dp: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) {
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  }
  const out: DiffTeil[] = [];
  const push = (art: DiffTeil['art'], w: string) => {
    const l = out[out.length - 1];
    if (l && l.art === art) l.text += ' ' + w; else out.push({ art, text: w });
  };
  let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { push('gleich', a[i]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { push('weg', a[i]); i++; }
    else { push('neu', b[j]); j++; }
  }
  while (i < n) push('weg', a[i++]);
  while (j < m) push('neu', b[j++]);
  return out;
}

/** Anteil der Wörter einer Fassung, die (normalisiert) auch in der Quelle vorkommen – „durch das Diktat gedeckt“ */
export function deckung(fassung: string, quelle: string): number {
  const q = new Set(tokens(quelle).map(kern).filter(Boolean));
  const f = tokens(fassung).map(kern).filter(Boolean);
  if (!f.length) return 1;
  return f.filter((w) => q.has(w)).length / f.length;
}

/** Wortgleichheit in Reihenfolge (LCS) bezogen auf den längeren Text: 1 = wortgleich */
export function aehnlichkeit(a: string, b: string): number {
  const d = diff(a, b);
  const gleich = d.filter((x) => x.art === 'gleich').reduce((n, x) => n + x.text.split(' ').length, 0);
  const max = Math.max(a.split(/\s+/).filter(Boolean).length, b.split(/\s+/).filter(Boolean).length);
  return max ? gleich / max : 1;
}

const ZAHL = /\d[\d.,]*\s?%?/g;
const ZITAT = /[„“"»«]([^„“"»«]{3,200})[“”"«»]/g;
const QUELLE = /\(([^()]*\b(19|20)\d{2}\b[^()]*)\)|\[\d+\]/g;
const GROSS = /(?<![.!?:]\s|^)\b\p{Lu}\p{Ll}{2,}(?:\s\p{Lu}\p{Ll}{2,})*/gu;

const menge = (t: string, re: RegExp) => new Set((t.match(re) ?? []).map((x) => x.replace(/\s+/g, ' ').trim()));
const fehlt = (a: Set<string>, b: Set<string>) => [...a].filter((x) => !b.has(x));

export interface Befund { art: string; schwere: 'hinweis' | 'warnung' | 'blockiert'; text: string }

/**
 * Qualitätsprüfung vor der Freigabe (Spezifikation Abschn. 23). Vergleicht die zu prüfende Fassung mit
 * Diktat (falls vorhanden) und Original. Keine KI – nur nachvollziehbare Regeln.
 */
export function qualitaetPruefen(p: { fassung: string; diktat?: string | null; original: string; verlagsmodus: boolean; offeneFragen?: number; nichtBelegt?: string[] }): Befund[] {
  const quelle = [p.diktat ?? '', p.original].join('\n');
  const befunde: Befund[] = [];
  const hart = p.verlagsmodus ? 'blockiert' : 'warnung';
  const neueZahlen = fehlt(menge(p.fassung, ZAHL), menge(quelle, ZAHL));
  if (neueZahlen.length) befunde.push({ art: 'zahlen', schwere: hart, text: `Zahlen ohne Grundlage in Diktat oder Original: ${neueZahlen.slice(0, 8).join(', ')}` });
  const neueZitate = fehlt(menge(p.fassung, ZITAT), menge(quelle, ZITAT));
  if (neueZitate.length) befunde.push({ art: 'zitate', schwere: hart, text: `Neue Zitate: ${neueZitate.slice(0, 3).join(' | ')}` });
  const verloreneQuellen = fehlt(menge(p.original, QUELLE), menge(p.fassung, QUELLE));
  if (verloreneQuellen.length) befunde.push({ art: 'quellen', schwere: 'warnung', text: `Quellenangaben aus dem Original fehlen: ${verloreneQuellen.slice(0, 5).join(', ')}` });
  const neueNamen = fehlt(menge(p.fassung, GROSS), new Set([...menge(quelle, GROSS)])).filter((n) => !new RegExp(`\\b${n}\\b`, 'i').test(quelle));
  if (neueNamen.length > 2) befunde.push({ art: 'namen', schwere: 'hinweis', text: `Neue Eigennamen/Begriffe prüfen: ${neueNamen.slice(0, 6).join(', ')}` });
  if (p.diktat) {
    const d = deckung(p.fassung, p.diktat);
    if (d < 0.6) befunde.push({ art: 'deckung', schwere: p.verlagsmodus && d < 0.4 ? 'blockiert' : 'warnung', text: `Nur ${Math.round(d * 100)} % der Wörter stammen aus deinem Diktat.` });
  }
  if (p.nichtBelegt?.length) befunde.push({ art: 'nicht_belegt', schwere: hart, text: `Nicht durch dein Diktat gedeckt: ${p.nichtBelegt.slice(0, 4).join(' | ')}` });
  if (p.offeneFragen) befunde.push({ art: 'fragen', schwere: 'hinweis', text: `${p.offeneFragen} offene Rückfrage(n)` });
  return befunde;
}

/** Häufige generische Muster (Abschn. 21) – redaktionelle Hinweise, kein Beweis maschineller Autorenschaft */
export function stilHinweise(text: string): string[] {
  const h: string[] = [];
  const saetze = text.split(/(?<=[.!?])\s+/).filter(Boolean);
  const anfaenge = new Map<string, number>();
  for (const s of saetze) { const w = s.split(/\s+/)[0]?.toLowerCase(); if (w) anfaenge.set(w, (anfaenge.get(w) ?? 0) + 1); }
  for (const [w, n] of anfaenge) if (n >= 3 && n / saetze.length > 0.25) h.push(`${n} Sätze beginnen mit „${w}“`);
  const nns = (text.match(/nicht nur\b[^.]*\bsondern auch/gi) ?? []).length;
  if (nns >= 2) h.push(`${nns}× „nicht nur … sondern auch“`);
  const striche = (text.match(/ – /g) ?? []).length;
  if (striche > Math.max(3, saetze.length / 3)) h.push(`${striche} Gedankenstriche`);
  if (/\b(letztlich|im Kern|am Ende des Tages|es geht nicht um .{1,40}, sondern um)\b/i.test(text)) h.push('Generische Wendung („letztlich“, „im Kern“, „es geht nicht um …, sondern um …“)');
  return h;
}

export type AbsatzHerkunft = 'diktiert' | 'selbst_geschrieben' | 'aus_eigenen_worten_redigiert' | 'aus_original' | 'nicht_belegt';
export const ABSATZ_HERKUNFT: Record<AbsatzHerkunft, string> = {
  diktiert: 'Selbst eingesprochen',
  selbst_geschrieben: 'Selbst geschrieben',
  aus_eigenen_worten_redigiert: 'Aus eigenen Worten redigiert',
  aus_original: 'Aus dem Manuskript übernommen',
  nicht_belegt: 'Nicht in eigenen Worten oder Manuskript belegt',
};

/**
 * Herkunft je Absatz einer Fassung: Wortabgleich mit dem eigenen Diktat bzw. eigenen Text und dem Original.
 * Nachvollziehbare Regel, keine „KI-Erkennung“. Absätze = durch Leerzeile getrennte Blöcke.
 */
export function absatzHerkunft(text: string, eigen: { text: string; diktiert: boolean } | null, original: string): { absatz: number; anfang: string; herkunft: AbsatzHerkunft; deckung_eigen: number | null; deckung_original: number }[] {
  return text.split(/\n\s*\n/).map((t) => t.trim()).filter(Boolean).map((t, i) => {
    const dO = deckung(t, original);
    const dE = eigen ? deckung(t, eigen.text) : null;
    let herkunft: AbsatzHerkunft = 'nicht_belegt';
    if (dE != null && dE >= 0.95 && dE >= dO) herkunft = eigen!.diktiert ? 'diktiert' : 'selbst_geschrieben';
    else if (dE != null && dE >= 0.6 && dE >= dO) herkunft = 'aus_eigenen_worten_redigiert';
    else if (dO >= 0.8) herkunft = 'aus_original';
    else if (dE != null && dE >= 0.6) herkunft = 'aus_eigenen_worten_redigiert';
    const r = (x: number) => Math.round(x * 100) / 100;
    return { absatz: i + 1, anfang: t.slice(0, 80), herkunft, deckung_eigen: dE == null ? null : r(dE), deckung_original: r(dO) };
  });
}
