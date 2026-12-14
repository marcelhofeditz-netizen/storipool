import { useCallback, useEffect, useRef, useState } from 'react';
import type { NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { Alert, Share, FlatList, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { router, useLocalSearchParams } from 'expo-router';
import { ExpoSpeechRecognitionModule, useSpeechRecognitionEvent } from 'expo-speech-recognition';
import { chatStream, fotos, konto, Abbruch, ApiError, type FotoMoment } from '../../lib/api';
import { ladeVerlauf, speichereVerlauf, chats } from '../../lib/speicher';
import { LiveAntwort, Nachricht } from '../../components/Nachricht';
import { MeinWeg } from '../../components/MeinWeg';
import { ChatListe } from '../../components/ChatListe';
import { Vorschlaege } from '../../components/Vorschlaege';
import { chatAlsText, stillsein, syncAbgleichen, syncHochladen, syncLoeschen, vorlesen } from '../../lib/extras';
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
  // Antwort, die gerade hereinströmt (Streaming wie bei Claude, Marcel 13.12.2026)
  const [live, setLive] = useState<{ text: string; status: string; fertig: ChatMessage[] | null } | null>(null);
  const gezeigt = useRef(0);
  const ctrl = useRef<AbortController | null>(null);
  // Mitscrollen nur, bis der Anfang der Antwort oben steht; danach in Ruhe lesen. Pfeil zurück ans Ende.
  const folgen = useRef(false);
  const scroll = useRef({ y: 0, hoehe: 0, inhalt: 0, liveY: 0 });
  const [runter, setRunter] = useState(false);
  // Mehrere Chats, Bearbeiten, Fehler im Chat (Marcel 13.12.2026, „wie Claude“)
  const [listeOffen, setListeOffen] = useState(false);
  const [chatListe, setChatListe] = useState(() => chats.liste());
  const [chatAktiv, setChatAktiv] = useState(() => chats.aktiv());
  const [bearbeite, setBearbeite] = useState<number | null>(null);
  const [fehler, setFehler] = useState<{ text: string; nochmal?: () => void } | null>(null);
  // Teil 3 (Marcel 13.12.2026): Vorschläge nach der Antwort, Sprachmodus, Chats auf allen Geräten
  const [vorschlaege, setVorschlaege] = useState<string[]>([]);
  const [sprache, setSprache] = useState<'aus' | 'hoert' | 'denkt' | 'spricht'>('aus');
  const spracheRef = useRef(false);
  const sichern = (m: ChatMessage[]) => { speichereVerlauf(m); setChatListe(chats.liste()); setChatAktiv(chats.aktiv()); syncHochladen(chats, chats.aktiv()); };
  const liste = useRef<FlatList<ChatMessage>>(null);
  const params = useLocalSearchParams<{ frage?: string }>();

  const [hoert, setHoert] = useState(false);
  const vorDiktat = useRef('');
  useSpeechRecognitionEvent('start', () => setHoert(true));
  useSpeechRecognitionEvent('end', () => setHoert(false));
  useSpeechRecognitionEvent('result', (e) => setText((vorDiktat.current ? vorDiktat.current + ' ' : '') + (e.results[0]?.transcript ?? '')));
  useSpeechRecognitionEvent('error', () => setHoert(false));
  // Sprachmodus wie bei Claude: zuhören → senden → vorlesen → wieder zuhören (Spracherkennung und Stimme des Geräts)
  const sendenRef = useRef<(t?: string) => Promise<void>>(async () => undefined);
  const hoerenRef = useRef<() => void>(() => undefined);
  const spracheTreffer = useRef(false);
  useSpeechRecognitionEvent('result', (e) => {
    if (!spracheRef.current || !e.isFinal) return;
    const t = (e.results[0]?.transcript ?? '').trim();
    if (!t) return;
    spracheTreffer.current = true; setSprache('denkt');
    try { ExpoSpeechRecognitionModule.stop(); } catch { /* egal */ }
    setTimeout(() => { setText(''); void sendenRef.current(t); }, 50);
  });
  useSpeechRecognitionEvent('end', () => {
    if (spracheRef.current && !spracheTreffer.current) setTimeout(() => { if (spracheRef.current && !spracheTreffer.current) hoerenRef.current(); }, 500);
  });
  hoerenRef.current = () => {
    if (!spracheRef.current) return;
    spracheTreffer.current = false; setSprache('hoert');
    try { ExpoSpeechRecognitionModule.start({ lang: 'de-DE', interimResults: true, continuous: false, addsPunctuation: true }); } catch { spracheRef.current = false; setSprache('aus'); }
  };
  const sprachmodus = async () => {
    if (spracheRef.current) { spracheRef.current = false; setSprache('aus'); stillsein(); try { ExpoSpeechRecognitionModule.abort(); } catch { /* egal */ } return; }
    const p = await ExpoSpeechRecognitionModule.requestPermissionsAsync();
    if (!p.granted) { Alert.alert('Mikrofon', 'Bitte erlaube das Mikrofon in den Einstellungen.'); return; }
    spracheRef.current = true; void Haptics.selectionAsync(); hoerenRef.current();
  };
  // Chats auf allen Geräten (nur wenn im Konto eingeschaltet): beim Start und beim Öffnen der Liste abgleichen
  useEffect(() => {
    void syncAbgleichen(chats).then((neu) => { if (neu) { setChatListe(chats.liste()); setChatAktiv(chats.aktiv()); if (!ctrl.current) setVerlauf(chats.lade()); } });
  }, [listeOffen]);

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

  const anfragen = useCallback(async (mitNeu: ChatMessage[], vorher: ChatMessage[], rueckgaengig: () => void) => {
    setLaedt(true); setFehler(null); setVorschlaege([]);
    setVerlauf(mitNeu);
    setLive({ text: '', status: '', fertig: null });
    gezeigt.current = 0;
    folgen.current = true;
    setTimeout(() => liste.current?.scrollToEnd({ animated: true }), 80);
    const c = new AbortController(); ctrl.current = c;
    try {
      const r = await chatStream(mitNeu, (e) => {
        setLive((l) => {
          if (!l) return l;
          if (e.t === 'text') return { ...l, text: l.text + e.x, status: '' };
          if (e.t === 'runde') return { ...l, text: '' };
          return { ...l, status: `${e.titel} …` };
        });
      }, c.signal);
      const fertig = [...mitNeu, ...r.neu];
      sichern(fertig);
      // Die Live-Anzeige tippt bis zum Ende weiter und übergibt dann an den Verlauf (onLiveFertig)
      setLive({ text: r.antwort || '', status: '', fertig });
      setVorschlaege(Array.isArray(r.vorschlaege) ? r.vorschlaege.slice(0, 3) : []);
      void kiHinweisRef.current(fertig);
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      if (e instanceof Abbruch) {
        // Stopp: Gezeigtes behalten (sonst stünden im Verlauf zwei Fragen hintereinander)
        setLive((l) => {
          const t = (l?.text ?? '').slice(0, gezeigt.current).trim();
          const fertig: ChatMessage[] = [...mitNeu, { role: 'assistant', content: [{ type: 'text', text: t ? `${t} [abgebrochen]` : '[Antwort abgebrochen]' }] }];
          setVerlauf(fertig); sichern(fertig);
          return null;
        });
      } else {
        // Fehler stehen im Chat (wie bei Claude): Frage bleibt, darunter „Nochmal versuchen“
        setLive(null);
        if (spracheRef.current) setTimeout(() => hoerenRef.current(), 800);
        const meldung = e instanceof ApiError ? e.message : 'Da ist etwas schiefgelaufen.';
        if (e instanceof ApiError && e.status === 401) { setVerlauf(vorher); rueckgaengig(); setFehler({ text: meldung }); }
        else setFehler({ text: meldung, nochmal: () => { void anfragenRef.current(mitNeu, vorher, rueckgaengig); } });
      }
    } finally { setLaedt(false); ctrl.current = null; }
  }, []);

  const anfragenRef = useRef(anfragen);
  anfragenRef.current = anfragen;

  const onLiveFertig = useCallback(() => {
    setLive((l) => {
      if (l?.fertig) setVerlauf(l.fertig); if (spracheRef.current && l?.fertig && l.text) { setSprache('spricht'); vorlesen(l.text, () => hoerenRef.current()); }
      return l?.fertig ? null : l;
    });
  }, []);

  const senden = useCallback(async (eingabe?: string) => {
    const t = (eingabe ?? text).trim();
    if (!t || laedt) return;
    setText('');
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // Läuft die vorige Antwort noch beim Tippen, gilt ihr fertiger Verlauf
    const basis = live?.fertig ?? verlauf;
    if (live?.fertig) setLive(null);
    // Bearbeiten: alles ab der bearbeiteten Nachricht weg, Anhänge der alten Nachricht bleiben
    const alteNachricht = bearbeite !== null ? basis[bearbeite] : null;
    let vorher = bearbeite !== null ? basis.slice(0, bearbeite) : basis;
    const letzte = vorher[vorher.length - 1];
    if (bearbeite === null && fehler && letzte?.role === 'user' && !letzte.content.every((b) => b.type === 'tool_result')) vorher = vorher.slice(0, -1);
    const alteAnhaenge = alteNachricht ? alteNachricht.content.filter((b) => b.type !== 'text') : [];
    const alteDatei = alteNachricht ? (/\n📎 [^\n]*$/.exec(alteNachricht.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n')) ?? [''])[0] : '';
    setBearbeite(null); setFehler(null);
    const mitNeu: ChatMessage[] = [...vorher, { role: 'user', content: [{ type: 'text', text: `${t}${alteDatei}` }, ...alteAnhaenge] }];
    await anfragen(mitNeu, vorher, () => setText(t));
  }, [text, verlauf, laedt, live, anfragen, bearbeite, fehler]);

  // Letzte Antwort neu erzeugen: alles nach der letzten eigenen Nachricht weg, dieselbe Frage nochmal
  const neuGenerieren = useCallback(() => {
    if (laedt) return;
    const i = verlauf.map((m) => m.role === 'user' && !m.content.every((b) => b.type === 'tool_result')).lastIndexOf(true);
    if (i < 0) return;
    void Haptics.selectionAsync();
    void anfragen(verlauf.slice(0, i + 1), verlauf, () => undefined);
  }, [verlauf, laedt, anfragen]);

  const bearbeitenStart = (i: number) => {
    const m = verlauf[i]; if (!m) return;
    setBearbeite(i); setFehler(null);
    setText(m.content.filter((b) => b.type === 'text').map((b) => (b as { text: string }).text).join('\n').replace(/\n📎[^\n]*$/, ''));
  };

  const stoppen = () => { ctrl.current?.abort(); void Haptics.selectionAsync(); };

  const beimScrollen = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const { contentOffset, contentSize, layoutMeasurement } = e.nativeEvent;
    scroll.current = { ...scroll.current, y: contentOffset.y, inhalt: contentSize.height, hoehe: layoutMeasurement.height };
    setRunter(contentSize.height - contentOffset.y - layoutMeasurement.height > 150);
  };
  const inhaltGeaendert = (_: number, h: number) => {
    scroll.current.inhalt = h;
    if (!folgen.current || !live) return;
    const ziel = Math.min(h - scroll.current.hoehe, scroll.current.liveY - 8);
    if (ziel > scroll.current.y) liste.current?.scrollToOffset({ offset: ziel, animated: false });
  };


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
  const kiHinweisRef = useRef(kiHinweis);
  kiHinweisRef.current = kiHinweis;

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
  // Frage aus den Tabs Meine Bücher/Regal
  const erledigt = useRef<string | null>(null);
  useEffect(() => {
    if (params.frage && erledigt.current !== params.frage && !laedt) { erledigt.current = params.frage; void senden(params.frage); }
  }, [params.frage, laedt, senden]);

  const chatsAuffrischen = () => { setChatListe(chats.liste()); setChatAktiv(chats.aktiv()); };
  const zuruecksetzen = () => { ctrl.current?.abort(); setLive(null); setFehler(null); setBearbeite(null); setText(''); };
  const neuerChat = () => { zuruecksetzen(); chats.neu(); setVerlauf([]); chatsAuffrischen(); setListeOffen(false); };
  const chatWaehlen = (id: string) => { zuruecksetzen(); setVerlauf(chats.wechsle(id)); chatsAuffrischen(); setListeOffen(false); setTimeout(() => liste.current?.scrollToEnd({ animated: false }), 60); };
  const chatLoeschen = (id: string) => { syncLoeschen(id); if (id === chatAktiv) { zuruecksetzen(); setVerlauf([]); } chats.loesche(id); chatsAuffrischen(); };
  const gruss = (() => { const h = new Date().getHours(); return h < 11 ? 'Guten Morgen' : h < 18 ? 'Hallo' : 'Guten Abend'; })();
  const sichtbar = verlauf.filter((m) => !(m.role === 'user' && m.content.every((b) => b.type === 'tool_result')));
  const letzteAntwort = [...sichtbar].reverse().find((m) => m.role === 'assistant');

  sendenRef.current = senden;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }} edges={['top']}>
      <View style={s.kopf}>
        <Pressable onPress={() => { setChatListe(chats.liste()); setListeOffen(true); }} hitSlop={12} accessibilityLabel={'Deine Chats'}><Ionicons name="menu-outline" size={24} color={C.weiss} /></Pressable><Logo size={28} /><Text style={s.marke}>Selfpublishbot</Text><View style={{ flex: 1 }} />
        {sichtbar.length > 0 && <Pressable onPress={() => void Share.share({ message: chatAlsText(verlauf, 'Bernd', chatListe.find((c) => c.id === chatAktiv)?.titel ?? 'Chat') })} hitSlop={12} accessibilityLabel="Chat teilen"><Ionicons name="share-outline" size={22} color={C.weiss} /></Pressable>}
        <Pressable onPress={() => void sprachmodus()} hitSlop={12} accessibilityLabel={sprache === 'aus' ? 'Sprachmodus' : 'Sprachmodus beenden'}><Ionicons name={sprache === 'aus' ? 'headset-outline' : 'headset'} size={22} color={C.weiss} /></Pressable>
        {(verlauf.length > 0 || !!live) && <Pressable onPress={neuerChat} hitSlop={12} accessibilityLabel="Neuer Chat"><Ionicons name="create-outline" size={24} color={C.weiss} /></Pressable>}
      </View>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {sichtbar.length === 0 && !live ? (
          <ScrollView contentContainerStyle={s.leer} keyboardShouldPersistTaps="handled">
            <Bernd breite={240} style={{ alignSelf: 'center', marginBottom: 6 }} />
            {schritt === 0 && <MeinWeg hier="chat" />}
            {schritt === 0 && (<>
              <Text style={eyebrow}>{gruss} – Bernd fragt</Text>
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
          <View style={{ flex: 1 }}>
          <FlatList
            ref={liste} data={sichtbar} keyExtractor={(_, i) => String(i)}
            renderItem={({ item }) => <Nachricht m={item} onNeu={item === letzteAntwort && !laedt && !live ? neuGenerieren : undefined} onBearbeiten={item.role === 'user' && !laedt && !live ? () => bearbeitenStart(verlauf.indexOf(item)) : undefined} />}
            contentContainerStyle={{ padding: 16, paddingBottom: 8 }}
            onScroll={beimScrollen} scrollEventThrottle={64}
            onScrollBeginDrag={() => { folgen.current = false; }}
            onContentSizeChange={inhaltGeaendert}
            onLayout={(e) => { scroll.current.hoehe = e.nativeEvent.layout.height; }}
            ListFooterComponent={live ? (
              <View onLayout={(e) => { scroll.current.liveY = e.nativeEvent.layout.y; }}>
                <LiveAntwort text={live.text} status={live.status || (live.text ? '' : DENKEN[denken])} fertig={!!live.fertig} onFertig={onLiveFertig} gezeigt={gezeigt} />
              </View>
            ) : fehler ? (
              <View style={s.fehler} accessibilityRole="alert">
                <Text style={s.fehlerText}>{fehler.text}</Text>
                {fehler.nochmal && <Pressable onPress={fehler.nochmal} style={s.fehlerKnopf} accessibilityRole="button"><Ionicons name="refresh" size={15} color="#B3261E" /><Text style={s.fehlerKnopfText}>Nochmal versuchen</Text></Pressable>}
              </View>
            ) : laedt ? <Text style={s.denken}>{DENKEN[denken]}</Text> : (vorschlaege.length > 0 && !laedt ? <Vorschlaege liste={vorschlaege} waehlen={(t) => void senden(t)} farben={{ text: C.weiss, grau: C.grau, linie: C.linie }} /> : undefined)}
            keyboardDismissMode="interactive"
          />
          {runter && (
            <Pressable style={s.runter} onPress={() => { folgen.current = false; liste.current?.scrollToEnd({ animated: true }); }} accessibilityRole="button" accessibilityLabel="Nach unten">
              <Ionicons name="arrow-down" size={20} color={C.weiss} />
            </Pressable>
          )}
          </View>
        )}
        {bearbeite !== null && (
          <View style={s.bearbeitenLeiste}>
            <Ionicons name="create-outline" size={16} color={C.grau} />
            <Text style={s.bearbeitenText}>Nachricht bearbeiten</Text>
            <Pressable onPress={() => { setBearbeite(null); setText(''); }} hitSlop={10} accessibilityLabel={'Abbrechen'}><Ionicons name="close-circle" size={18} color={C.grau} /></Pressable>
          </View>
        )}
        {sprache !== 'aus' && (
          <Pressable onPress={() => void sprachmodus()} style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, paddingVertical: 8 }} accessibilityRole="button">
            <Ionicons name="headset" size={16} color={C.weiss} />
            <Text style={{ color: C.weiss, fontSize: 14 }}>{sprache === 'hoert' ? 'Ich höre zu … (tippen zum Beenden)' : sprache === 'denkt' ? 'Ich denke nach …' : 'Ich lese vor …'}</Text>
          </Pressable>
        )}
        <View style={s.eingabe}>
          <TextInput style={s.feld} value={text} onChangeText={setText} placeholder="Es war einmal …" placeholderTextColor="#7A7A7A" multiline maxLength={4000} editable={!laedt} />
          <Pressable onPress={() => void fotosHinzufuegen()} disabled={laedt} style={s.rund} accessibilityLabel="Eigene Fotos hinzufügen">
            <Ionicons name="images-outline" size={23} color={C.weiss} />
          </Pressable>
          <Pressable onPress={() => void diktieren()} disabled={laedt} style={[s.rund, hoert && s.hoert]} accessibilityLabel={hoert ? 'Diktat beenden' : 'Nachricht diktieren'}>
            <Ionicons name={hoert ? 'stop' : 'mic-outline'} size={24} color={hoert ? '#FFFFFF' : C.weiss} />
          </Pressable>
          {live && laedt ? (
            <Pressable onPress={stoppen} style={[s.rund, s.senden]} accessibilityLabel="Stopp">
              <Ionicons name="stop" size={18} color={C.schwarz} />
            </Pressable>
          ) : (
            <Pressable onPress={() => { if (hoert) ExpoSpeechRecognitionModule.stop(); void senden(); }} disabled={laedt || !text.trim()} style={[s.rund, s.senden, (laedt || !text.trim()) && { opacity: 0.35 }]} accessibilityLabel="Senden">
              <Ionicons name="arrow-up" size={22} color={C.schwarz} />
            </Pressable>
          )}
        </View>
      </KeyboardAvoidingView>
      <ChatListe offen={listeOffen} chats={chatListe} aktiv={chatAktiv} farben={{ hg: C.schwarz, text: C.weiss, grau: C.grau, linie: C.linie, flaeche: C.dunkel }} schliessen={() => setListeOffen(false)} waehlen={chatWaehlen} neu={neuerChat} loeschen={chatLoeschen} suche={chats.suche} />
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  fehler: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 10, marginTop: 8, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: '#F1C4C4', backgroundColor: '#FDF3F3' },
  fehlerText: { flex: 1, minWidth: 160, fontSize: 14, color: '#B3261E' },
  fehlerKnopf: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 999, borderWidth: 1, borderColor: '#F1C4C4', backgroundColor: '#FFFFFF' },
  fehlerKnopfText: { fontSize: 14, fontWeight: '600', color: '#B3261E' },
  bearbeitenLeiste: { flexDirection: 'row', alignItems: 'center', gap: 8, marginHorizontal: 14, marginTop: 6 },
  bearbeitenText: { flex: 1, fontSize: 13, fontWeight: '600', color: C.grau },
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
  runter: { position: 'absolute', alignSelf: 'center', bottom: 10, width: 38, height: 38, borderRadius: 19, backgroundColor: C.schwarz, borderWidth: 1, borderColor: C.linie, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 6, shadowOffset: { width: 0, height: 2 }, elevation: 3 },
  eingabe: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, padding: 10, borderTopWidth: 1, borderColor: C.linie },
  feld: { borderRadius: 22, flex: 1, minHeight: 44, maxHeight: 140, borderWidth: 1, borderColor: C.linie, paddingHorizontal: 12, paddingTop: 11, paddingBottom: 11, fontSize: 16, color: C.weiss },
  rund: { borderRadius: 22, width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  senden: { backgroundColor: C.gold },
  hoert: { backgroundColor: '#B23A2E' },
});
