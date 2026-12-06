// Nur serverseitig: Autorenarchiv als ZIP – alles, was zum Buch gehört, in einer Datei für den Autor.
// Liegt danach im privaten Speicher; der Autor bekommt einen zeitlich begrenzten Download-Link.
import type { SupabaseClient } from '@supabase/supabase-js';
import { createHash } from 'crypto';
import { strToU8, zipSync, type Zippable } from 'fflate';
import { eigenesBuch } from '../buecher';
import { ereignis } from './daten';
import { entstehungDocx, manuskriptDocx } from './export';
import { profilLesen } from './profil';

const BUCKET = 'werkstatt';
export const MAX_AUDIO_BYTES = 600 * 1024 * 1024; // je Archiv-Lauf
export const TEIL_BYTES = 45 * 1024 * 1024; // je ZIP-Datei (Upload-Grenze des Speichers)

const ART: Record<string, string> = {
  rohtranskript: 'Diktat (Rohtranskript)', korrigiertes_transkript: 'Korrigiertes Transkript', geschrieben: 'Selbst geschrieben', lektorat: 'Lektorat',
  ki_vorschlag: 'KI-Vorschlag', autorenfassung: 'Autorenfassung', freigabe: 'Freigabe',
};

interface A { id: string; kapitel_nr: number; kapitel_titel: string | null; pos: number; status: string; original: string; original_hash: string; eltern_ids: string[] | null; created_at: string }
interface F { id: string; abschnitt_id: string; art: string; text: string; basis_id: string | null; aufnahme_id: string | null; stufe: number | null; modell: string | null; prompt_version: string | null; aenderungen: unknown; fragen: unknown; created_at: string }
interface Au { id: string; abschnitt_id: string | null; pfad: string; format: string; dauer_s: number | null; bytes: number | null; sha256: string; created_at: string }

const nr = (n: number, l = 3) => String(n).padStart(l, '0');
const sauber = (t: string) => t.replace(/[^\p{L}\p{N} _-]/gu, '').trim().slice(0, 60) || 'Buch';

async function alle<T>(q: (von: number, bis: number) => PromiseLike<{ data: unknown[] | null }>): Promise<T[]> {
  const out: T[] = [];
  for (let von = 0; ; von += 1000) {
    const { data } = await q(von, von + 999);
    out.push(...((data ?? []) as T[]));
    if (!data || data.length < 1000) break;
  }
  return out;
}

/** Markdown je Abschnitt: Original mit Prüfsumme, danach alle Fassungen in zeitlicher Reihenfolge */
export function abschnittMarkdown(a: A, fs: F[], aufnahmen: Au[]): string {
  const kopf = [
    `# ${a.kapitel_titel ?? `Kapitel ${a.kapitel_nr}`} – Abschnitt ${a.pos + 1}`,
    `Status: ${a.status} · Abschnitt-ID: ${a.id}`,
    a.eltern_ids?.length ? `Hervorgegangen aus: ${a.eltern_ids.join(', ')}` : '',
    '', '## Original (unveränderlich)', `SHA-256: ${a.original_hash}`, '', a.original, '',
  ];
  const teile = fs.map((f, i) => [
    `## ${i + 1}. ${ART[f.art] ?? f.art}${f.stufe ? ` (Stufe ${f.stufe})` : ''}`,
    `Zeit: ${f.created_at} · Fassungs-ID: ${f.id}${f.basis_id ? ` · Basis: ${f.basis_id}` : ''}`,
    f.modell || f.prompt_version ? `Werkzeug: ${[f.modell, f.prompt_version].filter(Boolean).join(' · ')}` : '',
    f.aufnahme_id ? `Aufnahme: ${aufnahmen.find((x) => x.id === f.aufnahme_id)?.pfad.split('/').pop() ?? f.aufnahme_id}` : '',
    '', f.text, '',
    f.aenderungen && Object.keys(f.aenderungen as object).length ? `<details><summary>Details</summary>\n\n\`\`\`json\n${JSON.stringify(f.aenderungen, null, 2)}\n\`\`\`\n</details>\n` : '',
  ].filter((x) => x !== '').join('\n'));
  return [...kopf, ...teile].filter((x, i, l) => !(x === '' && l[i - 1] === '')).join('\n');
}

