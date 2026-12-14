// Liste der Chats wie die Seitenleiste bei Claude: Neuer Chat, nach Tagen gruppiert, wechseln und löschen.
import { useState } from 'react';
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { chatGruppe, type ChatEintrag } from '../lib/chats';

export interface ChatFarben { hg: string; text: string; grau: string; linie: string; flaeche: string }
export const CHAT_TEXTE = {
  titel: 'Deine Chats', neu: 'Neuer Chat', leer: 'Noch keine Chats. Deine Gespräche bleiben nur auf diesem Gerät.',
  loeschenFrage: 'Chat löschen?', abbrechen: 'Abbrechen', loeschen: 'Löschen', schliessen: 'Schließen',
  heute: 'Heute', gestern: 'Gestern', woche: 'Letzte 7 Tage', aelter: 'Älter',
  suchen: 'Chats durchsuchen', nichts: 'Nichts gefunden.',
};

export function ChatListe({ offen, chats: alle, aktiv, farben: f, texte: tx, schliessen, waehlen, neu, loeschen, suche }: {
  offen: boolean; chats: ChatEintrag[]; aktiv: string; farben: ChatFarben; texte?: Partial<typeof CHAT_TEXTE>;
  schliessen: () => void; waehlen: (id: string) => void; neu: () => void; loeschen: (id: string) => void;
  /** Suche in Titel und Text (liefert je Treffer einen Ausschnitt) */
  suche?: (q: string) => Record<string, string>;
}) {
  const t = { ...CHAT_TEXTE, ...(tx ?? {}) };
  const [q, setQ] = useState('');
  const treffer = suche && q.trim() ? suche(q) : null;
  const chats = treffer ? alle.filter((c) => c.id in treffer) : alle;
  let letzte = '';
  const frage = (c: ChatEintrag) => Alert.alert(t.loeschenFrage, c.titel, [{ text: t.abbrechen, style: 'cancel' }, { text: t.loeschen, style: 'destructive', onPress: () => loeschen(c.id) }]);
  return (
    <Modal visible={offen} animationType="slide" presentationStyle="pageSheet" onRequestClose={schliessen}>
      <SafeAreaView style={{ flex: 1, backgroundColor: f.hg }} edges={['top', 'bottom']}>
        <View style={[s.kopf, { borderColor: f.linie }]}>
          <Text style={[s.titel, { color: f.text }]}>{t.titel}</Text>
          <Pressable onPress={schliessen} hitSlop={12} accessibilityLabel={t.schliessen}><Ionicons name="close" size={24} color={f.text} /></Pressable>
        </View>
        <Pressable onPress={neu} style={[s.neu, { borderColor: f.linie }]} accessibilityRole="button">
          <Ionicons name="create-outline" size={18} color={f.text} /><Text style={[s.neuText, { color: f.text }]}>{t.neu}</Text>
        </Pressable>
        {suche && alle.length > 0 && (
          <TextInput value={q} onChangeText={setQ} placeholder={t.suchen} placeholderTextColor={f.grau} clearButtonMode="while-editing" autoCorrect={false}
            style={[s.such, { borderColor: f.linie, color: f.text }]} accessibilityLabel={t.suchen} />
        )}
        <ScrollView contentContainerStyle={{ paddingHorizontal: 10, paddingBottom: 24 }} keyboardShouldPersistTaps="handled">
          {chats.length === 0 && <Text style={[s.leer, { color: f.grau }]}>{treffer ? t.nichts : t.leer}</Text>}
          {chats.map((c) => {
            const g = chatGruppe(c.ts);
            const kopf = g !== letzte ? t[g] : null;
            letzte = g;
            return (
              <View key={c.id}>
                {kopf && <Text style={[s.gruppe, { color: f.grau }]}>{kopf}</Text>}
                <Pressable
                  onPress={() => waehlen(c.id)}
                  onLongPress={() => frage(c)}
                  style={[s.eintrag, c.id === aktiv && { backgroundColor: f.flaeche }]}
                  accessibilityRole="button"
                >
                  <View style={{ flex: 1 }}>
                    <Text style={[s.eintragText, { color: f.text }]} numberOfLines={1}>{c.titel}</Text>
                    {treffer?.[c.id] ? <Text style={[s.treffer, { color: f.grau }]} numberOfLines={1}>{treffer[c.id]}</Text> : null}
                  </View>
                  <Pressable onPress={() => frage(c)} hitSlop={8} accessibilityLabel={t.loeschenFrage}>
                    <Ionicons name="trash-outline" size={17} color={f.grau} />
                  </Pressable>
                </Pressable>
              </View>
            );
          })}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const s = StyleSheet.create({
  kopf: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingVertical: 14, borderBottomWidth: 1 },
  titel: { fontSize: 17, fontWeight: '700' },
  neu: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, margin: 14, height: 44, borderRadius: 12, borderWidth: 1 },
  neuText: { fontSize: 15, fontWeight: '600' },
  gruppe: { fontSize: 12, fontWeight: '600', paddingHorizontal: 10, paddingTop: 14, paddingBottom: 4 },
  eintrag: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 10, paddingVertical: 12, borderRadius: 10 },
  eintragText: { fontSize: 15 },
  leer: { padding: 16, fontSize: 14, lineHeight: 20 },
  such: { marginHorizontal: 14, marginBottom: 6, height: 40, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, fontSize: 15 },
  treffer: { fontSize: 12, marginTop: 2 },
});
