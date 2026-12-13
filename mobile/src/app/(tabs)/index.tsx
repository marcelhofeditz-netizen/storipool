import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { router, useLocalSearchParams } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { chat, fotos, konto, ApiError, type FotoMoment } from '../../lib/api';
import { ladeVerlauf, speichereVerlauf } from '../../lib/speicher';
import { Nachricht } from '../../components/Nachricht';
import { Logo } from '../../components/Logo';
import { Bernd } from '../../components/Bernd';
import * as SecureStore from 'expo-secure-store';
import type { ChatMessage } from '../../lib/types';
import { C, eyebrow, titel } from '../../lib/theme';

// Start: erst die Quelle, dann Art und Länge – daraus wird die erste Nachricht an Bernd.
type Quelle = 'erzaehlen' | 'fotos' | 'instagram' | 'ki';
const QUELLEN: { k: Quelle; icon: keyof typeof Ionicons.glyphMap; t: string; u: string }[] = [
  { k: 'erzaehlen', icon: 'mic-outline', t: 'Ich erzähle es dir', u: 'Per Mikro oder getippt – ich frage nach wie ein Lektor.' },
  { k: 'fotos', icon: 'images-outline', t: 'Aus meinen Fotos', u: 'Ich lese deine Bilder und baue daraus Kapitel.' },
  { k: 'instagram', icon: 'logo-instagram', t: 'Aus meinem Instagram', u: 'Dein Profikonto als Zeitstrahl deines Lebens.' },
  { k: 'ki', icon: 'sparkles-outline', t: 'Aus meinen Claude-/ChatGPT-Chats', u: 'Verbinde deine KI – sie kennt deine Geschichte schon.' },
];
const ARTEN = ['Roman', 'Sachbuch', 'Erinnerungen'];
const LAENGEN: [string, string][] = [['Kurz', 'ca. 60 Seiten'], ['Mittel', 'ca. 150 Seiten'], ['Lang', 'ca. 250 Seiten']];
const KI_HINWEIS_AB = 15;
const DENKEN = ['Das Buch lauscht …', 'Die Feder setzt an …', 'Die Seiten rascheln …', 'Gleich fertig …'];

