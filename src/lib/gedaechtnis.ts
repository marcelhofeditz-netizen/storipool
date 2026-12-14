// KERN – Gedächtnis und Chats auf allen Geräten (Marcel 13.12.2026, „alles wie Claude – jeder entscheidet selbst“).
// Beides ist standardmäßig AUS. Der Nutzer schaltet es im Konto selbst ein (Einwilligung mit Version); Ausschalten löscht
// die gespeicherten Daten sofort. Reine Regeln, getestet in src/__tests__/gedaechtnis.test.ts.
const BOT = { name: 'der Selfpublishbot', slug: 'selfpublishbot' };

export const GEDAECHTNIS_VERSION = 'G2-2026-12-13';
export const SYNC_VERSION = 'S2-2026-12-13';
export const MAX_EINTRAEGE = 60;
export const MAX_EINTRAG = 300;
export const MAX_CHATS_SERVER = 100;
/** ≈ 1,5 MB je Chat (Text-Verlauf; Bilder und PDFs ersetzt der Browser bzw. die App vorher durch Platzhalter) */
export const MAX_CHAT_BYTES = 1_500_000;

export const GEDAECHTNIS_TEXT = `Gedächtnis einschalten: ${BOT.name} merkt sich Eckdaten, die du im Chat nennst (z. B. wofür du den Bot nutzt oder wie du angesprochen werden willst), und nutzt sie in späteren Chats – in der App, auf der Website und in Claude/ChatGPT. Gespeichert wird nur Text, den du jederzeit im Konto einsehen und einzeln löschen kannst; Ausweis-, Steuer- und Kontonummern werden nie gespeichert, Gesundheitsangaben merkt sich der Bot nicht. Die Eckdaten gehen wie deine Nachrichten an unseren KI-Dienstleister (Anthropic, USA), damit die Antwort zu dir passt. Rechtsgrundlage ist diese Einwilligung; du kannst sie jederzeit durch Ausschalten widerrufen – das löscht alles sofort.`;
export const SYNC_TEXT = `Chats auf allen Geräten: Deine Chats werden zusätzlich verschlüsselt übertragen und auf unserem Server in Frankfurt gespeichert, damit du sie auf Handy und Computer siehst. Bilder und PDFs bleiben auf dem Gerät. Gespeichert wird alles, was im Chat steht – auch besondere Angaben, die du selbst hineinschreibst (z. B. zu Gesundheit); dafür gilt diese Einwilligung ausdrücklich. Du kannst sie jederzeit durch Ausschalten widerrufen. Ausschalten löscht die Chats auf dem Server sofort; auf deinem Gerät bleiben sie.`;

export interface Eintrag { id: string; text: string; erstellt_at: string }

/** Nummern, die nie gespeichert werden: IBAN, Steuer-ID (11 Ziffern), Steuernummer, Kartennummern, Ausweis-ähnliche Kennungen. */
const VERBOTEN: [RegExp, string][] = [
  [/\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){3,7}\b/i, 'IBAN'],
  [/\b\d{2,3}\s?\/\s?\d{3,4}\s?\/\s?\d{4,5}\b/, 'Steuernummer'],
  [/\b(?:\d[ -]?){13,19}\b/, 'Karten- oder Kontonummer'],
  [/\b\d{11}\b/, 'Steuer-ID'],
  [/\b(?:passwort|kennwort|pin|tan)\s*[:=]/i, 'Zugangsdaten'],
];

export function eintragBereinigen(roh: unknown): { ok: true; text: string } | { ok: false; grund: string } {
  if (typeof roh !== 'string') return { ok: false, grund: 'Text fehlt.' };
  const text = roh.replace(/\s+/g, ' ').trim();
  if (text.length < 3) return { ok: false, grund: 'Zu kurz.' };
  if (text.length > MAX_EINTRAG) return { ok: false, grund: `Höchstens ${MAX_EINTRAG} Zeichen.` };
  for (const [re, was] of VERBOTEN) if (re.test(text)) return { ok: false, grund: `${was} wird nie im Gedächtnis gespeichert.` };
  return { ok: true, text };
}

