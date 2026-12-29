// Reine Logik (getestet in src/__tests__/partnerbereich.test.ts): Partnerbereich für Profis hinter dem Experten-Knopf.
// Partner pflegen Profil, Preise und Unterlagen (Kostenvoranschläge, Preislisten, Fotos, Nachweis) selbst –
// im Browser unter /partner oder per Connector. Aktiv (Anfragen bekommen) erst nach Prüfung der Erlaubnis durch das Team.

export const DATEI_ARTEN = {
  kostenvoranschlag: 'Kostenvoranschlag / Angebot',
  preisliste: 'Preisliste',
  foto: 'Projektfoto',
  logo: 'Logo',
  nachweis: 'Nachweis (Erlaubnis, Handwerksrolle, Gewerbeanmeldung …)',
  sonstiges: 'Sonstiges',
} as const;
export type DateiArt = keyof typeof DATEI_ARTEN;
export const DATEI_ART_LISTE = Object.keys(DATEI_ARTEN) as [DateiArt, ...DateiArt[]];

export const DATEI_MAX_BYTES = 25 * 1024 * 1024;
const ERLAUBTE_ENDUNGEN = ['pdf', 'jpg', 'jpeg', 'png', 'webp', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt'];

/** Dateiname säubern (nur Buchstaben, Ziffern, Punkt, Bindestrich, Unterstrich) und Endung prüfen. */
export function dateiPruefen(name: string, groesse: number): { ok: true; name: string } | { ok: false; fehler: string } {
  const endung = (name.split('.').pop() ?? '').toLowerCase();
  if (!ERLAUBTE_ENDUNGEN.includes(endung)) {
    return { ok: false, fehler: endung === 'heic' ? 'HEIC geht nicht – bitte als JPG speichern (iPhone: Einstellungen › Kamera › Formate › Maximale Kompatibilität).' : 'Erlaubt sind PDF, Bilder (JPG/PNG/WebP), Word, Excel, CSV.' };
  }
  if (!Number.isFinite(groesse) || groesse <= 0) return { ok: false, fehler: 'Datei ist leer.' };
  if (groesse > DATEI_MAX_BYTES) return { ok: false, fehler: 'Höchstens 25 MB je Datei.' };
  const basis = name.slice(0, name.length - endung.length - 1).replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/Ä/g, 'Ae').replace(/Ö/g, 'Oe').replace(/Ü/g, 'Ue').replace(/ß/g, 'ss')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w.-]+/g, '_').replace(/_+/g, '_').replace(/^[_.]+|[_.]+$/g, '').slice(0, 80) || 'datei';
  return { ok: true, name: `${basis}.${endung}` };
}

/** Speicherpfad im privaten Bucket: <partner_id>/<zufall>-<name> – nur von uns erzeugt, nie vom Client übernommen. */
export function dateiPfad(partnerId: string, zufall: string, name: string): string {
  return `${partnerId}/${zufall}-${name}`;
}
export function pfadGehoertPartner(pfad: string, partnerId: string): boolean {
  return pfad.startsWith(`${partnerId}/`) && !pfad.includes('..') && pfad.split('/').length === 2;
}

export interface PreisPosition { position: string; einheit: string; preis_netto: number; bereich?: string; quelle?: string }

/** Preis aus Text: „45“, „45,50 €“, „1.250,00“ → Zahl in Euro (netto). */
export function preisZahl(v: unknown): number | null {
  if (typeof v === 'number') return Number.isFinite(v) && v >= 0 && v < 10_000_000 ? Math.round(v * 100) / 100 : null;
  const s = String(v ?? '').replace(/[€\s]|eur/gi, '');
  if (!s) return null;
  // „1.250“ ist der Tausenderpunkt (1250 €), nicht 1,25 €
  const norm = /,\d{1,2}$/.test(s) || /^[1-9]\d{0,2}(\.\d{3})+$/.test(s) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
  const n = Number(norm);
  return Number.isFinite(n) && n >= 0 && n < 10_000_000 ? Math.round(n * 100) / 100 : null;
}

