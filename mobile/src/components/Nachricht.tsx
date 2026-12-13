import { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Markdown from 'react-native-markdown-display';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import type { ChatMessage } from '../lib/types';
import { C } from '../lib/theme';

const WERKZEUG: Record<string, string> = {
  selfpublishbot_info: 'In der Bibliothek nachgeschlagen',
  selfpublishbot_meine_buecher: 'Deine Bücher geöffnet',
  selfpublishbot_buch_anlegen: 'Neues Buch angelegt',
  selfpublishbot_rohtext_sichern: 'Deine Worte gesichert',
  selfpublishbot_kapitel_speichern: 'Kapitel gespeichert',
  selfpublishbot_buch_lesen: 'Buch gelesen',
  selfpublishbot_buch_stand: 'Stand geprüft',
  selfpublishbot_herkunft_pruefen: 'Herkunftssiegel geprüft',
  selfpublishbot_buch_einreichen: 'Bei der Bibliothek eingereicht',
  selfpublishbot_buch_uebernehmen: 'Buch ins Konto geholt',
  selfpublishbot_geschenkbuch: 'Geschenkbuch vorbereitet',
};

const md = StyleSheet.create({
  body: { fontSize: 17, lineHeight: 25, color: C.weiss, fontFamily: 'Georgia' },
  strong: { fontWeight: '700' },
  link: { color: C.gold, textDecorationLine: 'underline', fontWeight: '700' },
  table: { borderRadius: 10, borderWidth: 1, borderColor: C.linie, marginVertical: 8 },
  th: { padding: 6, backgroundColor: C.dunkel },
  td: { padding: 6, borderTopWidth: 1, borderColor: C.linie },
  code_inline: { backgroundColor: C.dunkel, color: C.weiss, fontFamily: 'Menlo' },
  fence: { borderRadius: 10, backgroundColor: C.dunkel, color: C.weiss, borderWidth: 0, fontSize: 13 },
  heading1: { fontSize: 20, fontWeight: '800', marginTop: 8 },
  heading2: { fontSize: 18, fontWeight: '800', marginTop: 8 },
  heading3: { fontSize: 16, fontWeight: '800', marginTop: 6 },
  hr: { backgroundColor: C.linie },
});

const oeffnen = (url: string) => {
  void WebBrowser.openBrowserAsync(url, { controlsColor: C.gold, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
  return false;
};

// Antwort ruhig Wort für Wort „tippen“ wie bei Claude (Marcel 13.12.2026): ca. 12 Wörter/s, gleichmäßig;
// erst sehr lange Antworten (> ~40 s) werden schneller.
const TIPP_TAKT = 85;
const TIPP_MAX_MS = 40000;
function useTippen(text: string, aktiv: boolean) {
  const [n, setN] = useState(aktiv ? 0 : text.length);
  useEffect(() => {
    if (!aktiv) { setN(text.length); return; }
    setN(0);
    const woerter = text.split(/\s+/).length;
    const proTakt = Math.max(1, Math.ceil(woerter / (TIPP_MAX_MS / TIPP_TAKT)));
    const t = setInterval(() => setN((x) => {
      if (x >= text.length) { clearInterval(t); return x; }
      let n2 = x;
      for (let i = 0; i < proTakt && n2 < text.length; i++) {
        const naechstes = text.slice(n2 + 1).search(/\s/);
        n2 = naechstes < 0 ? text.length : n2 + 1 + naechstes;
      }
      return n2;
    }), TIPP_TAKT);
    return () => clearInterval(t);
  }, [text, aktiv]);
  return text.slice(0, n);
}

function BotText({ text, tippen }: { text: string; tippen: boolean }) {
  return <Markdown style={md} onLinkPress={oeffnen}>{useTippen(text, tippen)}</Markdown>;
}

export const Nachricht = memo(function Nachricht({ m, tippen = false }: { m: ChatMessage; tippen?: boolean }) {
  if (m.role === 'user') {
    if (m.content.every((b) => b.type === 'tool_result')) return null;
    const text = m.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n');
    return <View style={s.nutzerZeile}><View style={s.nutzer}><Text style={s.nutzerText}>{text}</Text></View></View>;
  }
  return (
    <View style={s.bot}>
      {m.content.map((b, i) => {
        if (b.type === 'tool_use') return <View key={i} style={s.tool}><Ionicons name="checkmark-circle" size={15} color={C.gold} /><Text style={s.toolText}>{WERKZEUG[b.name] ?? 'Werkzeug'}</Text></View>;
        if (b.type === 'text' && b.text.trim()) return <BotText key={i} text={b.text} tippen={tippen} />;
        return null;
      })}
    </View>
  );
});

const s = StyleSheet.create({
  nutzerZeile: { alignItems: 'flex-end', marginVertical: 6 },
  nutzer: { borderRadius: 20, backgroundColor: C.gold, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '85%' },
  nutzerText: { color: C.schwarz, fontSize: 16, lineHeight: 22 },
  bot: { marginVertical: 8, paddingRight: 12 },
  tool: { borderRadius: 999, flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', borderWidth: 1, borderColor: C.linie, paddingHorizontal: 10, paddingVertical: 5, marginBottom: 6 },
  toolText: { fontSize: 12, fontWeight: '700', color: C.weiss },
});