export function liesMich(p: { titel: string; autor: string; abschnitte: number; fassungen: number; aufnahmen: number; imArchiv: number; ereignisse: number; ketteOk: boolean }): string {
  return `AUTORENARCHIV – ${p.titel}
Autor: ${p.autor}
Erstellt: ${new Date().toISOString()} mit Selfpublishbot Autorenwerkstatt

INHALT
  Manuskript.docx           Freigegebene Fassungen als sauberes Verlagsmanuskript
  Entstehungsdokumentation  Zusammenfassung der Herkunft je Abschnitt und Absatz
  abschnitte/               Je Abschnitt: Original (mit SHA-256) und alle Fassungen in zeitlicher Reihenfolge (${p.abschnitte} Abschnitte, ${p.fassungen} Fassungen)
  Aufnahmen Teil N (ZIP)    Original-Sprachaufnahmen in eigenen ZIP-Dateien (${p.imArchiv} von ${p.aufnahmen} exportiert)
  aufnahmen.json            Alle Aufnahmen mit Dauer, Größe, Teil-Nummer und SHA-256 der Originaldatei
  protokoll.json            Ereignisprotokoll (${p.ereignisse} Einträge), Hash-Kette ${p.ketteOk ? 'lückenlos' : 'mit Unstimmigkeiten'}
  autorenprofil.json        Dein Autorenprofil (Stil, Anrede, Begriffe, Tabus)

PRÜFEN
  Aufnahmen: SHA-256 der Datei aus dem Aufnahmen-ZIP berechnen und mit aufnahmen.json vergleichen
             (z. B. „shasum -a 256 datei“ bzw. „certutil -hashfile datei SHA256“).
  Protokoll: Jeder Eintrag verweist mit vorgaenger_hash auf den Hash des vorherigen Eintrags.
             Eine Lücke oder Abweichung zeigt eine nachträgliche Änderung an.

GRENZEN
  Das Archiv ist kein Zertifikat und kein Nachweis einer urheberrechtlich geschützten Schöpfung.
  Die Hash-Kette zeigt Änderungen am Protokoll an, belegt aber weder Zeitpunkt noch Identität.
  Die Herkunftsangaben beruhen auf Wortabgleich, nicht auf „KI-Erkennung“.
`;
}