/** Preisliste prüfen: höchstens 300 Positionen, jede mit Bezeichnung, Einheit und Netto-Preis. */
export function preiseBereinigen(liste: unknown): { preise: PreisPosition[]; fehler: string[] } {
  const fehler: string[] = [];
  const preise: PreisPosition[] = [];
  if (!Array.isArray(liste)) return { preise, fehler: ['Preise müssen eine Liste sein.'] };
  for (const [i, roh] of liste.slice(0, 300).entries()) {
    const r = (roh ?? {}) as Record<string, unknown>;
    const position = String(r.position ?? '').trim().slice(0, 160);
    const einheit = String(r.einheit ?? '').trim().slice(0, 30) || 'pauschal';
    const preis = preisZahl(r.preis_netto);
    if (!position || preis === null) { fehler.push(`Zeile ${i + 1}: Bezeichnung oder Preis fehlt.`); continue; }
    const p: PreisPosition = { position, einheit, preis_netto: preis };
    if (r.bereich) p.bereich = String(r.bereich).trim().slice(0, 80);
    if (r.quelle) p.quelle = String(r.quelle).trim().slice(0, 120);
    preise.push(p);
  }
  if (liste.length > 300) fehler.push('Höchstens 300 Positionen – der Rest wurde nicht übernommen.');
  return { preise, fehler };
}

/** Eingabe im Browser: eine Zeile je Position „Bezeichnung; Einheit; Preis netto[; Bereich]“. */
export function preiseAusText(text: string): { preise: PreisPosition[]; fehler: string[] } {
  const zeilen = text.split(/\r?\n/).map((z) => z.trim()).filter((z) => z && !z.startsWith('#'));
  const roh = zeilen.map((z) => {
    const [position, einheit, preis_netto, bereich] = z.split(/\s*[;|\t]\s*/);
    return { position, einheit, preis_netto, bereich };
  });
  return preiseBereinigen(roh);
}

export function preiseAlsText(preise: PreisPosition[]): string {
  return preise.map((p) => [p.position, p.einheit, p.preis_netto.toFixed(2).replace('.', ','), p.bereich ?? ''].join('; ').replace(/; $/, '')).join('\n');
}

export interface ProfilEingabe { name?: unknown; firma?: unknown; telefon?: unknown; website?: unknown; region?: unknown; beschreibung?: unknown; leistungen?: unknown }

/** Profilfelder kürzen und prüfen. Leistungen als Liste oder kommagetrennt. Nicht gesetzte Felder bleiben weg. */
export function profilBereinigen(e: ProfilEingabe): { profil: Record<string, string | string[] | null>; fehler: string | null } {
  const profil: Record<string, string | string[] | null> = {};
  const feld = (k: keyof ProfilEingabe, max: number) => {
    if (e[k] === undefined) return;
    const v = String(e[k] ?? '').trim().slice(0, max);
    profil[k] = v || null;
  };
  feld('name', 120); feld('firma', 160); feld('telefon', 40); feld('region', 200); feld('beschreibung', 2000);
  if (e.website !== undefined) {
    const w = String(e.website ?? '').trim().slice(0, 200);
    if (w && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(w)) return { profil, fehler: 'Website bitte als Adresse wie www.firma.de angeben.' };
    profil.website = w ? (w.startsWith('http') ? w : `https://${w}`) : null;
  }
  if (e.leistungen !== undefined) {
    const l = Array.isArray(e.leistungen) ? e.leistungen.map(String) : String(e.leistungen ?? '').split(/[,\n;]/);
    profil.leistungen = [...new Set(l.map((x) => x.trim().slice(0, 80)).filter(Boolean))].slice(0, 40);
  }
  if (profil.name === null) return { profil, fehler: 'Name darf nicht leer sein.' };
  return { profil, fehler: null };
}

/** Wie vollständig ist das Profil? Für die Checkliste oben im Partnerbereich. */
export function profilCheckliste(p: { firma?: string | null; region?: string | null; beschreibung?: string | null; leistungen?: string[] | null; preise?: unknown[] | null; telefon?: string | null }, dateien: { art: string }[]) {
  const hat = (a: string) => dateien.some((d) => d.art === a);
  return [
    { punkt: 'Firma und Telefon', erledigt: Boolean(p.firma && p.telefon) },
    { punkt: 'Leistungen und Einsatzgebiet', erledigt: Boolean(p.leistungen?.length && p.region) },
    { punkt: 'Kurzbeschreibung', erledigt: Boolean(p.beschreibung) },
    { punkt: 'Preise oder Kostenvoranschläge', erledigt: Boolean(p.preise?.length) || hat('kostenvoranschlag') || hat('preisliste') },
    { punkt: 'Nachweis der Erlaubnis', erledigt: hat('nachweis') },
  ];
}