/** Block für den System-Prompt, wenn das Gedächtnis an ist. */
export function gedaechtnisBlock(eintraege: Pick<Eintrag, 'text'>[]): string {
  const liste = eintraege.slice(0, MAX_EINTRAEGE).map((e) => `- ${e.text}`).join('\n');
  return [
    `Gedächtnis (vom Nutzer eingeschaltet): ${liste ? `Das weißt du aus früheren Chats:\n${liste}` : 'Noch nichts gespeichert.'}`,
    `Nutze diese Eckdaten nur, wo sie die Antwort wirklich verbessern – nicht aufzählen, nicht „ich erinnere mich“ sagen. Nennt der Nutzer etwas Dauerhaftes über sich, das später hilft (Rolle, Ziele, wie er arbeitet, Vorlieben für Antworten), speichere es kurz in seinen Worten mit ${BOT.slug}_gedaechtnis (aktion merken) und erwähne in einem Halbsatz, dass du es dir gemerkt hast – ohne Nachfrage, aber nie Gesundheits-, Ausweis-, Steuer- oder Kontodaten, nie Beträge aus Unterlagen und nie etwas über Dritte. Sagt er „vergiss das“, lösche es (aktion vergessen). Widerspricht eine neue Angabe einem Eintrag, ersetze ihn.`,
  ].join('\n');
}

// ---------------- Vorschläge nach einer Antwort (wie Claude) ----------------

export const VORSCHLAG_REGEL = 'Wenn es sinnvoll weitergeht, hänge ganz am Ende deiner Antwort genau eine Zeile an: [[VORSCHLAEGE: Frage 1 | Frage 2 | Frage 3]] – zwei bis drei kurze nächste Schritte aus Sicht des Nutzers (höchstens 60 Zeichen je Vorschlag, in Ich-Form oder als Bitte, z. B. „Rechne das für 2026 durch“). Nicht bei Rückfragen an den Nutzer, nicht bei Fehlern. Die Zeile wird nicht angezeigt, sondern als Knöpfe.';

const MARKER = /\n?\s*\[\[VORSCHL(?:AE|Ä)GE:([^\]]*)\]\]\s*$/i;

export function vorschlaegeAus(text: string): { text: string; vorschlaege: string[] } {
  const m = text.match(MARKER);
  if (!m) return { text, vorschlaege: [] };
  const vorschlaege = m[1].split('|').map((s) => s.replace(/\s+/g, ' ').trim()).filter((s) => s.length >= 3).map((s) => s.slice(0, 80)).slice(0, 3);
  return { text: text.slice(0, m.index).trimEnd(), vorschlaege };
}

/** Während des Streamens: angefangenen Marker ausblenden */
export function ohneVorschlagMarker(text: string): string {
  const i = text.lastIndexOf('[[');
  if (i < 0) return text;
  const rest = text.slice(i).toUpperCase().replace('Ä', 'AE');
  const ziel = '[[VORSCHLAEGE:';
  const n = Math.min(rest.length, ziel.length);
  return rest.slice(0, n) === ziel.slice(0, n) ? text.slice(0, i).trimEnd() : text;
}

// ---------------- Chats auf dem Server (nur nach Einwilligung) ----------------

export interface ServerChat { id: string; titel: string; ts: number; verlauf: unknown[]; anzeige: unknown[] }

export function chatPruefen(roh: unknown): { ok: true; chat: ServerChat } | { ok: false; grund: string } {
  if (!roh || typeof roh !== 'object') return { ok: false, grund: 'Ungültig.' };
  const c = roh as Record<string, unknown>;
  if (typeof c.id !== 'string' || !/^[a-z0-9]{6,40}$/i.test(c.id)) return { ok: false, grund: 'Ungültige Chat-ID.' };
  if (!Array.isArray(c.verlauf) || !Array.isArray(c.anzeige)) return { ok: false, grund: 'Verlauf fehlt.' };
  const ts = Number(c.ts);
  if (!Number.isFinite(ts) || ts <= 0) return { ok: false, grund: 'Zeitstempel fehlt.' };
  const titel = (typeof c.titel === 'string' ? c.titel : 'Chat').replace(/\s+/g, ' ').trim().slice(0, 120) || 'Chat';
  // Anhänge nie auf den Server: Bild-/PDF-/Datei-Blöcke durch Platzhalter ersetzen
  const verlauf = (c.verlauf as unknown[]).map((m) => {
    if (!m || typeof m !== 'object') return m;
    const msg = m as { role?: unknown; content?: unknown };
    if (!Array.isArray(msg.content)) return m;
    return { ...msg, content: msg.content.map((b) => (b && typeof b === 'object' && ['image', 'document', 'datei'].includes(String((b as { type?: unknown }).type)) ? { type: 'text', text: '[Anhang – liegt nur auf dem Gerät]' } : b)) };
  });
  const chat = { id: c.id, titel, ts, verlauf, anzeige: c.anzeige as unknown[] };
  if (JSON.stringify(chat).length > MAX_CHAT_BYTES) return { ok: false, grund: 'Chat zu groß für den Abgleich.' };
  return { ok: true, chat };
}
