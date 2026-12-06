// Nur serverseitig: PDF-Manuskript → Text mit Markdown-Überschriften.
// PDFs haben keine echte Gliederung. Wir lesen sie aus Schriftgröße und Schriftart:
//   deutlich größer als der Fließtext  → „# “ (Kapitel)
//   eigene Schrift, Fließtextgröße, allein stehende kurze Zeile → „### “ (Zwischenüberschrift)
// Kopf-/Fußzeilen (auf vielen Seiten gleich) und reine Seitenzahlen fallen weg, sonst geht kein Text verloren.
import { getDocumentProxy } from 'unpdf';

export interface Stueck { text: string; groesse: number; schrift: string; x: number; y: number; breite: number }
export interface Zeile { text: string; groesse: number; schrift: string; x: number; y: number; breite: number; seite: number }

/** Textstücke einer Seite → Zeilen (gleiche Grundlinie), von oben nach unten */
export function zeilenBilden(stuecke: Stueck[], seite: number): Zeile[] {
  const sortiert = stuecke.filter((s) => s.text.length).sort((a, b) => b.y - a.y || a.x - b.x);
  const zeilen: { teile: Stueck[]; y: number }[] = [];
  for (const s of sortiert) {
    const z = zeilen.find((l) => Math.abs(l.y - s.y) <= Math.max(1.5, s.groesse * 0.35));
    if (z) z.teile.push(s); else zeilen.push({ teile: [s], y: s.y });
  }
  return zeilen.sort((a, b) => b.y - a.y).map(({ teile, y }) => {
    teile.sort((a, b) => a.x - b.x);
    let text = '';
    let ende = -Infinity;
    for (const t of teile) {
      if (text && !/\s$/.test(text) && !/^\s/.test(t.text) && t.x - ende > t.groesse * 0.15) text += ' ';
      text += t.text; ende = t.x + t.breite;
    }
    // Schrift und Größe der Zeile = die mit den meisten Zeichen
    const anteil = new Map<string, number>();
    for (const t of teile) { const k = `${t.groesse}|${t.schrift}`; anteil.set(k, (anteil.get(k) ?? 0) + t.text.trim().length); }
    const [g, f] = [...anteil.entries()].sort((a, b) => b[1] - a[1])[0][0].split('|');
    const x = teile[0].x;
    return { text: text.replace(/\s+/g, ' ').trim(), groesse: Number(g), schrift: f, x, y, breite: ende - x, seite };
  }).filter((z) => z.text);
}

const TRENN = /[A-Za-zÄÖÜäöüß0-9][-\u2010\u00AD]$/;
const ERGAENZUNG = /^(und|oder|bzw\.|sowie|bis|als auch)\b/;
/** Zeilen zusammenfügen: Silbentrennung am Zeilenende auflösen („Illusi- on“ → „Illusion“, „Anker- Effekt“ → „Anker-Effekt“) */
export function anfuegen(a: string, b: string): string {
  if (!a) return b;
  if (TRENN.test(a) && ERGAENZUNG.test(b)) return `${a.slice(0, -1)}- ${b}`;
  if (TRENN.test(a)) return /^[a-zäöüß]/.test(b) ? a.slice(0, -1) + b : a.slice(0, -1) + '-' + b;
  return `${a} ${b}`;
}

const modus = (werte: Map<string, number>) => [...werte.entries()].sort((a, b) => b[1] - a[1])[0]?.[0];

