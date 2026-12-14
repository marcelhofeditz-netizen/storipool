// Nur serverseitig: Antwort des Chats als Strom (NDJSON) – eine JSON-Zeile je Ereignis, am Ende {t:'ende', …}
// mit denselben Feldern wie die bisherige JSON-Antwort. Stopp-Knopf bzw. Verbindungsabbruch beendet den Lauf.
import { NDJSON, zeile, type ChatEreignis } from './chat-stream';

export function streamAntwort(
  req: Request,
  lauf: (onEreignis: (e: ChatEreignis) => void, signal: AbortSignal) => Promise<Record<string, unknown>>,
  fehlerText: (e: unknown) => string,
  log: string,
): Response {
  const ctrl = new AbortController();
  req.signal?.addEventListener('abort', () => ctrl.abort());
  const enc = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(c) {
      const senden = (e: ChatEreignis) => { try { c.enqueue(enc.encode(zeile(e))); } catch { /* geschlossen */ } };
      try {
        const body = await lauf(senden, ctrl.signal);
        senden({ t: 'ende', ...body });
      } catch (e) {
        if (!ctrl.signal.aborted) {
          console.error(`[${log}] Fehler`, { error: e instanceof Error ? e.message : String(e) });
          senden({ t: 'fehler', error: fehlerText(e) });
        }
      } finally {
        try { c.close(); } catch { /* schon zu */ }
      }
    },
    cancel() { ctrl.abort(); },
  });
  return new Response(stream, { headers: { 'Content-Type': NDJSON, 'Cache-Control': 'no-store, no-transform', 'X-Accel-Buffering': 'no' } });
}
