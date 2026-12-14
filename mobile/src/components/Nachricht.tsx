import { memo, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import Markdown from 'react-native-markdown-display';
import * as WebBrowser from 'expo-web-browser';
import { Ionicons } from '@expo/vector-icons';
import type { ChatMessage } from '../lib/types';
import { C } from '../lib/theme';
import { bewerten } from '../lib/api';
import { ohneMarker, vorlesen } from '../lib/extras';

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

// Code-Blöcke mit eigenem Kopieren-Knopf (wie bei Claude)
function CodeBlock({ code }: { code: string }) {
  const [ok, setOk] = useState(false);
  return (
    <View style={s.code}>
      <Text style={s.codeText} selectable>{code.replace(/\n$/, '')}</Text>
      <Pressable onPress={() => { void Clipboard.setStringAsync(code.replace(/\n$/, '')).then(() => { setOk(true); void Haptics.selectionAsync(); setTimeout(() => setOk(false), 1500); }); }} hitSlop={8} style={s.codeKnopf} accessibilityLabel="Kopieren">
        <Ionicons name={ok ? 'checkmark' : 'copy-outline'} size={15} color={C.grau} />
      </Pressable>
    </View>
  );
}
const regeln = {
  fence: (node: { key: string; content: string }) => <CodeBlock key={node.key} code={node.content} />,
  code_block: (node: { key: string; content: string }) => <CodeBlock key={node.key} code={node.content} />,
};

const oeffnen = (url: string) => {
  void WebBrowser.openBrowserAsync(url, { controlsColor: C.gold, presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET });
  return false;
};

// Antwort ruhig Wort für Wort zeigen wie bei Claude (Marcel 13.12.2026): ca. 12 Wörter/s, während der Text vom
// Server hereinströmt. Läuft der Strom weit voraus, holt die Anzeige zügig auf.
const TIPP_TAKT = 85;
/** Keine halben Markdown-Zeichen zeigen (z. B. „###“ vor der Überschrift, halbe Tabellenzeile, offenes **) */
function anzeigeText(t: string): string {
  const z = t.split('\n');
  const l = z[z.length - 1];
  if (/^\s*(#{1,6}|[-*•]|\d+[.)]|`{1,3}\w*)\s*$/.test(l) || (/^\s*\|/.test(l) && !/\|\s*$/.test(l))) z.pop();
  let out = z.join('\n');
  if (((out.match(/\*\*/g) ?? []).length) % 2) out = out.replace(/\*\*(?!.*\*\*)/s, '');
  return out;
}
function useStromTippen(text: string, fertig: boolean, onFertig: () => void, gezeigt?: MutableRefObject<number>) {
  const [n, setN] = useState(0);
  const stand = useRef({ text, fertig, onFertig });
  stand.current = { text, fertig, onFertig };
  useEffect(() => {
    const t = setInterval(() => setN((x) => {
      const { text: tx, fertig: f } = stand.current;
      if (x > tx.length) x = 0; // neue Runde nach Werkzeugen: Text wurde ersetzt
      let n2 = x;
      if (n2 < tx.length) {
        const rest = tx.slice(n2).split(/\s+/).length;
        const pro = rest > 40 ? Math.ceil(rest / 40) : 1;
        for (let i = 0; i < pro && n2 < tx.length; i++) {
          const naechstes = tx.slice(n2 + 1).search(/\s/);
          n2 = naechstes < 0 ? (f ? tx.length : n2) : n2 + 1 + naechstes;
        }
      }
      if (f && n2 >= tx.length) setTimeout(() => stand.current.onFertig(), 0);
      return n2;
    }), TIPP_TAKT);
    return () => clearInterval(t);
  }, []);
  const m = Math.min(n, text.length);
  if (gezeigt) gezeigt.current = m;
  return m < text.length ? anzeigeText(text.slice(0, m)) : text;
}

/** Antwort, die gerade entsteht (Streaming) – mit Statuszeile, solange ein Werkzeug läuft */
export function LiveAntwort({ text, status, fertig, onFertig, gezeigt }: { text: string; status: string; fertig: boolean; onFertig: () => void; gezeigt?: MutableRefObject<number> }) {
  const sicht = useStromTippen(ohneMarker(text), fertig, onFertig, gezeigt);
  return (
    <View style={s.bot}>
        {sicht ? <Markdown style={md} rules={regeln} onLinkPress={oeffnen}>{sicht}</Markdown> : null}
        {status ? (
          <View style={s.status}><ActivityIndicator size="small" color={C.grau} /><Text style={s.statusText}>{status}</Text></View>
        ) : !sicht ? <Text style={s.denken}>…</Text> : null}
    </View>
  );
}

/** Kleine Knöpfe unter einer fertigen Antwort: Kopieren · Neu generieren (nur die letzte) · Daumen */
function Aktionen({ text, onNeu }: { text: string; onNeu?: () => void }) {
  const [kopiert, setKopiert] = useState(false);
  const [bewertung, setBewertung] = useState<'gut' | 'schlecht' | null>(null);
  const kopieren = () => {
    void Clipboard.setStringAsync(text).then(() => { setKopiert(true); void Haptics.selectionAsync(); setTimeout(() => setKopiert(false), 1500); });
  };
  const daumen = (w: 'gut' | 'schlecht') => { if (bewertung) return; setBewertung(w); bewerten(w); void Haptics.selectionAsync(); };
  return (
    <View style={s.akt}>
      <Pressable onPress={kopieren} hitSlop={8} style={s.aktKnopf} accessibilityLabel={'Kopieren'}>
        <Ionicons name={kopiert ? 'checkmark' : 'copy-outline'} size={17} color={C.grau} />
      </Pressable>
      <Pressable onPress={() => vorlesen(text)} hitSlop={8} style={s.aktKnopf} accessibilityLabel="Vorlesen">
        <Ionicons name="volume-medium-outline" size={17} color={C.grau} />
      </Pressable>
      {onNeu && (
        <Pressable onPress={onNeu} hitSlop={8} style={s.aktKnopf} accessibilityLabel={'Neu generieren'}>
          <Ionicons name="refresh" size={17} color={C.grau} />
        </Pressable>
      )}
      {(['gut', 'schlecht'] as const).filter((w) => !bewertung || bewertung === w).map((w) => (
        <Pressable key={w} onPress={() => daumen(w)} hitSlop={8} style={s.aktKnopf} accessibilityLabel={w === 'gut' ? 'Gute Antwort' : 'Schlechte Antwort'}>
          <Ionicons name={w === 'gut' ? (bewertung ? 'thumbs-up' : 'thumbs-up-outline') : (bewertung ? 'thumbs-down' : 'thumbs-down-outline')} size={17} color={bewertung ? C.weiss : C.grau} />
        </Pressable>
      ))}
    </View>
  );
}

export const Nachricht = memo(function Nachricht({ m, onNeu, onBearbeiten }: { m: ChatMessage; onNeu?: () => void; onBearbeiten?: () => void }) {
  if (m.role === 'user') {
    if (m.content.every((b) => b.type === 'tool_result')) return null;
    const text = m.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n');
    // Lange drücken wie bei Claude: Bearbeiten (Antwort wird neu erzeugt) oder Kopieren
    const menue = () => {
      void Haptics.selectionAsync();
      Alert.alert(text.split('\n')[0].slice(0, 60), undefined, [
        ...(onBearbeiten ? [{ text: 'Bearbeiten', onPress: onBearbeiten }] : []),
        { text: 'Kopieren', onPress: () => { void Clipboard.setStringAsync(text.replace(/\n📎[^\n]*$/, '')); } },
        { text: 'Abbrechen', style: 'cancel' as const },
      ]);
    };
    return <View style={s.nutzerZeile}><Pressable onLongPress={menue} delayLongPress={350} style={s.nutzer}><Text style={s.nutzerText}>{text}</Text></Pressable></View>;
  }
  const text = m.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n\n').trim();
  return (
    <View style={s.bot}>
      {m.content.map((b, i) => {
        if (b.type === 'tool_use') return <View key={i} style={s.tool}><Ionicons name="checkmark-circle" size={15} color={C.gold} /><Text style={s.toolText}>{WERKZEUG[b.name] ?? 'Werkzeug'}</Text></View>;
        if (b.type === 'text' && b.text.trim()) return <Markdown key={i} style={md} rules={regeln} onLinkPress={oeffnen}>{ohneMarker(b.text)}</Markdown>;
        return null;
      })}
      {text ? <Aktionen text={text} onNeu={onNeu} /> : null}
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
  status: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  statusText: { fontSize: 15, color: C.grau },
  denken: { fontSize: 20, color: C.grau, letterSpacing: 2 },
  akt: { flexDirection: 'row', gap: 4, marginTop: 4, marginLeft: -6 },
  aktKnopf: { width: 32, height: 30, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  code: { borderRadius: 10, backgroundColor: C.dunkel, padding: 12, paddingRight: 40, marginVertical: 6 },
  codeText: { fontFamily: 'Menlo', fontSize: 13, color: C.weiss },
  codeKnopf: { position: 'absolute', top: 6, right: 6, width: 28, height: 28, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});