export async function archivErstellen(db: SupabaseClient, userId: string, buchId: string): Promise<{ teile: { name: string; url: string; bytes: number }[]; url: string; name: string; bytes: number; aufnahmen: number; aufnahmen_im_archiv: number; hinweis?: string }> {
  const buch = await eigenesBuch(db, userId, buchId);
  const ab = await alle<A>((v, b) => db.from('spb_abschnitte').select('id, kapitel_nr, kapitel_titel, pos, status, original, original_hash, eltern_ids, created_at').eq('buch_id', buchId).neq('status', 'archiviert').order('kapitel_nr').order('pos').range(v, b));
  const fs = await alle<F>((v, b) => db.from('spb_fassungen').select('id, abschnitt_id, art, text, basis_id, aufnahme_id, stufe, modell, prompt_version, aenderungen, fragen, created_at').eq('buch_id', buchId).order('created_at').range(v, b));
  const au = await alle<Au>((v, b) => db.from('spb_aufnahmen').select('id, abschnitt_id, pfad, format, dauer_s, bytes, sha256, created_at').eq('buch_id', buchId).order('created_at').range(v, b));
  const ev = await alle<{ id: number; abschnitt_id: string | null; art: string; daten: unknown; vorgaenger_hash: string | null; hash: string; created_at: string }>((v, b) => db.from('spb_ereignisse').select('id, abschnitt_id, art, daten, vorgaenger_hash, hash, created_at').eq('buch_id', buchId).order('id').range(v, b));
  const ketteOk = ev.every((e, i) => (i === 0 ? e.vorgaenger_hash === null : e.vorgaenger_hash === ev[i - 1].hash));

  const dateien: Zippable = {};
  const je = new Map<string, F[]>();
  for (const f of fs) je.set(f.abschnitt_id, [...(je.get(f.abschnitt_id) ?? []), f]);
  for (const a of ab) {
    dateien[`abschnitte/K${nr(a.kapitel_nr)}-A${nr(a.pos + 1)}.md`] = strToU8(abschnittMarkdown(a, je.get(a.id) ?? [], au));
  }

  // Aufnahmen in eigenen ZIP-Teilen (je höchstens TEIL_BYTES), Prüfsumme je Datei
  const stempel = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
  const titel = sauber(buch.titel);
  const teile: { name: string; url: string; bytes: number }[] = [];
  const hochladen = async (inhalt: Zippable, nummer: number | null) => {
    const zip = zipSync(inhalt, { level: nummer === null ? 6 : 0 });
    const datei = nummer === null ? 'archiv' : `aufnahmen-${nummer}`;
    const pfad = `${userId}/${buchId}/archiv/${stempel}-${datei}.zip`;
    const { error } = await db.storage.from(BUCKET).upload(pfad, zip, { contentType: 'application/zip', upsert: true });
    if (error) throw new Error('Archiv konnte nicht gespeichert werden');
    const name = nummer === null ? `${titel} - Autorenarchiv ${stempel.slice(0, 10)}.zip` : `${titel} - Aufnahmen Teil ${nummer} ${stempel.slice(0, 10)}.zip`;
    const { data: link } = await db.storage.from(BUCKET).createSignedUrl(pfad, 3600, { download: name });
    if (!link?.signedUrl) throw new Error('Download-Link konnte nicht erstellt werden');
    teile.push({ name, url: link.signedUrl, bytes: zip.length });
    return createHash('sha256').update(zip).digest('hex');
  };
  let summe = 0;
  let paket: Zippable = {};
  let paketBytes = 0;
  let teilNr = 1;
  const liste: (Au & { im_archiv: boolean; teil: number | null; sha256_geprueft: boolean | null })[] = [];
  for (const x of au) {
    if (summe + Number(x.bytes ?? 0) > MAX_AUDIO_BYTES) { liste.push({ ...x, im_archiv: false, teil: null, sha256_geprueft: null }); continue; }
    const { data } = await db.storage.from(BUCKET).download(x.pfad);
    if (!data) { liste.push({ ...x, im_archiv: false, teil: null, sha256_geprueft: null }); continue; }
    const bytes = new Uint8Array(await data.arrayBuffer());
    if (paketBytes && paketBytes + bytes.length > TEIL_BYTES) { await hochladen(paket, teilNr++); paket = {}; paketBytes = 0; }
    summe += bytes.length; paketBytes += bytes.length;
    const a = ab.find((y) => y.id === x.abschnitt_id);
    const name = `aufnahmen/${a ? `K${nr(a.kapitel_nr)}-A${nr(a.pos + 1)}-` : ''}${x.created_at.slice(0, 19).replace(/[:T]/g, '-')}.${x.pfad.split('.').pop()}`;
    paket[name] = [bytes, { level: 0 }];
    liste.push({ ...x, pfad: name, im_archiv: true, teil: teilNr, sha256_geprueft: createHash('sha256').update(bytes).digest('hex') === x.sha256 });
  }
  if (paketBytes) await hochladen(paket, teilNr);
  const imArchiv = liste.filter((x) => x.im_archiv).length;

  const [m, e] = await Promise.all([manuskriptDocx(db, userId, buchId), entstehungDocx(db, userId, buchId)]);
  dateien['Manuskript.docx'] = m.datei;
  dateien['Entstehungsdokumentation.docx'] = e.datei;
  dateien['aufnahmen.json'] = strToU8(JSON.stringify(liste, null, 2));
  dateien['protokoll.json'] = strToU8(JSON.stringify(ev, null, 2));
  const profil = await profilLesen(db, userId);
  dateien['autorenprofil.json'] = strToU8(JSON.stringify(profil, null, 2));
  dateien['LIESMICH.txt'] = strToU8(liesMich({ titel: buch.titel, autor: buch.autor, abschnitte: ab.length, fassungen: fs.length, aufnahmen: au.length, imArchiv, ereignisse: ev.length, ketteOk }));

  const sha = await hochladen(dateien, null);
  teile.unshift(teile.pop()!); // Hauptarchiv zuerst
  await ereignis(db, userId, buchId, 'export_archiv', { abschnitte: ab.length, fassungen: fs.length, aufnahmen: au.length, aufnahmen_im_archiv: imArchiv, teile: teile.length, sha256_hauptarchiv: sha });
  return {
    teile, url: teile[0].url, name: teile[0].name, bytes: teile.reduce((s, x) => s + x.bytes, 0), aufnahmen: au.length, aufnahmen_im_archiv: imArchiv,
    hinweis: imArchiv < au.length ? `${au.length - imArchiv} Aufnahmen passen nicht mehr ins Archiv (Grenze 600 MB je Export) – sie bleiben im Konto gespeichert und sind in aufnahmen.json aufgeführt.` : undefined,
  };
}