/** Zeilen aller Seiten → Markdown-Text */
export function zeilenZuText(seiten: Zeile[][]): { text: string; hinweise: string[] } {
  const alle = seiten.flat();
  if (!alle.length) return { text: '', hinweise: ['Im PDF wurde kein Text gefunden – ist es ein Scan? Dann bitte als Word-Datei exportieren.'] };

  // Fließtext: Größe und Schrift mit den meisten Zeichen
  const gZ = new Map<string, number>(), fZ = new Map<string, number>();
  for (const z of alle) { gZ.set(String(z.groesse), (gZ.get(String(z.groesse)) ?? 0) + z.text.length); fZ.set(z.schrift, (fZ.get(z.schrift) ?? 0) + z.text.length); }
  const koerper = Number(modus(gZ));
  const koerperSchrift = modus(fZ);
  const breiten = alle.filter((z) => z.groesse === koerper).map((z) => z.breite).sort((a, b) => a - b);
  const vollBreite = breiten[Math.floor(breiten.length * 0.9)] ?? 0;

  // Kopf-/Fußzeilen: gleicher Text (ohne Ziffern) auf mindestens 30 % der Seiten, oder reine Seitenzahlen
  const norm = (t: string) => t.replace(/\d+/g, '#').toLowerCase();
  const proSeite = new Map<string, Set<number>>();
  for (const z of alle) { const k = norm(z.text); if (!proSeite.has(k)) proSeite.set(k, new Set()); proSeite.get(k)!.add(z.seite); }
  // nur am Seitenrand (erste/letzte zwei Zeilen), damit wiederkehrende Zwischenüberschriften im Text bleiben
  const rand = new Set<Zeile>(seiten.flatMap((s) => [...s.slice(0, 2), ...s.slice(-2)]));
  const wiederholt = (z: Zeile) => rand.has(z) && seiten.length >= 4 && (proSeite.get(norm(z.text))?.size ?? 0) >= Math.max(3, seiten.length * 0.3) && z.text.length < 80;
  const seitenzahl = (z: Zeile) => rand.has(z) && ( /^[-–—\s]*\d{1,4}[-–—\s]*$/.test(z.text) || /^seite \d+( von \d+)?$/i.test(z.text));

  // Zwischenüberschrift-Schrift: andere Schrift in Fließtextgröße, die fast nur in kurzen Einzelzeilen vorkommt
  const kandidaten = new Map<string, { kurz: number; alle: number }>();
  for (const s of seiten) s.forEach((z, i) => {
    if (z.schrift === koerperSchrift || Math.abs(z.groesse - koerper) > koerper * 0.15) return;
    const k = kandidaten.get(z.schrift) ?? { kurz: 0, alle: 0 };
    const vorher = s[i - 1], nachher = s[i + 1];
    const allein = (!vorher || vorher.schrift !== z.schrift) && (!nachher || nachher.schrift !== z.schrift);
    k.alle++; if (allein && z.text.length < 100 && !/[.,;]$/.test(z.text)) k.kurz++;
    kandidaten.set(z.schrift, k);
  });
  const zwischenSchriften = new Set([...kandidaten.entries()].filter(([, k]) => k.alle >= 3 && k.kurz / k.alle >= 0.7).map(([f]) => f));

  const bloecke: string[] = [];
  let absatz = '';
  let letzte: Zeile | null = null;
  const schliessen = () => { if (absatz.trim()) bloecke.push(absatz.trim()); absatz = ''; };
  let entfernt = 0;

  for (const s of seiten) for (const z of s) {
    if (seitenzahl(z) || wiederholt(z)) { entfernt++; continue; }
    const titel = z.groesse >= koerper * 1.3 && z.text.length < 160;
    const zwischen = !titel && zwischenSchriften.has(z.schrift) && z.text.length < 100;
    if (titel || zwischen) {
      const mark = titel ? '#' : '###';
      // mehrzeilige Überschrift (gleiche Größe direkt darunter) zusammenführen
      const vorher = bloecke[bloecke.length - 1];
      if (!absatz && letzte && vorher?.startsWith(`${mark} `) && letzte.groesse === z.groesse && letzte.seite === z.seite && letzte.y - z.y < z.groesse * 2.2) {
        bloecke[bloecke.length - 1] = anfuegen(vorher, z.text);
      } else { schliessen(); bloecke.push(`${mark} ${z.text}`); }
      letzte = z; continue;
    }
    if (absatz && letzte) {
      const gleicheSeite = letzte.seite === z.seite;
      const luecke = gleicheSeite ? letzte.y - z.y : 0;
      const kurzeVorzeile = vollBreite > 0 && letzte.breite < vollBreite * 0.75 && /[.!?:“”"»«)…]$/.test(letzte.text);
      const einzug = gleicheSeite && z.x - letzte.x > koerper * 0.8 && Math.abs(z.groesse - letzte.groesse) < 0.5;
      const groessenwechsel = Math.abs(z.groesse - letzte.groesse) > 0.6;
      const liste = /^[•▪◦‣–\-]\s|^\d{1,2}[.)]\s/.test(z.text);
      if ((gleicheSeite && luecke > z.groesse * 1.75) || kurzeVorzeile || einzug || groessenwechsel || liste) schliessen();
    }
    absatz = anfuegen(absatz, z.text);
    letzte = z;
  }
  schliessen();

  const hinweise: string[] = [];
  if (entfernt) hinweise.push(`${entfernt} Kopf-/Fußzeilen und Seitenzahlen aus dem PDF entfernt.`);
  if (!bloecke.some((b) => b.startsWith('# '))) hinweise.push('Im PDF wurden keine Kapitelüberschriften erkannt – Kapitel werden nach Länge gebildet. Mit einer Word-Datei klappt die Gliederung genauer.');
  return { text: bloecke.join('\n\n'), hinweise };
}

export async function pdfZuText(bytes: Uint8Array): Promise<{ text: string; hinweise: string[] }> {
  const pdf = await getDocumentProxy(bytes);
  const seiten: Zeile[][] = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const stuecke: Stueck[] = [];
    for (const it of tc.items as { str?: string; transform?: number[]; fontName?: string; width?: number }[]) {
      if (!it.str || !it.transform) continue;
      const g = Math.round(Math.hypot(it.transform[2], it.transform[3]) * 10) / 10;
      stuecke.push({ text: it.str, groesse: g, schrift: it.fontName ?? '', x: it.transform[4], y: it.transform[5], breite: it.width ?? 0 });
    }
    seiten.push(zeilenBilden(stuecke, p));
  }
  return zeilenZuText(seiten);
}
