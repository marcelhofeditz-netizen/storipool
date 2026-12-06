// Nur serverseitig: hochgeladene Manuskriptdatei → Text mit Markdown-Überschriften.
import mammoth from 'mammoth';
import { pdfZuText } from './pdf';

export const MAX_DATEI_BYTES = 4_000_000;

export async function dateiZuText(bytes: Uint8Array, name: string): Promise<{ text: string; hinweise: string[] }> {
  const endung = name.toLowerCase().split('.').pop() ?? '';
  if (bytes.length > MAX_DATEI_BYTES) throw new Error('Datei zu groß (max. 4 MB) – bitte in Teilen hochladen.');
  if (endung === 'docx') {
    const r = await mammoth.convertToHtml({ buffer: Buffer.from(bytes) });
    return { text: htmlZuText(r.value), hinweise: r.messages.filter((m: { type: string }) => m.type === 'warning').slice(0, 3).map((m: { message: string }) => m.message) };
  }
  if (endung === 'md' || endung === 'txt' || endung === 'markdown') return { text: new TextDecoder('utf-8').decode(bytes), hinweise: [] };
  if (endung === 'pdf') {
    const r = await pdfZuText(bytes);
    if (!r.text.trim()) throw new Error(r.hinweise[0] ?? 'Im PDF wurde kein Text gefunden.');
    return { text: r.text, hinweise: ['PDF gelesen: Kapitel aus Schriftgrößen erkannt – bitte die Gliederung kurz prüfen.', ...r.hinweise] };
  }
  throw new Error('Bitte .docx, .pdf, .md oder .txt hochladen.');
}

const ENT: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };

/** Mammoth-HTML → Text: Überschrift 1 = Kapitel („# “), ab Überschrift 2 = Zwischenüberschrift („### “, kein neues Kapitel), Absätze und Listenpunkte durch Leerzeilen getrennt */
export function htmlZuText(html: string): string {
  return html
    .replace(/<h([1-6])[^>]*>([\s\S]*?)<\/h\1>/gi, (_, n, t) => `\n\n${Number(n) === 1 ? '#' : '###'} ${t.replace(/<[^>]+>/g, '').trim()}\n\n`)
    .replace(/<li[^>]*>/gi, '\n\n- ').replace(/<\/(p|li|table|tr|blockquote)>/gi, '\n\n').replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/t[dh]>/gi, ' | ')
    .replace(/<img[^>]*>/gi, '').replace(/<[^>]+>/g, '')
    .replace(/&(#\d+|#x[0-9a-f]+|\w+);/gi, (m, e: string) => e[0] === '#' ? String.fromCodePoint(e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10)) : ENT[e.toLowerCase()] ?? m)
    .replace(/\n{3,}/g, '\n\n').trim();
}
