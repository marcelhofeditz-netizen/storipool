// Nur serverseitig: Exporte – sauberes Verlagsmanuskript (DOCX) und Entstehungsdokumentation (DOCX).
import type { SupabaseClient } from '@supabase/supabase-js';
import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from 'docx';
import { eigenesBuch } from '../buecher';
import { ereignis } from './daten';
import { kostenBuch } from './verbrauch';
import { ABSATZ_HERKUNFT, type AbsatzHerkunft } from './vergleich';

interface Zeile { id: string; kapitel_nr: number; kapitel_titel: string | null; pos: number; status: string; original: string }
interface F { id: string; abschnitt_id: string; art: string; text: string; aufnahme_id: string | null; stufe: number | null; aenderungen: { herkunft?: { kategorie: string; deckung_diktat: number | null }; absaetze?: { absatz: number; anfang: string; herkunft: string }[] } | null; created_at: string; modell: string | null; prompt_version: string | null }

async function laden(db: SupabaseClient, userId: string, buchId: string) {
  const buch = await eigenesBuch(db, userId, buchId);
  const ab: Zeile[] = [];
  for (let von = 0; ; von += 1000) {
    const { data } = await db.from('spb_abschnitte').select('id, kapitel_nr, kapitel_titel, pos, status, original').eq('buch_id', buchId).neq('status', 'archiviert').order('kapitel_nr').order('pos').range(von, von + 999);
    ab.push(...((data ?? []) as Zeile[])); if (!data || data.length < 1000) break;
  }
  const fs: F[] = [];
  for (let von = 0; ; von += 1000) {
    const { data } = await db.from('spb_fassungen').select('id, abschnitt_id, art, text, aufnahme_id, stufe, aenderungen, created_at, modell, prompt_version').eq('buch_id', buchId).order('created_at').range(von, von + 999);
    fs.push(...((data ?? []) as F[])); if (!data || data.length < 1000) break;
  }
  const je = new Map<string, F[]>();
  for (const f of fs) je.set(f.abschnitt_id, [...(je.get(f.abschnitt_id) ?? []), f]);
  return { buch, ab, je };
}

const absaetze = (t: string) => t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)
  .map((p) => new Paragraph({ children: [new TextRun({ text: p.replace(/\s*\n\s*/g, ' '), size: 24, font: 'Times New Roman' })], spacing: { after: 160, line: 360 }, alignment: AlignmentType.JUSTIFIED }));

/** A: Sauberes Manuskript – nur bewusst freigegebene Fassungen, ohne interne Markierungen */
export async function manuskriptDocx(db: SupabaseClient, userId: string, buchId: string): Promise<{ datei: Uint8Array; name: string; freigegeben: number; gesamt: number }> {
  const { buch, ab, je } = await laden(db, userId, buchId);
  const kinder: Paragraph[] = [new Paragraph({ heading: HeadingLevel.TITLE, alignment: AlignmentType.CENTER, children: [new TextRun(buch.titel)] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 600 }, children: [new TextRun({ text: buch.autor, italics: true })] })];
  let kap = -1; let frei = 0; let luecke = false;
  for (const a of ab) {
    if (a.kapitel_nr !== kap) { kap = a.kapitel_nr; kinder.push(new Paragraph({ heading: HeadingLevel.HEADING_1, pageBreakBefore: kinder.length > 2, children: [new TextRun(a.kapitel_titel ?? (a.kapitel_nr ? `Kapitel ${a.kapitel_nr}` : ''))] })); }
    const f = [...(je.get(a.id) ?? [])].reverse().find((x) => x.art === 'freigabe');
    if (f && a.status === 'freigegeben') { kinder.push(...absaetze(f.text)); frei++; luecke = false; }
    else if (!luecke) { kinder.push(new Paragraph({ children: [new TextRun({ text: '[ … noch nicht freigegeben … ]', color: '999999' })] })); luecke = true; }
  }
  const doc = new Document({ creator: buch.autor, title: buch.titel, sections: [{ children: kinder }] });
  await ereignis(db, userId, buchId, 'export_manuskript', { freigegeben: frei, gesamt: ab.length });
  return { datei: new Uint8Array(await Packer.toBuffer(doc)), name: `${buch.titel.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Manuskript'} - Manuskript.docx`, freigegeben: frei, gesamt: ab.length };
}

const KATEGORIE: Record<string, string> = {
  persoenlich_diktiert: 'Persönlich diktiert', persoenlich_geschrieben: 'Persönlich geschrieben', aus_diktat_redigiert: 'Aus persönlichem Diktat redaktionell bearbeitet',
  aus_eigenem_text_redigiert: 'Aus eigenem Text redaktionell bearbeitet', bestand: 'Übernommener Bestandsinhalt', gemischt: 'Gemischte Herkunft', unklar: 'Herkunft nicht eindeutig zugeordnet',
};

