import { useCallback, useState } from 'react';
import { Linking, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { regal } from '../../lib/api';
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
  const laden = useCallback(async () => {
    setLaedt(true); setFehler(null);
    try { setListe(await regal()); } catch (e) { setFehler(e instanceof Error ? e.message : 'Nicht abrufbar.'); }
    setLaedt(false);
  }, []);
  useFocusEffect(useCallback(() => { if (!liste) void laden(); }, [liste, laden]));
  const oeffnen = () => void WebBrowser.openBrowserAsync(LINKS.regal, { controlsColor: C.gold });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20 }} refreshControl={<RefreshControl refreshing={laedt} onRefresh={laden} tintColor={C.gold} />}>
        <Text style={eyebrow}>Die Bestenliste</Text>
        <Text style={[titel, { marginTop: 4, marginBottom: 18 }]}>Das Regal der erzählten Leben</Text>
        {fehler && <Hinweis>{fehler}</Hinweis>}
        {liste?.map((b, i) => (
          <Zeile key={b.book_id} titel={`${i + 1}. ${b.title}`} unter={`von ${b.author}${b.genre ? ` · ${b.genre}` : ''}${b.age_rating != null ? ` · ab ${b.age_rating}` : ''}`}
            rechts={b.votes ? sterne(b.avg_stars) : '–'} rechtsUnter={b.votes ? `${b.votes} ${b.votes === 1 ? 'Stimme' : 'Stimmen'}` : 'noch ohne Sterne'} />
        ))}
        <Knopf titel="Leseproben & Hörproben" art="rahmen" onPress={oeffnen} style={{ marginTop: 24 }} />
        <Text style={s.klein}>Lesen, hören und bewerten geht im Regal auf selfpublishbot.de. Hörbücher kaufst du dort im Browser – <Text style={s.link} onPress={() => void Linking.openURL(LINKS.hoerbuecher)}>zu den Hörbüchern</Text>.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({ klein: { color: C.grau, fontSize: 12, lineHeight: 17, marginTop: 18 }, link: { color: C.weiss, textDecorationLine: 'underline' } });
