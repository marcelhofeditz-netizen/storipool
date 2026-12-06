import { useState } from 'react';
import { Image, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { signIn } from '../lib/auth';
import { LINKS } from '../lib/config';
import { Logo } from '../components/Logo';
import { Bernd } from '../components/Bernd';
import { Knopf } from '../components/Knopf';
import { C, eyebrow, titel } from '../lib/theme';

const PUNKTE = [
  ['Erzählen statt tippen', 'Drück aufs Mikro und erzähl. Der Bot fragt nach wie ein guter Lektor und macht Kapitel daraus.'],
  ['Roman, Sachbuch oder Erinnerungen', 'Aus deinem Leben, deiner Idee oder für Oma als Geschenk – du entscheidest, wie es erzählt wird.'],
  ['Herkunftssiegel', 'Jedes Buch zeigt ehrlich, wie viel Mensch drinsteckt: selbst erzählt, mit KI geschrieben oder KI-erzählt.'],
  ['Auch in Claude & ChatGPT', 'Verbinde den Selfpublishbot mit deiner KI – gleiches Konto, gleiche Bücher.'],
];

export default function Login() {
  const [laedt, setLaedt] = useState(false);
  const [fehler, setFehler] = useState<string | null>(null);
  async function los() {
    setFehler(null); setLaedt(true);
    try { if (!(await signIn())) setFehler('Anmeldung abgebrochen.'); }
    catch { setFehler('Anmeldung fehlgeschlagen – bitte Internet prüfen und nochmal versuchen.'); }
    finally { setLaedt(false); }
  }
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }}>
      <ScrollView contentContainerStyle={s.wrap}>
        <View style={s.kopf}><Logo size={44} /><Text style={s.marke}>Selfpublishbot</Text></View>
        <Image source={require('../../assets/hero.jpg')} style={s.hero} resizeMode="cover" accessibilityIgnoresInvertColors />
        <Bernd breite={260} style={{ alignSelf: 'center', marginTop: -16, marginBottom: 8 }} />
        <Text style={eyebrow}>Die Bibliothek der erzählten Leben</Text>
        <Text style={[titel, { marginTop: 8 }]}>Erzähl dein Buch.{'\n'}<Text style={{ color: C.gold }}>Es schreibt sich.</Text></Text>
        <View style={{ marginTop: 28, gap: 18 }}>
          {PUNKTE.map(([t, d], i) => (
            <View key={t} style={s.punkt}>
              <Text style={s.nr}>{i + 1}</Text>
              <View style={{ flex: 1 }}><Text style={s.pt}>{t}</Text><Text style={s.pd}>{d}</Text></View>
            </View>
          ))}
        </View>
        <View style={{ flex: 1 }} />
        <Knopf titel="Mit E-Mail starten" onPress={los} laedt={laedt} style={{ marginTop: 36 }} />
        {fehler && <Text style={s.fehler}>{fehler}</Text>}
        <Text style={s.klein}>
          Schreiben ist kostenlos. Die Rechte bleiben bei dir.{' '}
          <Text style={s.link} onPress={() => void Linking.openURL(LINKS.datenschutz)}>Datenschutz</Text>{' · '}
          <Text style={s.link} onPress={() => void Linking.openURL(LINKS.impressum)}>Impressum</Text>
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  wrap: { flexGrow: 1, padding: 24, paddingBottom: 32 },
  kopf: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 },
  hero: { width: '100%', height: 180, borderRadius: 22, backgroundColor: '#0B0B0D', marginBottom: 26 },
  marke: { fontSize: 16, fontWeight: '700', letterSpacing: -0.2, color: C.weiss },
  punkt: { flexDirection: 'row', gap: 14 },
  nr: { borderRadius: 14, width: 28, height: 28, backgroundColor: C.dunkel, color: C.weiss, overflow: 'hidden', textAlign: 'center', lineHeight: 25, fontWeight: '800' },
  pt: { fontSize: 17, color: C.weiss, fontFamily: 'Georgia' },
  pd: { fontSize: 15, color: C.grau, marginTop: 2, lineHeight: 21 },
  fehler: { color: C.fehler, marginTop: 12, textAlign: 'center' },
  klein: { fontSize: 12, color: C.grau, marginTop: 18, lineHeight: 17, textAlign: 'center' },
  link: { textDecorationLine: 'underline', color: C.weiss },
});
