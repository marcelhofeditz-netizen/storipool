import { describe, expect, it } from 'vitest';
import { StreamSammler, werkzeugTitel, willStream, zeile } from '../lib/chat-stream';

const ev = (o: unknown) => `event: x\ndata: ${JSON.stringify(o)}\n\n`;

describe('StreamSammler', () => {
  it('setzt Text und Werkzeugaufruf aus gestückelten Ereignissen zusammen', () => {
    const texte: string[] = [];
    const s = new StreamSammler((x) => texte.push(x));
    const roh = [
      ev({ type: 'message_start', message: {} }),
      ev({ type: 'content_block_start', index: 0, content_block: { type: 'text', text: '' } }),
      ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'Ich rechne ' } }),
      ev({ type: 'content_block_delta', index: 0, delta: { type: 'text_delta', text: 'kurz.' } }),
      ev({ type: 'content_block_stop', index: 0 }),
      ev({ type: 'content_block_start', index: 1, content_block: { type: 'tool_use', id: 'tu1', name: 'musterbot_info', input: {} } }),
      ev({ type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: '{"fra' } }),
      ev({ type: 'content_block_delta', index: 1, delta: { type: 'input_json_delta', partial_json: 'ge":"x"}' } }),
      ev({ type: 'content_block_stop', index: 1 }),
      ev({ type: 'message_delta', delta: { stop_reason: 'tool_use' } }),
      ev({ type: 'message_stop' }),
    ].join('');
    // in krummen Stücken hineingeben
    for (let i = 0; i < roh.length; i += 7) s.schreiben(roh.slice(i, i + 7));
    const r = s.ergebnis();
    expect(texte.join('')).toBe('Ich rechne kurz.');
    expect(r.stop_reason).toBe('tool_use');
    expect(r.content).toEqual([
      { type: 'text', text: 'Ich rechne kurz.' },
      { type: 'tool_use', id: 'tu1', name: 'musterbot_info', input: { frage: 'x' } },
    ]);
    expect(s.fehler).toBeNull();
  });

  it('meldet Fehler aus dem Stream', () => {
    const s = new StreamSammler(() => undefined);
    s.schreiben(ev({ type: 'error', error: { type: 'overloaded_error', message: 'x' } }));
    expect(s.fehler).toBe('overloaded_error');
  });

  it('übersteht kaputte Zeilen und gibt Denk-Text nicht als Antwort aus', () => {
    const texte: string[] = [];
    const s = new StreamSammler((x) => texte.push(x));
    s.schreiben('data: {kaputt\n\n');
    s.schreiben(ev({ type: 'content_block_start', index: 0, content_block: { type: 'thinking', thinking: '' } }));
    s.schreiben(ev({ type: 'content_block_delta', index: 0, delta: { type: 'thinking_delta', thinking: 'geheim' } }));
    expect(texte).toEqual([]);
    expect(s.ergebnis().content).toEqual([{ type: 'thinking', thinking: 'geheim' }]);
  });

  it('behält Websuche und Suchergebnisse und meldet die Suche', () => {
    const gemeldet: string[] = [];
    const s = new StreamSammler(() => undefined, (n) => gemeldet.push(n));
    s.schreiben(ev({ type: 'content_block_start', index: 0, content_block: { type: 'server_tool_use', id: 's1', name: 'web_search', input: {} } }));
    s.schreiben(ev({ type: 'content_block_delta', index: 0, delta: { type: 'input_json_delta', partial_json: '{"query":"Zins"}' } }));
    s.schreiben(ev({ type: 'content_block_stop', index: 0 }));
    s.schreiben(ev({ type: 'content_block_start', index: 1, content_block: { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://x.de' }] } }));
    s.schreiben(ev({ type: 'content_block_stop', index: 1 }));
    expect(gemeldet).toEqual(['web_search']);
    expect(s.ergebnis().content).toEqual([
      { type: 'server_tool_use', id: 's1', name: 'web_search', input: { query: 'Zins' } },
      { type: 'web_search_tool_result', tool_use_id: 's1', content: [{ type: 'web_search_result', url: 'https://x.de' }] },
    ]);
  });
});

describe('Hilfen', () => {
  it('nimmt den Werkzeugtitel, sonst einen lesbaren Namen', () => {
    expect(werkzeugTitel({ name: 'musterbot_info', title: 'Infos holen' })).toBe('Infos holen');
    expect(werkzeugTitel({ name: 'musterbot_info', annotations: { title: 'Infos' } })).toBe('Infos');
    expect(werkzeugTitel({ name: 'musterbot_info', title: 'Musterbot: Was geht, was kostet es' })).toBe('Was geht, was kostet es');
    expect(werkzeugTitel({ name: 'musterbot_rate_berechnen' })).toBe('Rate berechnen');
  });
  it('erkennt Stream-Wunsch und schreibt NDJSON-Zeilen', () => {
    expect(willStream({ stream: true })).toBe(true);
    expect(willStream({ stream: 'ja' })).toBe(false);
    expect(willStream(null)).toBe(false);
    expect(zeile({ t: 'text', x: 'a' })).toBe('{"t":"text","x":"a"}\n');
  });
});
