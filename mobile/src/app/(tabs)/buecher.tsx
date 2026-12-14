import { useCallback, useState } from 'react';
import { Alert, Pressable, RefreshControl, ScrollView, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { buecher, ApiError } from '../../lib/api';
import { MeinWeg } from '../../components/MeinWeg';
import type { Buch } from '../../lib/types';
import { Knopf } from '../../components/Knopf';
import { Hinweis, Zeile } from '../../components/Liste';
import { C, eyebrow, titel } from '../../lib/theme';

const STATUS: Record<string, string> = { entwurf: 'Entwurf', eingereicht: 'eingereicht', geprueft: 'geprüft', veroeffentlicht: 'im Regal' };
const SIEGEL: Record<string, string> = { selbst_erzaehlt: 'Selbst erzählt', mit_ki: 'Eigene Geschichte · mit KI erzählt', ki_erzaehlt: 'KI-erzählt' };

export default function MeineBuecher() {
  const [liste, setListe] = useState<Buch[] | null>(null);
  const [laedt, setLaedt] = useState(false);
  const laden = useCallback(async () => {
    setLaedt(true);
    try { setListe((await buecher()).buecher); } catch (e) { Alert.alert('Meine Bücher', e instanceof ApiError ? e.message : 'Nicht abrufbar.'); }
    setLaedt(false);
  }, []);
  useFocusEffect(useCallback(() => { void laden(); }, [laden]));
  const weiter = (b: Buch) => router.navigate({ pathname: '/', params: { frage: `Lass uns an meinem Buch „${b.titel}“ weiterschreiben.` } });

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20 }} refreshControl={<RefreshControl refreshing={laedt} onRefresh={laden} tintColor={C.gold} />}>
        <Text style={eyebrow}>Deine Bibliothek</Text>
        <Text style={[titel, { marginTop: 4, marginBottom: 18 }]}>Meine Bücher</Text>
        <MeinWeg hier="buecher" />
        {liste && liste.length === 0 && <Hinweis>Noch kein Buch. Erzähl dem Zauberbuch einen Satz – daraus wird dein erstes Kapitel.</Hinweis>}
        {liste?.map((b) => (
          <Pressable key={b.id} onPress={() => weiter(b)} accessibilityRole="button" accessibilityLabel={`${b.titel} weiterschreiben`}>
            <Zeile titel={b.titel} tag={b.siegel ? SIEGEL[b.siegel] ?? b.siegel : undefined}
              unter={`${b.genre ?? 'Buch'} · ${STATUS[b.status] ?? b.status}${b.diktat_quote != null ? ` · ${Math.round(b.diktat_quote * 100)} % eigene Worte` : ''}`}
              rechts="›" rechtsUnter={new Date(b.updated_at).toLocaleDateString('de-DE')} />
          </Pressable>
        ))}
        <Knopf titel="Neues Buch beginnen" onPress={() => router.navigate({ pathname: '/', params: { frage: 'Ich möchte ein neues Buch beginnen.' } })} style={{ marginTop: 24 }} />
        <Text style={s.klein}>Bücher bleiben privat in deinem Konto, bis du sie bei der Bibliothek einreichst. Die Rechte bleiben bei dir.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}
const s = StyleSheet.create({ klein: { color: C.grau, fontSize: 12, lineHeight: 17, marginTop: 18 } });
