// Abgleich Text ↔ Hörbuch: findet, wo ein Kapitel im durchgehenden Hörbuch beginnt (rein, getestet).

export type Segment = { text: string; start: number; end: number };

export function woerter(s: string): string[] {
  return s
    .toLowerCase()
    .replace(/^##\s*/gm, '')
    .replace(/[„“"»«‚‘’'.,;:!?()\[\]–—\-…*]/g, ' ')
    .split(/\s+/)
    .filter(Boolean);
}

/** Anteil der Zielwörter, die (in Reihenfolge-unabhängigem Multiset-Vergleich) im Kandidaten vorkommen. */
export function treffer(ziel: string[], kandidat: string[]): number {
  if (!ziel.length) return 0;
  const pool = new Map<string, number>();
  for (const w of kandidat) pool.set(w, (pool.get(w) ?? 0) + 1);
  let n = 0;
  for (const w of ziel) {
    const c = pool.get(w) ?? 0;
    if (c > 0) { n++; pool.set(w, c - 1); }
  }
  return n / ziel.length;
}

/** Titel ohne „Kapitel 3 –“ bzw. „3.“ davor – so wie er meist gesprochen wird. */
export function titelKern(titel: string): string {
  return titel.replace(/^(kapitel\s+\d+\s*[–-]\s*|\d+\.\s*)/i, '');
}

/**
 * Sucht in den Segmenten (Zeiten relativ zum Ausschnitt) den Beginn eines Kapitels.
 * Erst die ersten Wörter des Kapiteltexts, dann – bis zu drei Segmente davor – den gesprochenen Titel.
 */
export function findeStart(segmente: Segment[], titel: string, text: string, anzahl = 14) {
  const ziel = woerter(text).slice(0, anzahl);
  const titelW = woerter(titelKern(titel));
  let best = { i: -1, score: 0 };
  for (let i = 0; i < segmente.length; i++) {
    const kand: string[] = [];
    for (let j = i; j < segmente.length && kand.length < anzahl + 6; j++) kand.push(...woerter(segmente[j].text));
    const sc = treffer(ziel, kand.slice(0, anzahl + 6));
    // gleich gut: das frühere Segment gewinnt nicht automatisch – es muss mit dem Textanfang beginnen
    const anfang = woerter(segmente[i].text)[0] === ziel[0] ? 0.05 : 0;
    if (sc + anfang > best.score) best = { i, score: sc + anfang };
  }
  if (best.i < 0) return null;
  let start = segmente[best.i].start;
  let mitTitel = false;
  if (titelW.length) {
    for (let k = best.i - 1; k >= Math.max(0, best.i - 3); k--) {
      if (treffer(titelW, woerter(segmente[k].text)) >= 0.6) { start = segmente[k].start; mitTitel = true; break; }
    }
    // Titel und Textanfang im selben Segment
    if (!mitTitel && treffer(titelW, woerter(segmente[best.i].text)) >= 0.6) mitTitel = true;
  }
  return { start, score: Math.min(1, best.score), mitTitel, segment: best.i };
}

/** Schätzung des Kapitelbeginns: vom zuletzt gefundenen Punkt aus, anteilig nach Wörtern. */
export function schaetze(vonSek: number, gesamtSek: number, woerterBis: number, woerterRest: number): number {
  if (woerterRest <= 0) return vonSek;
  return vonSek + ((gesamtSek - vonSek) * woerterBis) / woerterRest;
}

/** Nur den gesprochenen Titel suchen (wenn der Text im Hörbuch anders lautet), z. B. „Kapitel 2. Das Jahr, in dem …“. */
export function findeTitel(segmente: Segment[], titel: string) {
  const ziel = woerter(titel.replace(/^(\d+)\.\s*/, 'kapitel $1 '));
  if (ziel.length < 2) return null;
  let best = { i: -1, score: 0 };
  for (let i = 0; i < segmente.length; i++) {
    const kand: string[] = [];
    for (let j = i; j < segmente.length && j < i + 3; j++) kand.push(...woerter(segmente[j].text));
    let sc = treffer(ziel, kand.slice(0, ziel.length + 4));
    const zahl = ziel.find((w) => /^\d+$/.test(w));
    if (zahl && !kand.slice(0, ziel.length + 4).includes(zahl)) sc *= 0.5;
    if (sc > best.score) best = { i, score: sc };
  }
  return best.i < 0 ? null : { start: segmente[best.i].start, score: best.score, segment: best.i };
}
