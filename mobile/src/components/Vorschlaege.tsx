// Vorschläge nach einer Antwort wie bei Claude (Marcel 13.12.2026): zwei bis drei nächste Schritte zum Antippen.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export function Vorschlaege({ liste, waehlen, farben: f }: { liste: string[]; waehlen: (t: string) => void; farben: { text: string; grau: string; linie: string } }) {
  if (!liste.length) return null;
  return (
    <View style={s.wrap}>
      {liste.map((v) => (
        <Pressable key={v} onPress={() => waehlen(v)} style={[s.knopf, { borderColor: f.linie }]} accessibilityRole="button">
          <Ionicons name="arrow-forward" size={14} color={f.grau} /><Text style={[s.text, { color: f.text }]}>{v}</Text>
        </Pressable>
      ))}
    </View>
  );
}
const s = StyleSheet.create({
  wrap: { gap: 8, marginTop: 4, marginBottom: 8, marginLeft: 40, alignItems: 'flex-start' },
  knopf: { flexDirection: 'row', alignItems: 'center', gap: 8, borderWidth: 1, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8, maxWidth: '100%' },
  text: { fontSize: 14, flexShrink: 1 },
});
