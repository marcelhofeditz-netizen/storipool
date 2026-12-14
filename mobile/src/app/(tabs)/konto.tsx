import { useCallback, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import { useFocusEffect } from 'expo-router';
import { konto, kontoLoeschen, ApiError } from '../../lib/api';
import { signOut } from '../../lib/auth';
import { LINKS } from '../../lib/config';
import { allesLoeschen } from '../../lib/speicher';
import type { KontoInfo } from '../../lib/types';
import { Knopf } from '../../components/Knopf';
import { GedaechtnisKarte } from '../../components/GedaechtnisKarte';
import { C, eyebrow, titel } from '../../lib/theme';

export default function Konto() {
  const [k, setK] = useState<KontoInfo | null>(null);
  useFocusEffect(useCallback(() => { void konto().then(setK).catch(() => undefined); }, []));

  const abmelden = async () => { await allesLoeschen(); await signOut(); };
  const loeschen = () => Alert.alert('Konto löschen?', 'Alle deine Bücher, Kapitel und Rohtexte werden endgültig gelöscht. Das kann nicht rückgängig gemacht werden.', [
    { text: 'Abbrechen', style: 'cancel' },
    { text: 'Endgültig löschen', style: 'destructive', onPress: async () => {
      try { await kontoLoeschen(); await abmelden(); }
      catch (e) { Alert.alert('Konto', e instanceof ApiError ? e.message : 'Löschen fehlgeschlagen.'); }
    } },
  ]);
  const adresse = k?.connector.url ?? 'https://www.selfpublishbot.de/mcp';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 40 }}>
        <Text style={eyebrow}>Konto</Text>
        <Text style={[titel, { marginTop: 4, fontSize: 24 }]}>{k?.email ?? '…'}</Text>

        <Text style={[eyebrow, s.abschnitt]}>Veröffentlichen</Text>
        <Text style={s.text}>Schreiben ist kostenlos. Deine Bücher bleiben privat in deiner Bibliothek, bis du sie veröffentlichst.</Text>

        <Text style={[eyebrow, s.abschnitt]}>In Claude oder ChatGPT schreiben</Text>
        {k?.connector.verbunden.length ? <Text style={[s.text, { color: C.gold }]}>Verbunden ✓</Text> : null}
        <Text style={s.text}>Deine KI kennt dich schon – dort wird dein Buch am stärksten. In Claude: Einstellungen → Konnektoren → „Eigenen Konnektor hinzufügen“. In ChatGPT: Einstellungen → Apps & Konnektoren → „Erstellen“. Diese Adresse einfügen und mit deinem Selfpublishbot-Konto anmelden:</Text>
        <View style={s.adresse}><Text style={s.code} selectable>{adresse}</Text></View>
        <Knopf titel="Adresse kopieren" art="rahmen" onPress={() => void Clipboard.setStringAsync(adresse)} style={{ marginTop: 8 }} />
        <Knopf titel="Anleitung öffnen" art="text" onPress={() => void Linking.openURL(LINKS.connector)} />

        <View style={{ marginTop: 28 }}><GedaechtnisKarte farben={{ hg: C.schwarz, text: C.weiss, grau: C.grau, linie: C.linie, akzent: C.gruen, flaeche: C.dunkel }} titelStil={[eyebrow, { marginBottom: 4 }]} /></View>

        <Text style={[eyebrow, s.abschnitt]}>Abmelden & Löschen</Text>
        <Knopf titel="Abmelden" art="rahmen" onPress={() => void abmelden()} />
        <Knopf titel="Konto löschen" art="text" onPress={loeschen} style={{ marginTop: 8 }} />
        <Text style={s.klein}>
          <Text style={s.link} onPress={() => void Linking.openURL(LINKS.datenschutz)}>Datenschutz</Text>{' · '}
          <Text style={s.link} onPress={() => void Linking.openURL(LINKS.agb)}>Bibliotheksordnung</Text>{' · '}
          <Text style={s.link} onPress={() => void Linking.openURL(LINKS.impressum)}>Impressum</Text>{' · '}
          <Text style={s.link} onPress={() => void Linking.openURL(LINKS.support)}>Hilfe</Text>
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({
  abschnitt: { marginTop: 28, marginBottom: 8 },
  text: { color: C.weiss, fontSize: 15, lineHeight: 22 },
  adresse: { borderRadius: 12, borderWidth: 1, borderColor: C.linie, backgroundColor: C.dunkel, padding: 12, marginTop: 10 },
  code: { color: C.weiss, fontFamily: 'Menlo', fontSize: 13 },
  klein: { color: C.grau, fontSize: 12, marginTop: 28, textAlign: 'center', lineHeight: 18 },
  link: { textDecorationLine: 'underline', color: C.weiss },
});
