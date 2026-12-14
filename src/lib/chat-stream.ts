// Echtes Streaming im Chat wie bei Claude (Marcel 13.12.2026): Die Antwort erscheint Wort für Wort, während
// Claude sie schreibt, und der Chat zeigt, welches Werkzeug gerade läuft. Reine Logik, ohne Netz – getestet.
import type { Block } from './app-chat';

/** Ereignisse an den Browser/die App (eine JSON-Zeile je Ereignis, NDJSON). */
export type ChatEreignis =
  | { t: 'runde' }                                   // neue Runde nach Werkzeugen – Zwischentext verwerfen
  | { t: 'text'; x: string }                         // neues Stück Antworttext
  | { t: 'werkzeug'; name: string; titel: string }  // Werkzeug läuft gerade
  | { t: 'ende'; [k: string]: unknown }              // fertig: gleiche Felder wie die JSON-Antwort
  | { t: 'fehler'; error: string };

export const NDJSON = 'application/x-ndjson; charset=utf-8';

/** Liest den Anthropic-Stream (Server-Sent Events) und baut daraus die Inhalte wie bei der normalen Antwort.
 *  Alle Blockarten bleiben erhalten (auch Websuche/Suchergebnisse), Text geht sofort an onText. */
type Roh = Record<string, unknown> & { type: string; _json?: string };
export class StreamSammler {
  private bloecke: Roh[] = [];
  stopReason = '';
  fehler: string | null = null;
  private puffer = '';

  constructor(private onText: (x: string) => void, private onServerWerkzeug?: (name: string) => void) {}

  /** Rohe Bytes als Text hineingeben (beliebig gestückelt). */
  schreiben(stueck: string): void {
    this.puffer += stueck;
    let i: number;
    while ((i = this.puffer.indexOf('\n\n')) >= 0) {
      const ereignis = this.puffer.slice(0, i);
      this.puffer = this.puffer.slice(i + 2);
      const daten = ereignis.split('\n').filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
      if (daten) this.verarbeiten(daten);
    }
  }

  private verarbeiten(daten: string): void {
    let e: Record<string, unknown>;
    try { e = JSON.parse(daten); } catch { return; }
    const index = typeof e.index === 'number' ? e.index : -1;
    if (e.type === 'content_block_start') {
      const b = e.content_block as Roh | undefined;
      if (!b || typeof b.type !== 'string') return;
      const kopie: Roh = { ...b };
      if (b.type === 'text') kopie.text = '';
      if ('input' in b) kopie._json = '';
      this.bloecke[index] = kopie;
      if (b.type === 'server_tool_use' && typeof b.name === 'string') this.onServerWerkzeug?.(b.name);
    } else if (e.type === 'content_block_delta') {
      const d = e.delta as Record<string, unknown> | undefined;
      const b = this.bloecke[index];
      if (!b || !d) return;
      if (d.type === 'text_delta' && typeof d.text === 'string') { b.text = String(b.text ?? '') + d.text; if (d.text) this.onText(d.text); }
      else if (d.type === 'input_json_delta' && typeof d.partial_json === 'string' && b._json !== undefined) b._json += d.partial_json;
      else if (d.type === 'thinking_delta' && typeof d.thinking === 'string') b.thinking = String(b.thinking ?? '') + d.thinking;
      else if (d.type === 'signature_delta' && typeof d.signature === 'string') b.signature = d.signature;
      else if (d.type === 'citations_delta' && d.citation) b.citations = [...((b.citations as unknown[]) ?? []), d.citation];
    } else if (e.type === 'content_block_stop') {
      const b = this.bloecke[index];
      if (b && b._json !== undefined) {
        try { b.input = b._json ? JSON.parse(b._json) : {}; } catch { b.input = {}; }
        delete b._json;
      }
    } else if (e.type === 'message_delta') {
      const d = e.delta as Record<string, unknown> | undefined;
      if (typeof d?.stop_reason === 'string') this.stopReason = d.stop_reason;
    } else if (e.type === 'error') {
      const err = e.error as Record<string, unknown> | undefined;
      this.fehler = String(err?.type ?? 'fehler');
    }
  }

  ergebnis(): { content: Block[]; stop_reason: string } {
    const content = this.bloecke.filter(Boolean).map((b) => { const { _json, ...rest } = b; void _json; return rest as unknown as Block; });
    return { content, stop_reason: this.stopReason };
  }
}

/** Status-Titel für Werkzeuge, die Claude selbst ausführt (z. B. Websuche) */
export const SERVER_WERKZEUG: Record<string, string> = { web_search: 'Im Web suchen', web_fetch: 'Seite lesen', code_execution: 'Rechnen' };

/** Anzeigename eines Werkzeugs für die Statuszeile („Rate berechnen …“). */
export function werkzeugTitel(t: { name: string; title?: unknown; annotations?: unknown }): string {
  const a = t.annotations as { title?: unknown } | undefined;
  const titel = typeof t.title === 'string' && t.title.trim() ? t.title : typeof a?.title === 'string' && a.title.trim() ? a.title : '';
  // „Musterbot: Rate berechnen“ → „Rate berechnen“ (der Bot-Name steht im Chat ja schon)
  if (titel) return titel.trim().replace(/^[^:]{2,40}:\s+/, '');
  const roh = t.name.replace(/^[a-z]+bot_/, '').replace(/_/g, ' ');
  return roh.charAt(0).toUpperCase() + roh.slice(1);
}

/** Eine Zeile für den NDJSON-Strom. */
export const zeile = (e: ChatEreignis): string => JSON.stringify(e) + '\n';

/** Will der Aufrufer gestreamt bekommen? (Feld stream: true im Body) */
export const willStream = (body: unknown): boolean => !!body && typeof body === 'object' && (body as { stream?: unknown }).stream === true;
