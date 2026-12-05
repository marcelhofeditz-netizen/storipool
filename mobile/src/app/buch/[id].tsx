import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio';
import { bewerten, katalogBuch, meineStimme, rezensionen, type KatalogBuch, type Rezension } from '../../lib/katalog';
import { melden } from '../../lib/api';
import { ausblenden } from '../../lib/ausgeblendet';
import { Knopf } from '../../components/Knopf';
import { C, eyebrow, SERIF, titel } from '../../lib/theme';

type Tab = 'lese' | 'hoer' | 'worum' | 'sterne';
const TABS: [Tab, string][] = [['lese', 'Leseprobe'], ['hoer', 'Hörprobe'], ['worum', 'Worum es geht'], ['sterne', 'Bewerten']];

export default function BuchSeite() {
  const { id, titel: t0, autor: a0 } = useLocalSearchParams<{ id: string; titel?: string; autor?: string }>();
  const [buch, setBuch] = useState<KatalogBuch | null | undefined>(undefined);
  const [tab, setTab] = useState<Tab>('lese');
  useEffect(() => { void katalogBuch(String(id)).then(setBuch).catch(() => setBuch(null)); }, [id]);

  const menue = () => Alert.alert(buch?.titel ?? t0 ?? 'Buch', 'Was möchtest du tun?', [
    { text: 'Buch melden', style: 'destructive', onPress: () => {
      melden(String(id), 'Gemeldet im Regal der App')
        .then(async () => { await ausblenden(String(id)); Alert.alert('Danke für deine Meldung', 'Wir prüfen das Buch innerhalb von 24 Stunden. Es ist für dich ausgeblendet.'); router.back(); })
        .catch((e: unknown) => Alert.alert('Meldung nicht möglich', e instanceof Error ? e.message : 'Bitte später erneut versuchen.'));
    } },
    { text: 'Ausblenden', onPress: () => { void ausblenden(String(id)).then(() => router.back()); } },
    { text: 'Abbrechen', style: 'cancel' },
  ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }}>
      <View style={s.kopf}>
        <Pressable onPress={() => router.back()} hitSlop={12} accessibilityLabel="Zurück"><Ionicons name="chevron-back" size={26} color={C.weiss} /></Pressable>
        <View style={{ flex: 1 }} />
        <Pressable onPress={menue} hitSlop={12} accessibilityLabel="Melden oder ausblenden"><Ionicons name="ellipsis-horizontal" size={24} color={C.weiss} /></Pressable>
      </View>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }}>
        <Text style={eyebrow}>{buch?.genre ?? 'Aus dem Regal'}{buch?.alter != null ? ` · ab ${buch.alter}` : ''}</Text>
        <Text style={[titel, { marginTop: 6 }]}>{buch?.titel ?? t0}</Text>
        {!!buch?.unter && <Text style={s.unter}>{buch.unter}</Text>}
        <Text style={s.autor}>von {buch?.autor ?? a0}</Text>
        {buch === undefined && <ActivityIndicator color={C.gold} style={{ marginTop: 30 }} />}
        {buch === null && <Text style={s.text}>Zu diesem Buch gibt es in der App noch keine Proben. Bewerten kannst du es trotzdem.</Text>}
        {buch?.klappentext.map((p, i) => <Text key={i} style={s.text}>{p}</Text>)}

        <View style={s.tabs}>
          {TABS.map(([k, l]) => (
            <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabAn]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
              <Text style={[s.tabText, tab === k && { color: C.schwarz }]}>{l}</Text>
            </Pressable>
          ))}
        </View>

        {tab === 'lese' && (buch?.leseprobe.length
          ? buch.leseprobe.map((a, i) => <Text key={i} style={a.h ? s.zwischen : s.lese}>{a.t}</Text>)
          : <Text style={s.text}>Die Leseprobe folgt – die Zusammenfassung findest du unter „Worum es geht“.</Text>)}
        {tab === 'hoer' && (buch?.hoerprobe ? <Hoerprobe url={buch.hoerprobe.url} titel={buch.hoerprobe.titel} laenge={buch.hoerprobe.laenge} /> : <Text style={s.text}>Die Hörprobe wird gerade eingesprochen.</Text>)}
        {tab === 'worum' && (buch?.worum.length ? buch.worum.map((w, i) => <Text key={i} style={s.punkt}>•  {w}</Text>) : <Text style={s.text}>Die Zusammenfassung folgt.</Text>)}
        {tab === 'sterne' && <Bewertung id={String(id)} titel={buch?.titel ?? t0 ?? ''} />}

        {buch?.kauf && <Kauf preis={buch.kauf.preis} lieferbar={buch.kauf.lieferbar} />}
      </ScrollView>
    </SafeAreaView>
  );
}

function Hoerprobe({ url, titel: t, laenge }: { url: string; titel: string; laenge: string }) {
  const player = useAudioPlayer(url);
  const st = useAudioPlayerStatus(player);
  const anteil = st.duration ? Math.min(1, st.currentTime / st.duration) : 0;
  return (
    <View style={s.player}>
      <Pressable onPress={() => (st.playing ? player.pause() : player.play())} style={s.play} accessibilityLabel={st.playing ? 'Pause' : 'Hörprobe abspielen'}>
        <Ionicons name={st.playing ? 'pause' : 'play'} size={26} color={C.schwarz} />
      </Pressable>
      <View style={{ flex: 1 }}>
        <Text style={s.pTitel}>{t}</Text>
        <Text style={s.pUnter}>Hörprobe · {laenge}</Text>
        <View style={s.balken}><View style={[s.fuell, { width: `${anteil * 100}%` }]} /></View>
      </View>
    </View>
  );
}

