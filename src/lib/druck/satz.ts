// Satz für das gedruckte Geschenkbuch (A5-Hardcover bei Lulu): Innenteil und Umschlag als PDF.
// Reine Logik ohne Server-Abhängigkeiten – getestet in src/__tests__/druck.test.ts.
import { PDFDocument, StandardFonts, degrees, rgb, type PDFFont, type PDFPage } from 'pdf-lib';

export const MM = 72 / 25.4;
/** A5-Seite: 148 × 210 mm, dazu 0,125 Zoll Beschnitt rundum (Lulu-Vorgabe) */
export const SEITE = { breite: 148 * MM, hoehe: 210 * MM, beschnitt: 9 };
const RAND = { innen: 20 * MM, aussen: 15 * MM, oben: 18 * MM, unten: 20 * MM };
const SCHRIFT = 10.5;
const ZEILE = SCHRIFT * 1.45;
export const MIN_SEITEN = 32; // Hardcover bei Lulu ab 24 Seiten; wir runden auf ein gefälliges Minimum

export interface Kapitel { nr: number; titel: string | null; text: string }
export interface DruckBuch { titel: string; untertitel?: string | null; autor: string; widmung?: string | null; siegel?: string | null; kapitel: Kapitel[] }

/** Zeichen, die die eingebauten PDF-Schriften (WinAnsi) nicht kennen, ersetzen statt abzustürzen. */
export function saeubern(t: string): string {
  return t
    .replace(/\r\n?/g, '\n')
    .replace(/[‘’‚]/g, "'")
    .replace(/[′]/g, "'")
    .replace(/ /g, ' ')
    .replace(/[‐‑]/g, '-')
    .replace(/…/g, '...')
    .replace(/[^\n\x20-\x7E -ÿ“”„–—€•]/g, '');
}

/** Absatz in Zeilen umbrechen, die in die Breite passen */
export function umbrechen(text: string, font: PDFFont, groesse: number, breite: number): string[] {
  const zeilen: string[] = [];
  for (const absatz of text.split('\n')) {
    const woerter = absatz.split(/\s+/).filter(Boolean);
    if (!woerter.length) { zeilen.push(''); continue; }
    let z = '';
    for (const w of woerter) {
      const probe = z ? `${z} ${w}` : w;
      if (font.widthOfTextAtSize(probe, groesse) <= breite) { z = probe; continue; }
      if (z) zeilen.push(z);
      // überlange Wörter hart trennen
      let rest = w;
      while (font.widthOfTextAtSize(rest, groesse) > breite && rest.length > 1) {
        let n = rest.length - 1;
        while (n > 1 && font.widthOfTextAtSize(rest.slice(0, n) + '-', groesse) > breite) n--;
        zeilen.push(rest.slice(0, n) + '-');
        rest = rest.slice(n);
      }
      z = rest;
    }
    if (z) zeilen.push(z);
  }
  return zeilen;
}

function mitte(p: PDFPage, t: string, f: PDFFont, g: number, y: number) {
  const b = p.getWidth();
  p.drawText(t, { x: (b - f.widthOfTextAtSize(t, g)) / 2, y, size: g, font: f, color: rgb(0.1, 0.1, 0.1) });
}

/** Innenteil als PDF (A5 + Beschnitt). Liefert die Bytes und die Seitenzahl (gerade, mindestens MIN_SEITEN). */
export async function innenteil(buch: DruckBuch): Promise<{ pdf: Uint8Array; seiten: number }> {
  const doc = await PDFDocument.create();
  doc.setTitle(saeubern(buch.titel)); doc.setAuthor(saeubern(buch.autor)); doc.setProducer('Selfpublishbot');
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const kursiv = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const fett = await doc.embedFont(StandardFonts.TimesRomanBold);
  const B = SEITE.breite + 2 * SEITE.beschnitt, H = SEITE.hoehe + 2 * SEITE.beschnitt;
  const neu = () => doc.addPage([B, H]);
  const links = (nr: number) => nr % 2 === 0; // gerade Seiten links
  const satzBreite = SEITE.breite - RAND.innen - RAND.aussen;
  const xStart = (nr: number) => SEITE.beschnitt + (links(nr) ? RAND.aussen : RAND.innen);

  // Titelei: Schmutztitel, Leerseite, Titel, Impressum
  let p = neu(); mitte(p, saeubern(buch.titel), serif, 16, H * 0.62);
  neu();
  p = neu();
  mitte(p, saeubern(buch.autor), serif, 13, H * 0.72);
  mitte(p, saeubern(buch.titel), fett, 22, H * 0.6);
  if (buch.untertitel) mitte(p, saeubern(buch.untertitel), kursiv, 12, H * 0.555);
  p = neu();
  const impressum = [`© ${new Date().getFullYear()} ${saeubern(buch.autor)}`, 'Alle Rechte beim Autor.', buch.siegel ? `Herkunftssiegel: ${saeubern(buch.siegel)}` : '', 'Erstellt mit dem Selfpublishbot – www.selfpublishbot.de', 'Mit KI erstellte Textteile sind entsprechend gekennzeichnet.'].filter(Boolean);
  impressum.forEach((z, i) => p.drawText(z, { x: xStart(4), y: SEITE.beschnitt + RAND.unten + (impressum.length - i) * 12, size: 8, font: serif, color: rgb(0.3, 0.3, 0.3) }));
  if (buch.widmung) { p = neu(); mitte(p, saeubern(buch.widmung), kursiv, 12, H * 0.6); neu(); }

  for (const k of [...buch.kapitel].sort((a, b) => a.nr - b.nr)) {
    if (doc.getPageCount() % 2 === 1) neu(); // Kapitel beginnen rechts
    p = neu();
    let seite = doc.getPageCount();
    let y = H - SEITE.beschnitt - RAND.oben - 50;
    p.drawText(`Kapitel ${k.nr}`, { x: xStart(seite), y, size: 9, font: serif, color: rgb(0.45, 0.45, 0.45) });
    y -= 22;
    for (const z of umbrechen(saeubern(k.titel ?? ''), fett, 16, satzBreite)) { p.drawText(z, { x: xStart(seite), y, size: 16, font: fett }); y -= 20; }
    y -= 18;
    const zeilen = umbrechen(saeubern(k.text), serif, SCHRIFT, satzBreite);
    for (const z of zeilen) {
      if (y < SEITE.beschnitt + RAND.unten) {
        mitte(p, String(seite), serif, 8, SEITE.beschnitt + RAND.unten / 2);
        p = neu(); seite = doc.getPageCount(); y = H - SEITE.beschnitt - RAND.oben;
      }
      if (z) p.drawText(z, { x: xStart(seite), y, size: SCHRIFT, font: serif });
      y -= ZEILE;
    }
    mitte(p, String(seite), serif, 8, SEITE.beschnitt + RAND.unten / 2);
  }
  while (doc.getPageCount() < MIN_SEITEN || doc.getPageCount() % 2 === 1) neu();
  return { pdf: await doc.save(), seiten: doc.getPageCount() };
}

