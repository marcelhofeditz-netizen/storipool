import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { chat, konto, ApiError } from '../../lib/api';
import { ladeVerlauf, speichereVerlauf } from '../../lib/speicher';
import { Nachricht } from '../../components/Nachricht';
import { Logo } from '../../components/Logo';
import type { ChatMessage } from '../../lib/types';
import { C, eyebrow, titel } from '../../lib/theme';

const START = ['Ich möchte meine Lebensgeschichte aufschreiben.', 'Ich habe eine Idee für einen Roman.', 'Ein Buch über meine Oma – als Geschenk.', 'Zeig mir meine Bücher.'];
const DENKEN = ['Das Buch lauscht …', 'Die Feder setzt an …', 'Die Seiten rascheln …', 'Gleich fertig …'];

export default function Chat() {
  const [verlauf, setVerlauf] = useState<ChatMessage[]>(() => ladeVerlauf());
  const [kiOffen, setKiOffen] = useState(false);
  useEffect(() => { void konto().then((k) => setKiOffen(k.connector.verbunden.length === 0)).catch(() => undefined); }, []);
  const [text, setText] = useState('');
  const [laedt, setLaedt] = useState(false);
  const [denken, setDenken] = useState(0);
  const [frisch, setFrisch] = useState<ChatMessage | null>(null);
  const liste = useRef<FlatList<ChatMessage>>(null);
  const params = useLocalSearchParams<{ frage?: string }>();

  const [hoert, setHoert] = useState(false);
  const vorDiktat = useRef('');
  useSpeechRecognitionEvent('start', () => setHoert(true));
  useSpeechRecognitionEvent('end', () => setHoert(false));
  useSpeechRecognitionEvent('result', (e) => setText((vorDiktat.current ? vorDiktat.current + ' ' : '') + (e.results[0]?.transcript ?? '')));
  useSpeechRecognitionEvent('error', () => setHoert(false));
  const diktieren = async () => {
    if (hoert) { ExpoSpeechRecognitionModule.stop(); return; }
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!p.granted) { Alert.alert('Mikrofon', 'Bitte erlaube Mikrofon und Spracherkennung für Selfpublishbot in den Einstellungen.'); return; }
    vorDiktat.current = text.trim();
    let aufGeraet = false;
    try { aufGeraet = ExpoSpeechRecognitionModule.supportsOnDeviceRecognition(); } catch { aufGeraet = false; }
    ExpoSpeechRecognitionModule.start({ lang: 'de-DE', interimResults: true, continuous: true, requiresOnDeviceRecognition: aufGeraet, addsPunctuation: true });
  };

  useEffect(() => {
    if (!laedt) return;
    const t = setInterval(() => setDenken((d) => (d + 1) % DENKEN.length), 2600);
    return () => clearInterval(t);
  }, [laedt]);

  const senden = useCallback(async (eingabe?: string) => {
    const t = (eingabe ?? text).trim();
    if (!t || laedt) return;
    setText(''); setLaedt(true);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const vorher = verlauf;
    const mitNeu: ChatMessage[] = [...vorher, { role: 'user', content: [{ type: 'text', text: t }] }];
    setVerlauf(mitNeu);
    try {
      const r = await chat(mitNeu);
      const fertig = [...mitNeu, ...r.neu];
      setFrisch([...r.neu].reverse().find((x) => x.role === 'assistant') ?? null);
      setVerlauf(fertig); speichereVerlauf(fertig);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setVerlauf(vorher); setText(t);
      Alert.alert('Selfpublishbot', e instanceof ApiError ? e.message : 'Da ist etwas schiefgelaufen.');
    } finally { setLaedt(false); }
  }, [text, verlauf, laedt]);

  // Frage aus den Tabs Meine Bücher/Regal
  const erledigt = useRef<string | null>(null);
  useEffect(() => {
    if (params.frage && erledigt.current !== params.frage && !laedt) { erledigt.current = params.frage; void senden(params.frage); }
  }, [params.frage, laedt, senden]);

  const neuerChat = () => Alert.alert('Neuer Chat', 'Den bisherigen Verlauf auf diesem Gerät löschen?', [
    { text: 'Abbrechen', style: 'cancel' },
    { text: 'Löschen', style: 'destructive', onPress: () => { setVerlauf([]); speichereVerlauf([]); } },
  ]);
  const sichtbar = verlauf.filter((m) => !(m.role === 'user' && m.content.every((b) => b.type === 'tool_result')));

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }} edges={['top']}>
      <View style={s.kopf}>
        <Logo size={28} /><Text style={s.marke}>SELFPUBLISHBOT</Text><View style={{ flex: 1 }} />
        {verlauf.length > 0 && <Pressable onPress={neuerChat} hitSlop={12} accessibilityLabel="Neuer Chat"><Ionicons name="create-outline" size={24} color={C.weiss} /></Pressable>}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {sichtbar.length === 0 ? (
          <View style={s.leer}>
            <Text style={eyebrow}>Psst …</Text>
            <Text style={[titel, { marginTop: 6 }]}>Erzähl mir deine Geschichte.</Text>
            <Text style={s.leerText}>Drück aufs Mikro und erzähl – ich frage nach wie ein guter Lektor, schreibe die Kapitel und lege alles in deiner Bibliothek ab. Tippen geht natürlich auch. Oder sag „Mach aus meinem Instagram ein Buch“ – mit deinem eigenen Profikonto.</Text>
            <View style={{ gap: 10, marginTop: 20 }}>
              {START.map((q) => <Pressable key={q} style={s.vorschlag} onPress={() => void senden(q)}><Text style={s.vorschlagText}>{q}</Text></Pressable>)}
            </View>
            {kiOffen && (
              <Pressable style={s.kiTipp} onPress={() => router.push('/konto')} accessibilityRole="button">
                <Text style={s.kiTippTitel}>Lieber direkt in Claude oder ChatGPT?</Text>
                <Text style={s.kiTippText}>Verbinde den Selfpublishbot mit deiner KI – gleiches Konto, gleiche Bücher. Schritt für Schritt erklärt.</Text>
              </Pressable>
            )}
          </View>
        ) : (
          <FlatList
            ref={liste} data={sichtbar} keyExtractor={(_, i) => String(i)}
            renderItem={({ item }) => <Nachricht m={item} tippen={item === frisch} />}
            contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
            onContentSizeChange={() => liste.current?.scrollToEnd({ animated: true })}
            ListFooterComponent={laedt ? <Text style={s.denken}>{DENKEN[denken]}</Text> : undefined}
            keyboardDismissMode="interactive"
          />
        )}
        <View style={s.eingabe}>
          <TextInput style={s.feld} value={text} onChangeText={setText} placeholder="Es war einmal …" placeholderTextColor="#7A7A7A" multiline maxLength={4000} editable={!laedt} />
          <Pressable onPress={() => void diktieren()} disabled={laedt} style={[s.rund, hoert && s.hoert]} accessibilityLabel={hoert ? 'Diktat beenden' : 'Nachricht diktieren'}>
            <Ionicons name={hoert ? 'stop' : 'mic-outline'} size={24} color={C.weiss} />
          </Pressable>
          <Pressable onPress={() => { if (hoert) ExpoSpeechRecognitionModule.stop(); void senden(); }} disabled={laedt || !text.trim()} style={[s.rund, s.senden, (laedt || !text.trim()) && { opacity: 0.35 }]} accessibilityLabel="Senden">
            <Ionicons name="arrow-up" size={22} color={C.schwarz} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  kopf: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 10, borderBottomWidth: 1, borderColor: C.linie },
  marke: { fontWeight: '800', letterSpacing: 3, fontSize: 14, color: C.weiss },
  leer: { flex: 1, padding: 24, justifyContent: 'center' },
  leerText: { fontSize: 16, color: C.grau, marginTop: 10, lineHeight: 23 },
  vorschlag: { borderWidth: 1.5, borderColor: C.linie, paddingVertical: 13, paddingHorizontal: 14 },
  vorschlagText: { fontSize: 16, color: C.weiss, fontFamily: 'Georgia' },
  kiTipp: { marginTop: 18, padding: 14, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gold },
  kiTippTitel: { fontSize: 15, fontWeight: '700', color: C.weiss },
  kiTippText: { fontSize: 14, color: C.grau, marginTop: 4, lineHeight: 19 },
  denken: { color: C.grau, fontStyle: 'italic', marginVertical: 10 },
  eingabe: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderColor: C.linie },
  feld: { flex: 1, minHeight: 44, maxHeight: 140, borderWidth: 1, borderColor: C.linie, paddingHorizontal: 12, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: C.weiss },
  rund: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  senden: { backgroundColor: C.gold },
  hoert: { backgroundColor: '#B23A2E' },
});
