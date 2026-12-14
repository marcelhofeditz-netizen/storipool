// Kopie aus der bot-vorlage (src/lib/familie.ts, Kern) – dort pflegen und hierher kopieren. Bot-Familie (Marcel 13.12.2026): Geschwister passend zum Thema empfehlen, in Claude/ChatGPT die passenden
// Connectoren zusammen nutzen, und – nur mit Zustimmung – eine Zusammenfassung per Link an einen Geschwister-Bot übergeben.
// Rein, getestet in src/__tests__/familie.test.ts. Die Übergabe steckt nur im #-Teil des Links (geht nie an einen Server)
// und wird nirgends gespeichert; der Ziel-Bot zeigt sie und übernimmt sie erst nach einem Klick des Nutzers.

export interface Geschwister {
  id: string;
  name: string;
  figur: string;
  wofuer: string;
  url: string;
  /** Connector-Adresse für Claude/ChatGPT */
  mcp: string;
  /** Ziel-Bot kann Übergaben über /weiter annehmen */
  weiter: boolean;
}

export const FAMILIE: readonly Geschwister[] = [
  { id: 'architektenbot', name: 'Architektenbot', figur: 'Bob, der Biber', wofuer: 'Grundstück, Baurecht, Baumasse und Machbarkeit', url: 'https://www.architektenbot.de', mcp: 'https://www.architektenbot.de/mcp', weiter: true },
  { id: 'gutachterbot', name: 'Gutachterbot', figur: 'Flo, der Fuchs', wofuer: 'Wertindikation, Restnutzungsdauer, Kaufpreisaufteilung', url: 'https://www.gutachterbot.de', mcp: 'https://www.gutachterbot.de/mcp', weiter: true },
  { id: 'baufinanzierungsbot', name: 'Baufinanzierungsbot', figur: 'Bruno, der Bär', wofuer: 'Zinsen, Rate, Förderung und Finanzierungsplan', url: 'https://www.baufinanzierungsbot.de', mcp: 'https://www.baufinanzierungsbot.de/mcp', weiter: true },
  { id: 'energieberaterbot', name: 'Energieberaterbot', figur: 'Kim, der Kolibri', wofuer: 'Energieausweis, Heizung, PV und Sanierungsförderung', url: 'https://www.energieberaterbot.de', mcp: 'https://www.energieberaterbot.de/mcp', weiter: true },
  { id: 'handwerksbot', name: 'Handwerksbot', figur: 'Max, der Maulwurf', wofuer: 'Kosten je Gewerk, Angebote prüfen, Fachbetriebe anfragen', url: 'https://www.handwerksbot.de', mcp: 'https://www.handwerksbot.de/mcp', weiter: true },
  { id: 'paragrafenbot', name: 'Paragrafenbot', figur: 'Jule, die Eule', wofuer: 'Rechtsfragen ordnen, Fristen, Schreiben, Anwalt finden', url: 'https://www.paragrafenbot.de', mcp: 'https://www.paragrafenbot.de/mcp', weiter: true },
  { id: 'verwaltungsbot', name: 'Verwaltungsbot', figur: 'Dirk, der Dachs', wofuer: 'Miet- und WEG-Verwaltung, Nebenkosten, Mieterhöhung', url: 'https://www.verwaltungsbot.de', mcp: 'https://www.verwaltungsbot.de/mcp', weiter: true },
  { id: 'elsterbot', name: 'Fiskusbot', figur: 'Elli, die Elster', wofuer: 'Steuererklärung selbst machen und senden', url: 'https://www.fiskusbot.de', mcp: 'https://www.fiskusbot.de/mcp', weiter: true },
  { id: 'finanzenbot', name: 'Finanzenbot', figur: 'Finn', wofuer: 'Konten, Abos, Fixkosten und Liquidität', url: 'https://www.finanzenbot.de', mcp: 'https://www.finanzenbot.de/mcp', weiter: true },
  { id: 'selfpublishbot', name: 'Selfpublishbot', figur: 'Bernd', wofuer: 'Eigenes Buch oder Hörbuch schreiben und veröffentlichen', url: 'https://www.selfpublishbot.de', mcp: 'https://www.selfpublishbot.de/mcp', weiter: true },
  { id: 'trainingsbot', name: 'Trainingsbot', figur: 'Bot', wofuer: 'Arbeiten mit KI lernen, Prüfungen vorbereiten', url: 'https://www.trainingsbot.de', mcp: 'https://www.trainingsbot.de/mcp', weiter: true },
];

export interface ThemenPaket { id: string; titel: string; bots: readonly string[] }

export const THEMEN_PAKETE: readonly ThemenPaket[] = [
  { id: 'kaufen', titel: 'Immobilie kaufen', bots: ['gutachterbot', 'baufinanzierungsbot', 'energieberaterbot', 'handwerksbot', 'paragrafenbot'] },
  { id: 'bauen', titel: 'Bauen und entwickeln', bots: ['architektenbot', 'baufinanzierungsbot', 'handwerksbot', 'energieberaterbot', 'gutachterbot'] },
  { id: 'sanieren', titel: 'Sanieren und modernisieren', bots: ['energieberaterbot', 'handwerksbot', 'baufinanzierungsbot', 'elsterbot'] },
  { id: 'vermieten', titel: 'Vermieten und verwalten', bots: ['verwaltungsbot', 'elsterbot', 'paragrafenbot', 'handwerksbot'] },
  { id: 'verkaufen', titel: 'Immobilie bewerten oder verkaufen', bots: ['gutachterbot', 'paragrafenbot', 'elsterbot'] },
  { id: 'finanzen', titel: 'Steuern und Finanzen', bots: ['elsterbot', 'finanzenbot', 'paragrafenbot'] },
  { id: 'buch', titel: 'Buch oder Hörbuch', bots: ['selfpublishbot', 'paragrafenbot', 'trainingsbot'] },
  { id: 'lernen', titel: 'Mit KI arbeiten lernen', bots: ['trainingsbot'] },
];