/** Rückenbreite in Punkt (Schätzung: Papierstärke 60# ≈ 0,0025 Zoll je Seite plus Pappe). Die exakte Gesamtbreite liefert Lulu;
 *  das Layout ist so angelegt, dass kleine Abweichungen der Rückenbreite nichts verschieben. */
export function rueckenSchaetzung(seiten: number): number {
  return Math.round((seiten * 0.0025 + 0.25) * 72 * 10) / 10;
}

/** Umschlag (Rückseite · Rücken · Vorderseite) in den Maßen, die Lulu für Seitenzahl und Format liefert. */
export async function umschlag(buch: DruckBuch & { klappentext?: string | null }, mass: { breite: number; hoehe: number }, ruecken: number): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const serif = await doc.embedFont(StandardFonts.TimesRoman);
  const fett = await doc.embedFont(StandardFonts.TimesRomanBold);
  const p = doc.addPage([mass.breite, mass.hoehe]);
  const nacht = rgb(0.043, 0.039, 0.07), gold = rgb(0.95, 0.71, 0.27), pergament = rgb(0.96, 0.92, 0.85);
  p.drawRectangle({ x: 0, y: 0, width: mass.breite, height: mass.hoehe, color: nacht });
  const haelfte = (mass.breite - ruecken) / 2;
  // Vorderseite
  const vx = haelfte + ruecken, vb = haelfte;
  const titelZeilen = umbrechen(saeubern(buch.titel), fett, 26, vb - 160);
  let y = mass.hoehe * 0.66;
  for (const z of titelZeilen) { p.drawText(z, { x: vx + (vb - fett.widthOfTextAtSize(z, 26)) / 2, y, size: 26, font: fett, color: pergament }); y -= 32; }
  if (buch.untertitel) for (const z of umbrechen(saeubern(buch.untertitel), serif, 12, vb - 160)) { p.drawText(z, { x: vx + (vb - serif.widthOfTextAtSize(z, 12)) / 2, y: y - 6, size: 12, font: serif, color: gold }); y -= 16; }
  const autor = saeubern(buch.autor);
  p.drawText(autor, { x: vx + (vb - serif.widthOfTextAtSize(autor, 14)) / 2, y: mass.hoehe * 0.18, size: 14, font: serif, color: pergament });
  p.drawRectangle({ x: vx + vb / 2 - 30, y: mass.hoehe * 0.72 + 30, width: 60, height: 1.2, color: gold });
  // Rücken (nur ab ~6 mm Rückenbreite beschriften)
  if (ruecken >= 17) {
    const t = saeubern(`${buch.titel} · ${buch.autor}`).replace('·', '-');
    const g = Math.min(11, ruecken * 0.55);
    p.drawText(t, { x: haelfte + ruecken / 2 + g / 3, y: mass.hoehe / 2 - serif.widthOfTextAtSize(t, g) / 2, size: g, font: serif, color: pergament, rotate: degrees(90) });
  }
  // Rückseite: Klappentext
  if (buch.klappentext) {
    let ry = mass.hoehe * 0.75;
    for (const z of umbrechen(saeubern(buch.klappentext), serif, 11, haelfte - 180)) { if (ry < mass.hoehe * 0.25) break; p.drawText(z, { x: 90, y: ry, size: 11, font: serif, color: pergament }); ry -= 15; }
  }
  const fuss = 'Selfpublishbot · Die Bibliothek der erzählten Leben';
  p.drawText(saeubern(fuss), { x: 90, y: 95, size: 8, font: serif, color: gold });
  return doc.save();
}