function Bewertung({ id, titel: t }: { id: string; titel: string }) {
  const [sterne, setSterne] = useState(0);
  const [text, setText] = useState('');
  const [name, setName] = useState('');
  const [laedt, setLaedt] = useState(false);
  const [liste, setListe] = useState<Rezension[]>([]);
  const laden = () => void rezensionen(id).then(setListe);
  useEffect(() => { void meineStimme(id).then(setSterne); laden(); }, [id]);
  const senden = async () => {
    if (!sterne) { Alert.alert('Bewerten', 'Bitte zuerst Sterne wählen.'); return; }
    setLaedt(true);
    try { await bewerten(id, sterne, text, name); Alert.alert('Danke!', 'Deine Stimme steht jetzt im Buch der Leser.'); setText(''); laden(); }
    catch (e) { Alert.alert('Bewerten', e instanceof Error ? e.message : 'Das hat nicht geklappt.'); }
    setLaedt(false);
  };
  return (
    <View>
      <Text style={s.frage}>Wie hat dir „{t}“ gefallen?</Text>
      <View style={{ flexDirection: 'row', gap: 6, marginVertical: 10 }}>
        {[1, 2, 3, 4, 5].map((i) => (
          <Pressable key={i} onPress={() => setSterne(i)} hitSlop={6} accessibilityLabel={`${i} von 5 Sternen`}>
            <Ionicons name={i <= sterne ? 'star' : 'star-outline'} size={32} color={C.gold} />
          </Pressable>
        ))}
      </View>
      <TextInput style={[s.feld, { minHeight: 80 }]} value={text} onChangeText={setText} placeholder="Deine Rezension (freiwillig) – erscheint öffentlich" placeholderTextColor="#7A7A7A" multiline maxLength={600} />
      <TextInput style={s.feld} value={name} onChangeText={setName} placeholder="Name oder Kürzel (freiwillig)" placeholderTextColor="#7A7A7A" maxLength={40} />
      <Knopf titel="Bewertung absenden" onPress={() => void senden()} laedt={laedt} style={{ marginTop: 8 }} />
      <Text style={s.klein}>Eine Stimme je Gerät und Buch. Beleidigungen und Werbung werden entfernt.</Text>
      {liste.map((r, i) => (
        <View key={i} style={s.rez}>
          <Text style={{ color: C.gold }}>{'★'.repeat(r.stars)}{'☆'.repeat(5 - r.stars)}  <Text style={s.klein}>{r.reviewer_name ?? 'Leser:in'} · {new Date(r.created_at).toLocaleDateString('de-DE')}</Text></Text>
          {!!r.review && <Text style={s.text}>{r.review}</Text>}
        </View>
      ))}
    </View>
  );
}

function Kauf({ preis, lieferbar }: { preis: string; lieferbar: boolean }) {
  return (
    <View style={s.kauf}>
      <Text style={s.pTitel}>Das ganze Hörbuch</Text>
      {lieferbar
        ? <Knopf titel={`Hörbuch kaufen · ${preis}`} onPress={() => Alert.alert('Hörbuch kaufen', 'Der Kauf in der App kommt mit dem nächsten Update.')} style={{ marginTop: 10 }} />
        : <Text style={s.text}>Wird gerade für den Kauf in der App vorbereitet ({preis}). Die Hörprobe kannst du schon jetzt hören.</Text>}
    </View>
  );
}

const s = StyleSheet.create({
  kopf: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  unter: { color: C.weiss, fontFamily: SERIF, fontSize: 18, marginTop: 4 },
  autor: { color: C.grau, marginTop: 6, fontSize: 15 },
  text: { color: C.grau, fontSize: 16, lineHeight: 24, marginTop: 12 },
  lese: { color: C.weiss, fontFamily: SERIF, fontSize: 17, lineHeight: 27, marginTop: 12 },
  zwischen: { color: C.gold, fontFamily: SERIF, fontSize: 20, marginTop: 22 },
  punkt: { color: C.weiss, fontSize: 16, lineHeight: 24, marginTop: 10 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 24, marginBottom: 6 },
  tab: { borderWidth: 1.5, borderColor: C.linie, paddingVertical: 8, paddingHorizontal: 12 },
  tabAn: { backgroundColor: C.gold, borderColor: C.gold },
  tabText: { color: C.weiss, fontWeight: '700', fontSize: 13, letterSpacing: 0.6 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 16, padding: 14, borderWidth: 1.5, borderColor: C.linie },
  play: { width: 54, height: 54, borderRadius: 27, backgroundColor: C.gold, alignItems: 'center', justifyContent: 'center' },
  pTitel: { color: C.weiss, fontSize: 16, fontWeight: '700' },
  pUnter: { color: C.grau, fontSize: 13, marginTop: 2 },
  balken: { height: 3, backgroundColor: C.linie, marginTop: 10 },
  fuell: { height: 3, backgroundColor: C.gold },
  frage: { color: C.weiss, fontFamily: SERIF, fontSize: 20, marginTop: 14 },
  feld: { borderWidth: 1, borderColor: C.linie, color: C.weiss, fontSize: 16, padding: 12, marginTop: 8 },
  klein: { color: C.grau, fontSize: 12, lineHeight: 17, marginTop: 10 },
  rez: { borderTopWidth: 1, borderColor: C.linie, paddingTop: 10, marginTop: 14 },
  kauf: { marginTop: 30, padding: 16, borderWidth: 1.5, borderStyle: 'dashed', borderColor: C.gold },
});