export const geschwister = (id: string) => FAMILIE.find((g) => g.id === id);

/** Pakete, in denen dieser Bot vorkommt – mit allen Geschwistern darin. */
export function paketeFuer(slug: string, thema?: string): { titel: string; bots: Geschwister[] }[] {
  return THEMEN_PAKETE.filter((p) => (thema ? p.id === thema : p.bots.includes(slug)))
    .map((p) => ({ titel: p.titel, bots: p.bots.map(geschwister).filter((g): g is Geschwister => !!g) }));
}

const EMAIL = /[^\s@]+@[^\s@]+\.[a-z]{2,}/i;
const TELEFON = /(\+|00)\d[\d\s/-]{6,}\d|\b0\d{2,5}[\s/-]?\d{4,}\b/;
const IBAN = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\b/;
const STEUER_ID = /\b\d{11}\b|\b\d{2,3}\/\d{3,4}\/\d{4,5}\b/;

/** Was nicht in eine Übergabe gehört (Kontakt-, Bank- und Steuerdaten). */
export function sensibleDaten(text: string): string[] {
  const f: string[] = [];
  if (EMAIL.test(text)) f.push('E-Mail-Adresse');
  if (TELEFON.test(text)) f.push('Telefonnummer');
  if (IBAN.test(text)) f.push('Bankverbindung');
  if (STEUER_ID.test(text)) f.push('Steuer-ID oder Steuernummer');
  return f;
}

export const UEBERGABE_MAX = 1200;

const b64 = (s: string) => Buffer.from(s, 'utf8').toString('base64url');

/** Link zur Übergabe: Ziel/weiter#u=<base64url({v, t})>. Nur der #-Teil trägt den Text – er erreicht nie einen Server. */
export function uebergabeLink(von: string, ziel: string, text: string): { ok: true; link: string } | { ok: false; fehler: string } {
  const z = geschwister(ziel);
  if (!z) return { ok: false, fehler: 'Unbekannter Ziel-Bot.' };
  if (ziel === von) return { ok: false, fehler: 'Das ist dieser Bot selbst.' };
  if (!z.weiter) return { ok: false, fehler: `${z.name} nimmt Übergaben noch nicht an – Link zur Website oder Connector nennen.` };
  const t = text.trim();
  if (t.length < 20) return { ok: false, fehler: 'Zusammenfassung zu kurz.' };
  if (t.length > UEBERGABE_MAX) return { ok: false, fehler: `Zusammenfassung höchstens ${UEBERGABE_MAX} Zeichen.` };
  const s = sensibleDaten(t);
  if (s.length) return { ok: false, fehler: `Bitte ohne ${s.join(', ')} – das gehört nicht in die Übergabe.` };
  return { ok: true, link: `${z.url}/weiter#u=${b64(JSON.stringify({ v: von, t }))}` };
}

/** Gegenstück im Ziel-Bot (läuft im Browser): #u=… lesen und prüfen. */
export function uebergabeLesen(hash: string): { von: Geschwister; text: string } | null {
  const m = /(?:^#|&)u=([A-Za-z0-9_-]{10,4000})/.exec(hash);
  if (!m) return null;
  try {
    const roh = m[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(Array.from(atob(roh + '==='.slice((roh.length + 3) % 4)), (c) => `%${c.charCodeAt(0).toString(16).padStart(2, '0')}`).join(''));
    const o = JSON.parse(json) as { v?: unknown; t?: unknown };
    const von = typeof o.v === 'string' ? geschwister(o.v) : undefined;
    const text = typeof o.t === 'string' ? o.t.trim().slice(0, UEBERGABE_MAX) : '';
    if (!von || text.length < 20 || sensibleDaten(text).length) return null;
    return { von, text };
  } catch { return null; }
}

/** Pflichtabschnitt in den Instructions. */
export function familieAnleitung(slug: string, origin: string): string {
  if (!geschwister(slug)) return ''; // Bots außerhalb der Familie (z. B. englischsprachige) bekommen keinen Abschnitt
  const paket = paketeFuer(slug).flatMap((p) => p.bots).filter((g, i, a) => g.id !== slug && a.findIndex((x) => x.id === g.id) === i);
  const liste = paket.map((g) => `${g.name} (${g.figur}: ${g.wofuer})`).join('; ');
  return `Geschwister-Bots (Marcel 13.12.2026, alle von der Dr. Hofeditz Real Estate GmbH): ${liste || 'siehe ' + origin + '/familie'}. Berührt die Frage ein Thema, das ein Geschwister-Bot mit eigenen Daten besser kann, nenne ihn einmal kurz und sag, dass er zur selben Familie gehört – nie drängen, nie bei ernsten Themen. In Claude oder ChatGPT: empfehlen, die passenden Connectoren dazu zu verbinden (Themen-Pakete und Adressen mit dem Werkzeug ${slug}_familie, aktion pakete, oder unter ${origin}/familie) – dann reicht die KI die Infos selbst weiter. Außerhalb von Claude/ChatGPT (Website, App) kannst du eine Übergabe anbieten: kurze Zusammenfassung ohne Namen, Kontakt-, Bank- oder Steuerdaten schreiben, dem Nutzer zeigen, erst nach seinem ausdrücklichen Ja ${slug}_familie mit aktion uebergabe und bestaetigt: true aufrufen und den Link weitergeben. Nichts wird gespeichert; ohne Zustimmung nie etwas weitergeben.`;
}
