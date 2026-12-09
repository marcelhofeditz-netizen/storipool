// KERN – Unterlagen aus dem Chat (Excel, Word, CSV, Text) serverseitig in Text verwandeln, damit Claude sie
// lesen kann (z. B. eine Mieterliste → Objekte und Einheiten anlegen). Nur in der jeweiligen Anfrage, nichts
// wird gespeichert. PDF und Fotos gehen direkt an Claude (document/image-Blöcke in app-chat.ts).
import type { Block, ChatMessage } from './app-chat';

export const DATEI_TYPEN = {
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  csv: 'text/csv',
  txt: 'text/plain',
} as const;
export type DateiTyp = (typeof DATEI_TYPEN)[keyof typeof DATEI_TYPEN];
export const DATEI_TYP_LISTE: readonly string[] = Object.values(DATEI_TYPEN);
export type DateiBlock = { type: 'datei'; name: string; media_type: DateiTyp; data: string };

/** Höchstens so viele Zeichen Text je Unterlage an Claude (≈ 2.000 Zeilen einer Mieterliste) */
export const DATEI_MAX_TEXT = 120_000;
export const DATEI_PREFIX = 'Unterlage (';

/** Dateiendung bzw. MIME-Typ → unterstützter Typ (sonst null). */
export function dateiTyp(name: string, mime?: string | null): DateiTyp | null {
  const m = (mime ?? '').toLowerCase();
  if (DATEI_TYP_LISTE.includes(m)) return m as DateiTyp;
  const ext = (name.match(/\.([a-z0-9]+)$/i)?.[1] ?? '').toLowerCase();
  if (ext === 'xlsx' || ext === 'xlsm') return DATEI_TYPEN.xlsx;
  if (ext === 'docx') return DATEI_TYPEN.docx;
  if (ext === 'csv') return DATEI_TYPEN.csv;
  if (ext === 'txt' || ext === 'tsv') return DATEI_TYPEN.txt;
  if (m === 'application/vnd.ms-excel' && ext === 'csv') return DATEI_TYPEN.csv;
  return null;
}

/** Zellwert lesbar machen (Formeln → Ergebnis, Datum → TT.MM.JJJJ, Rich Text → Text). */
export function zellText(v: unknown): string {
  if (v === null || v === undefined) return '';
  if (v instanceof Date) return isNaN(v.getTime()) ? '' : v.toISOString().slice(0, 10).split('-').reverse().join('.');
  if (typeof v === 'number') return Number.isFinite(v) ? String(Math.round(v * 1e6) / 1e6).replace('.', ',') : '';
  if (typeof v === 'string' || typeof v === 'boolean') return String(v);
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>;
    if ('result' in o) return zellText(o.result);
    if (Array.isArray(o.richText)) return o.richText.map((r) => (r as { text?: string }).text ?? '').join('');
    if (typeof o.text === 'string') return o.text;
    if ('error' in o) return '';
  }
  return '';
}

const kuerzen = (t: string) => (t.length > DATEI_MAX_TEXT ? `${t.slice(0, DATEI_MAX_TEXT)}\n[… gekürzt – die Unterlage ist sehr lang, bitte ggf. in Teilen hochladen]` : t);

async function excelText(buf: Buffer): Promise<string> {
  const ExcelJS = (await import('exceljs')).default;
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.load(buf as unknown as ArrayBuffer);
  const teile: string[] = [];
  wb.eachSheet((ws) => {
    if (ws.state && ws.state !== 'visible') return;
    const zeilen: string[] = [];
    ws.eachRow({ includeEmpty: false }, (row) => {
      const werte = (row.values as unknown[]).slice(1).map((v) => zellText(v).replace(/[\r\n;]+/g, ' ').trim());
      while (werte.length && !werte[werte.length - 1]) werte.pop();
      if (werte.some(Boolean)) zeilen.push(werte.join(';'));
    });
    if (zeilen.length) teile.push(`### Tabellenblatt „${ws.name}“ (${zeilen.length} Zeilen, Spalten mit ; getrennt)\n${zeilen.join('\n')}`);
  });
  return teile.join('\n\n') || '(Die Tabelle ist leer.)';
}

async function wordText(buf: Buffer): Promise<string> {
  const mammoth = await import('mammoth');
  const r = await (mammoth.default ?? mammoth).extractRawText({ buffer: buf });
  return r.value.replace(/\n{3,}/g, '\n\n').trim() || '(Das Dokument enthält keinen Text.)';
}

/** Eine Unterlage als Text (wirft bei kaputten Dateien). */
export async function dateiAlsText(b: DateiBlock): Promise<string> {
  const buf = Buffer.from(b.data, 'base64');
  let text: string;
  if (b.media_type === DATEI_TYPEN.xlsx) text = await excelText(buf);
  else if (b.media_type === DATEI_TYPEN.docx) text = await wordText(buf);
  else text = buf.toString('utf8').replace(/^﻿/, '');
  return kuerzen(text);
}

/** Alle datei-Blöcke im Verlauf durch Text ersetzen (vor dem Aufruf von Claude). */
export async function dateienAufbereiten(messages: ChatMessage[]): Promise<ChatMessage[]> {
  if (!messages.some((m) => m.content.some((b) => b.type === 'datei'))) return messages;
  return Promise.all(messages.map(async (m) => {
    if (!m.content.some((b) => b.type === 'datei')) return m;
    const content: Block[] = [];
    for (const b of m.content) {
      if (b.type !== 'datei') { content.push(b); continue; }
      try {
        content.push({ type: 'text', text: `${DATEI_PREFIX}${b.name}):\n${await dateiAlsText(b)}` });
      } catch {
        content.push({ type: 'text', text: `[Die Unterlage „${b.name}“ konnte nicht gelesen werden – bitte als PDF, CSV oder Foto erneut hochladen.]` });
      }
    }
    return { ...m, content };
  }));
}
