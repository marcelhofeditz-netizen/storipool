import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { melden, regal } from '../../lib/api';
import { ausblenden, ausgeblendet } from '../../lib/ausgeblendet';
import { LINKS } from '../../lib/config';
import type { RegalBuch } from '../../lib/types';
import { Knopf } from '../../components/Knopf';
import { Hinweis, Zeile } from '../../components/Liste';
import { C, eyebrow, titel } from '../../lib/theme';

const sterne = (n: number | null) => (n == null ? '' : '★'.repeat(Math.round(n)) + '☆'.repeat(5 - Math.round(n)));

export default function Regal() {
  const [liste, setListe] = useState<RegalBuch[] | null>(null);
  const [fehler, setFehler] = useState<string | null>(null);
  const [laedt, setLaedt] = useState(false);
  const [versteckt, setVersteckt] = useState<string[]>([]);
  const laden = useCallback(async () => {
    setLaedt(true); setFehler(null);
    try { const [l, v] = await Promise.all([regal(), ausgeblendet()]); setVersteckt(v); setListe(l); } catch (e) { setFehler(e instanceof Error ? e.message : 'Nicht abrufbar.'); }
    setLaedt(false);
  }, []);
  useFocusEffect(useCallback(() => { if (!liste) void laden(); }, [liste, laden]));
  const verstecken = async (b: RegalBuch) => setVersteckt(await ausblenden(b.book_id));
  const optionen = (b: RegalBuch) => Alert.alert(b.title, 'Was möchtest du tun?', [
    { text: 'Buch melden', style: 'destructive', onPress: () => {
      melden(b.book_id, 'Gemeldet im Regal der App')
        .then(() => { void verstecken(b); Alert.alert('Danke für deine Meldung', 'Wir prüfen das Buch innerhalb von 24 Stunden. Es ist für dich ausgeblendet.'); })
        .catch((e: unknown) => Alert.alert('Meldung nicht möglich', e instanceof Error ? e.message : 'Bitte später erneut versuchen.'));
    } },
    { text: 'Ausblenden', onPress: () => void verstecken(b) },
    { text: 'Abbrechen', style: 'cancel' },
  ]);
  const oeffnen = () => void WebBrowser.openBrowserAsync(LINKS.regal, { controlsColor: C.gold });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20 }} refreshControl={<RefreshControl refreshing={laedt} onRefresh={laden} tintColor={C.gold} />}>
        <Text style={eyebrow}>Die Bestenliste</Text>
        <Text style={[titel, { marginTop: 4, marginBottom: 18 }]}>Das Regal der erzählten Leben</Text>
        {fehler && <Hinweis>{fehler}</Hinweis>}
        {liste?.filter((b) => !versteckt.includes(b.book_id)).map((b, i) => (
          <Pressable key={b.book_id} onPress={() => router.push({ pathname: '/buch/[id]', params: { id: b.book_id, titel: b.title, autor: b.author } })} onLongPress={() => optionen(b)} accessibilityHint="Öffnet Leseprobe, Hörprobe und Bewertungen">
          <Zeile titel={`${i + 1}. ${b.title}`} unter={`von ${b.author}${b.genre ? ` · ${b.genre}` : ''}${b.age_rating != null ? ` · ab ${b.age_rating}` : ''}`}
            rechts={b.votes ? sterne(b.avg_stars) : '–'} rechtsUnter={b.votes ? `${b.votes} ${b.votes === 1 ? 'Stimme' : 'Stimmen'}` : 'noch ohne Sterne'} />
          </Pressable>
        ))}
        {!!liste?.length && <Text style={s.klein}>Tippe auf ein Buch für Leseprobe, Hörprobe und Sterne. Lange drücken zum Melden oder Ausblenden.</Text>}
        <Knopf titel="Regal auf selfpublishbot.de" art="text" onPress={oeffnen} style={{ marginTop: 16 }} />
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({ klein: { color: C.grau, fontSize: 12, lineHeight: 17, marginTop: 18 } });