/** C: Entstehungsdokumentation – sachlich, ohne Zertifikat und ohne Prozentwert „menschlicher Kreativität“ */
export async function entstehungDocx(db: SupabaseClient, userId: string, buchId: string) {
  const { buch, ab, je } = await laden(db, userId, buchId);
  const { data: auf } = await db.from('spb_aufnahmen').select('dauer_s').eq('buch_id', buchId);
  const { data: ev } = await db.from('spb_ereignisse').select('id, hash, vorgaenger_hash').eq('buch_id', buchId).order('id');
  const kette = (ev ?? []) as { id: number; hash: string; vorgaenger_hash: string | null }[];
  const ketteOk = kette.every((e, i) => i === 0 ? e.vorgaenger_hash === null : e.vorgaenger_hash === kette[i - 1].hash);
  const kosten = await kostenBuch(db, userId, buchId);
  const minuten = Math.round(((auf ?? []) as { dauer_s: number | null }[]).reduce((s, r) => s + Number(r.dauer_s ?? 0), 0) / 60);
  const zaehl: Record<string, number> = {};
  const zaehlAbsatz: Record<string, number> = {};
  const p = (t: string, o: { fett?: boolean; grau?: boolean } = {}) => new Paragraph({ spacing: { after: 120 }, children: [new TextRun({ text: t, bold: o.fett, color: o.grau ? '666666' : undefined, size: 21 })] });
  const zeilen: Paragraph[] = [];
  for (const a of ab) {
    const fs = je.get(a.id) ?? [];
    const frei = [...fs].reverse().find((x) => x.art === 'freigabe');
    const kat = frei?.aenderungen?.herkunft?.kategorie ?? (a.status === 'freigegeben' ? 'unklar' : null);
    if (kat) zaehl[kat] = (zaehl[kat] ?? 0) + 1;
    const diktate = fs.filter((x) => x.art === 'rohtranskript').length;
    const geschrieben = fs.filter((x) => x.art === 'geschrieben').length;
    const lekt = fs.filter((x) => x.art === 'lektorat');
    zeilen.push(p(`Kapitel ${a.kapitel_nr}, Abschnitt ${a.pos + 1}: ${a.status === 'freigegeben' ? 'freigegeben' : a.status}${kat ? ` · ${KATEGORIE[kat] ?? kat}` : ''}` +
      ` · ${diktate} Diktat(e), ${geschrieben} eigene Textfassung(en), ${lekt.length} Lektorat(e)${lekt.length ? ` (Stufe ${[...new Set(lekt.map((l) => l.stufe))].join('/')})` : ''}` +
      (frei ? ` · Freigabe ${new Date(frei.created_at).toLocaleString('de-DE')}` : '')));
    for (const x of frei?.aenderungen?.absaetze ?? []) {
      zaehlAbsatz[x.herkunft] = (zaehlAbsatz[x.herkunft] ?? 0) + 1;
      zeilen.push(p(`   Absatz ${x.absatz}: ${ABSATZ_HERKUNFT[x.herkunft as AbsatzHerkunft] ?? x.herkunft} – „${x.anfang}${x.anfang.length >= 80 ? ' …' : ''}“`, { grau: true }));
    }
  }
  const kinder = [
    new Paragraph({ heading: HeadingLevel.TITLE, children: [new TextRun(`Entstehungsdokumentation – ${buch.titel}`)] }),
    p(`Autor: ${buch.autor} · Stand: ${new Date().toLocaleString('de-DE')} · Werkzeug: Selfpublishbot Autorenwerkstatt`),
    p(`Strenger Verlagsmodus: ${buch.verlagsmodus ? 'ja' : 'nein'}`),
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Zusammenfassung')] }),
    p(`${ab.length} Abschnitte, davon ${ab.filter((a) => a.status === 'freigegeben').length} vom Autor bewusst freigegeben. Gesamte Diktatdauer: ${minuten} Minuten.`),
    ...Object.entries(zaehl).map(([k, n]) => p(`${KATEGORIE[k] ?? k}: ${n} Abschnitt(e)`)),
    ...(Object.keys(zaehlAbsatz).length ? [p('Herkunft je Absatz (freigegebene Abschnitte):', { fett: true }), ...Object.entries(zaehlAbsatz).map(([k, n]) => p(`${ABSATZ_HERKUNFT[k as AbsatzHerkunft] ?? k}: ${n} Absatz/Absätze`))] : []),
    p(`Ereignisprotokoll: ${kette.length} Einträge, Hash-Kette ${ketteOk ? 'lückenlos' : 'mit Unstimmigkeiten'}${kette.length ? `, letzter Hash ${kette[kette.length - 1].hash}` : ''}.`),
    p(`Variable KI-Kosten (kalkuliert): ${(kosten.gesamt_cent / 100).toFixed(2).replace('.', ',')} €`),
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Abschnitte')] }),
    ...zeilen,
    new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun('Methode und Grenzen')] }),
    p('Die Herkunftskategorie (je Abschnitt und je Absatz) beruht auf dem Wortabgleich zwischen freigegebener Fassung, eigenem Diktat bzw. eigenem Text und dem ursprünglichen Manuskript. Je Absatz: mindestens 95 % der Wörter im eigenen Text = selbst eingesprochen bzw. geschrieben, ab 60 % = aus eigenen Worten redigiert, ab 80 % im Manuskript = übernommen, sonst nicht belegt. KI-Unterstützung (Transkription, Sprachlektorat) ist je Fassung mit Modell- und Promptversion protokolliert.', { grau: true }),
    p('Diese Dokumentation ist kein Zertifikat und kein Nachweis einer urheberrechtlich geschützten menschlichen Schöpfung. Die Hash-Kette zeigt nachträgliche Änderungen am Protokoll an, belegt aber weder Zeitpunkt noch Identität. Ob ein Verlagsvertrag erfüllt ist, entscheidet der Vertrag, nicht diese Dokumentation.', { grau: true }),
  ];
  const doc = new Document({ creator: buch.autor, title: `Entstehung – ${buch.titel}`, sections: [{ children: kinder }] });
  await ereignis(db, userId, buchId, 'export_entstehung', { abschnitte: ab.length });
  return { datei: new Uint8Array(await Packer.toBuffer(doc)), name: `${buch.titel.replace(/[^\p{L}\p{N} _-]/gu, '').trim() || 'Buch'} - Entstehung.docx` };
}