export default function Chat() {
  const [verlauf, setVerlauf] = useState<ChatMessage[]>(() => ladeVerlauf());
  const [kiOffen, setKiOffen] = useState(false);
  useEffect(() => { void konto().then((k) => setKiOffen(k.connector.verbunden.length === 0)).catch(() => undefined); }, []);
  const [text, setText] = useState('');
  const [schritt, setSchritt] = useState(0);
  const [quelle, setQuelle] = useState<Quelle>('erzaehlen');
  const [art, setArt] = useState('Roman');
  const [echt, setEcht] = useState(true);
  const rahmen = useRef('');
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
    setText(''); setLaedt(true); setFrisch(null);
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const vorher = verlauf;
    const mitNeu: ChatMessage[] = [...vorher, { role: 'user', content: [{ type: 'text', text: t }] }];
    setVerlauf(mitNeu);
    try {
      const r = await chat(mitNeu);
      const fertig = [...mitNeu, ...r.neu];
      setFrisch([...r.neu].reverse().find((x) => x.role === 'assistant') ?? null);
      setVerlauf(fertig); speichereVerlauf(fertig);
      void kiHinweis(fertig);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      setVerlauf(vorher); setText(t);
      Alert.alert('Selfpublishbot', e instanceof ApiError ? e.message : 'Da ist etwas schiefgelaufen.');
    } finally { setLaedt(false); }
  }, [text, verlauf, laedt]);


  // Einmaliger Hinweis: Wer viel erzählt, arbeitet mit Claude/ChatGPT bequemer weiter
  const kiHinweis = async (v: ChatMessage[]) => {
    if (!kiOffen) return;
    const eigene = v.filter((m) => m.role === 'user' && m.content.some((b) => b.type === 'text')).length;
    if (eigene < KI_HINWEIS_AB || (await SecureStore.getItemAsync('spb_ki_hinweis'))) return;
    await SecureStore.setItemAsync('spb_ki_hinweis', '1');
    Alert.alert('Du hast schon viel erzählt 📖', 'Verbinde den Selfpublishbot mit Claude oder ChatGPT – dort kannst du noch länger am Stück erzählen, Unterlagen einbauen und an deinem Buch weiterarbeiten. Gleiches Konto, gleiche Bücher.', [
      { text: 'Später', style: 'cancel' },
      { text: 'Zeig mir wie', onPress: () => router.push('/konto') },
    ]);
  };

  // Start-Assistent abschließen: Quelle, Art und Länge als erste Nachricht
  const starten = (laenge: [string, string]) => {
    const r = `Ich möchte ein Buch schreiben. Art: ${art}, ${echt ? 'echt – aus meinem Leben' : 'fiktiv – frei erfunden, inspiriert von meinem Leben'}. Länge: ${laenge[0]} (${laenge[1]}).`;
    rahmen.current = r;
    setSchritt(0);
    if (quelle === 'fotos') { void fotosHinzufuegen(); return; }
    if (quelle === 'instagram') { void senden(`${r} Grundlage soll mein Instagram-Profikonto sein – bitte verbinde es mit mir.`); return; }
    if (quelle === 'ki') {
      void senden(`${r} Grundlage sollen meine Gespräche mit Claude bzw. ChatGPT sein.`);
      router.push('/konto');
      return;
    }
    void senden(`${r} Ich erzähle dir die Geschichte selbst – stell mir die erste Frage.`);
  };

  // Eigene Fotos → Momente: verkleinern, Datum aus EXIF, Beschreibung vom Server – Fotos werden nicht gespeichert
  const fotosHinzufuegen = async () => {
    if (laedt) return;
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 30, exif: true, quality: 1 });
    if (r.canceled || !r.assets.length) return;
    setLaedt(true);
    try {
      const bilder = (await Promise.all(r.assets.map(async (a) => {
        const roh = String((a.exif as Record<string, unknown> | null)?.DateTimeOriginal ?? (a.exif as Record<string, unknown> | null)?.DateTime ?? '');
        const m = roh.match(/^(\d{4}):(\d{2}):(\d{2})/);
        const klein = await manipulateAsync(a.uri, [{ resize: (a.width ?? 0) >= (a.height ?? 0) ? { width: 1024 } : { height: 1024 } }], { compress: 0.6, format: SaveFormat.JPEG, base64: true });
        return klein.base64 ? { daten: klein.base64, datum: m ? `${m[1]}-${m[2]}-${m[3]}` : null } : null;
      }))).filter((x): x is { daten: string; datum: string | null } => !!x)
        .sort((a, b) => (a.datum ?? '9999').localeCompare(b.datum ?? '9999'));
      let momente: FotoMoment[] = [];
      for (let i = 0; i < bilder.length; i += 10) momente = momente.concat((await fotos(bilder.slice(i, i + 10))).momente);
      setLaedt(false);
      const zeilen = momente.map((x, i) => `${i + 1}. ${x.datum ? x.datum.split('-').reverse().join('.') : 'ohne Datum'} – ${x.szene ?? 'nicht erkennbar'}`);
      const vorab = rahmen.current ? `${rahmen.current} Grundlage sind meine Fotos.\n\n` : '';
      rahmen.current = '';
      await senden(`${vorab}Ich habe ${momente.length} eigene Fotos hinzugefügt. Hier sind sie als Momente (älteste zuerst, Beschreibung von der KI):\n${zeilen.join('\n')}\n\nBau daraus bitte einen Zeitstrahl, schlag Kapitel vor und frag mich zu den Momenten.`);
    } catch (e) {
      setLaedt(false);
      Alert.alert('Fotos', e instanceof ApiError ? e.message : 'Die Fotos konnten nicht verarbeitet werden.');
    }
  };
  // Neue Antwort: Anfang oben stehen lassen und in Ruhe lesen, statt beim Tippen ans Ende zu springen (Marcel 13.12.2026)
  useEffect(() => {
    if (!frisch) return;
    const i = verlauf.filter((m) => !(m.role === 'user' && m.content.every((b) => b.type === 'tool_result'))).indexOf(frisch);
    if (i >= 0) setTimeout(() => liste.current?.scrollToIndex({ index: i, viewPosition: 0, viewOffset: 8, animated: true }), 60);
  }, [frisch]);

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
        <Logo size={28} /><Text style={s.marke}>Selfpublishbot</Text><View style={{ flex: 1 }} />
        {verlauf.length > 0 && <Pressable onPress={neuerChat} hitSlop={12} accessibilityLabel="Neuer Chat"><Ionicons name="create-outline" size={24} color={C.weiss} /></Pressable>}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {sichtbar.length === 0 ? (
          <ScrollView contentContainerStyle={s.leer} keyboardShouldPersistTaps="handled">
            <Bernd breite={240} style={{ alignSelf: 'center', marginBottom: 6 }} />
            {schritt === 0 && (<>
              <Text style={eyebrow}>Bernd fragt</Text>
              <Text style={[titel, { marginTop: 6 }]}>Worauf soll ich dein Buch bauen?</Text>
              <View style={{ gap: 10, marginTop: 18 }}>
                {QUELLEN.map((q) => (
                  <Pressable key={q.k} style={s.karte} onPress={() => { setQuelle(q.k); setSchritt(1); }} accessibilityRole="button">
                    <Ionicons name={q.icon} size={24} color={C.gold} />
                    <View style={{ flex: 1 }}><Text style={s.vorschlagText}>{q.t}</Text><Text style={s.karteU}>{q.u}</Text></View>
                    <Ionicons name="chevron-forward" size={18} color={C.grau} />
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => void senden('Zeig mir meine Bücher.')} style={{ marginTop: 16 }}><Text style={s.link}>Ich schreibe schon an einem Buch – weiter dort</Text></Pressable>
            </>)}
            {schritt === 1 && (<>
              <Text style={eyebrow}>Schritt 2 von 3</Text>
              <Text style={[titel, { marginTop: 6 }]}>Was für ein Buch soll es werden?</Text>
              <View style={s.reihe}>{ARTEN.map((a) => <Pressable key={a} onPress={() => setArt(a)} style={[s.chip, art === a && s.chipAn]}><Text style={[s.chipT, art === a && { color: C.schwarz }]}>{a}</Text></Pressable>)}</View>
              <View style={s.reihe}>
                <Pressable onPress={() => setEcht(true)} style={[s.chip, echt && s.chipAn]}><Text style={[s.chipT, echt && { color: C.schwarz }]}>Echt</Text></Pressable>
                <Pressable onPress={() => setEcht(false)} style={[s.chip, !echt && s.chipAn]}><Text style={[s.chipT, !echt && { color: C.schwarz }]}>Fiktiv</Text></Pressable>
              </View>
              <Pressable style={[s.vorschlag, { backgroundColor: C.gold, marginTop: 18 }]} onPress={() => setSchritt(2)}><Text style={[s.vorschlagText, { color: C.schwarz, textAlign: 'center' }]}>Weiter</Text></Pressable>
              <Pressable onPress={() => setSchritt(0)} style={{ marginTop: 14 }}><Text style={s.link}>Zurück</Text></Pressable>
            </>)}
            {schritt === 2 && (<>
              <Text style={eyebrow}>Schritt 3 von 3</Text>
              <Text style={[titel, { marginTop: 6 }]}>Wie lang soll es werden?</Text>
              <View style={{ gap: 10, marginTop: 18 }}>
                {LAENGEN.map((l) => (
                  <Pressable key={l[0]} style={s.karte} onPress={() => starten(l)} accessibilityRole="button">
                    <View style={{ flex: 1 }}><Text style={s.vorschlagText}>{l[0]}</Text><Text style={s.karteU}>{l[1]}</Text></View>
                    <Ionicons name="chevron-forward" size={18} color={C.grau} />
                  </Pressable>
                ))}
              </View>
              <Pressable onPress={() => setSchritt(1)} style={{ marginTop: 14 }}><Text style={s.link}>Zurück</Text></Pressable>
            </>)}
            {kiOffen && schritt === 0 && (
              <Pressable style={s.kiTipp} onPress={() => router.push('/konto')} accessibilityRole="button">
                <Text style={s.kiTippTitel}>Auch in Claude und ChatGPT →</Text>
              </Pressable>
            )}
          </ScrollView>
        ) : (
          <FlatList
            ref={liste} data={sichtbar} keyExtractor={(_, i) => String(i)}
            renderItem={({ item }) => <Nachricht m={item} tippen={item === frisch} />}
            contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
            onContentSizeChange={() => { if (!frisch) liste.current?.scrollToEnd({ animated: true }); }}
            onScrollToIndexFailed={() => liste.current?.scrollToEnd({ animated: true })}
            ListFooterComponent={laedt ? <Text style={s.denken}>{DENKEN[denken]}</Text> : undefined}
            keyboardDismissMode="interactive"
          />
        )}
        <View style={s.eingabe}>
          <TextInput style={s.feld} value={text} onChangeText={setText} placeholder="Es war einmal …" placeholderTextColor="#7A7A7A" multiline maxLength={4000} editable={!laedt} />
          <Pressable onPress={() => void fotosHinzufuegen()} disabled={laedt} style={s.rund} accessibilityLabel="Eigene Fotos hinzufügen">
            <Ionicons name="images-outline" size={23} color={C.weiss} />
          </Pressable>
          <Pressable onPress={() => void diktieren()} disabled={laedt} style={[s.rund, hoert && s.hoert]} accessibilityLabel={hoert ? 'Diktat beenden' : 'Nachricht diktieren'}>
            <Ionicons name={hoert ? 'stop' : 'mic-outline'} size={24} color={hoert ? '#FFFFFF' : C.weiss} />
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
  marke: { fontWeight: '700', letterSpacing: -0.2, fontSize: 14, color: C.weiss },
  leer: { flexGrow: 1, padding: 22, justifyContent: 'center' },
  karte: { borderRadius: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1.5, borderColor: C.linie, paddingVertical: 13, paddingHorizontal: 14 },
  karteU: { fontSize: 13, color: C.grau, marginTop: 2, lineHeight: 18 },
  reihe: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 16 },
  chip: { borderRadius: 999, borderWidth: 1.5, borderColor: C.linie, paddingVertical: 10, paddingHorizontal: 14 },
  chipAn: { backgroundColor: C.gold, borderColor: C.gold },
  chipT: { color: C.weiss, fontWeight: '700', fontSize: 15 },
  link: { color: C.grau, textDecorationLine: 'underline', textAlign: 'center', fontSize: 14 },
  leerText: { fontSize: 16, color: C.grau, marginTop: 10, lineHeight: 23 },
  vorschlag: { borderRadius: 14, borderWidth: 1, borderColor: C.linie, paddingVertical: 13, paddingHorizontal: 14 },
  vorschlagText: { fontSize: 16, color: C.weiss, fontFamily: 'Georgia' },
  kiTipp: { borderRadius: 14, marginTop: 28, alignItems: 'center' },
  kiTippTitel: { fontSize: 13, color: C.grau },
  kiTippText: { fontSize: 14, color: C.grau, marginTop: 4, lineHeight: 19 },
  denken: { color: C.grau, fontStyle: 'italic', marginVertical: 10 },
  eingabe: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderColor: C.linie },
  feld: { borderRadius: 22, flex: 1, minHeight: 44, maxHeight: 140, borderWidth: 1, borderColor: C.linie, paddingHorizontal: 12, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: C.weiss },
  rund: { borderRadius: 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  senden: { backgroundColor: C.gold },
  hoert: { backgroundColor: '#B23A2E' },
});
