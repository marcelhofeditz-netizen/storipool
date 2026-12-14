// Gedächtnis und Chats auf allen Geräten im Konto (Marcel 13.12.2026) – jeder schaltet selbst ein, Standard aus.
import { useCallback, useState } from 'react';
import { Alert, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { gedaechtnisAktion, gedaechtnisStand, syncSetzen, type GdStand } from '../lib/extras';

const DE = { titel: 'Gedächtnis und Chats', gedaechtnis: 'Gedächtnis', gedaechtnisKurz: 'merkt sich Eckdaten für spätere Chats', sync: 'Chats auf allen Geräten', syncKurz: 'Chats auf Handy und Computer sehen', an: 'An', aus: 'Aus', einverstanden: 'Einverstanden, einschalten', abbrechen: 'Abbrechen', gemerkt: 'Das hat sich der Bot gemerkt. Lange drücken zum Löschen – oder im Chat sagen „Vergiss, dass …“.', nichts: 'Noch nichts gemerkt.', alleLoeschen: 'Alles löschen', ausGd: 'Gedächtnis ausschalten? Alle gemerkten Eckdaten werden gelöscht.', ausSync: 'Abgleich ausschalten? Deine Chats werden vom Server gelöscht – auf diesem Gerät bleiben sie.', loeschenFrage: 'Diesen Eintrag löschen?', alleFrage: 'Alle gemerkten Eckdaten löschen?', ja: 'Ja', loeschen: 'Löschen' };

export function GedaechtnisKarte({ farben: f, texte, titelStil, nachSync }: {
  farben: { hg: string; text: string; grau: string; linie: string; akzent: string; flaeche: string }; texte?: typeof DE; titelStil?: object; nachSync?: () => void;
}) {
  const t = texte ?? DE;
  const [s, setS] = useState<GdStand | null>(null);
  const [frage, setFrage] = useState<null | 'gedaechtnis' | 'sync'>(null);
  useFocusEffect(useCallback(() => { void gedaechtnisStand().then(setS).catch(() => undefined); }, []));
  if (!s) return null;

  const schalten = async (art: 'gedaechtnis' | 'sync', an: boolean) => {
    try {
      const j = await gedaechtnisAktion({ aktion: 'einstellen', [art]: an, version: s.texte[art].version });
      setS({ ...s, optionen: j.optionen ?? s.optionen, eintraege: j.eintraege ?? s.eintraege }); setFrage(null);
      if (art === 'sync') { syncSetzen(an); if (an) nachSync?.(); }
    } catch (e) { Alert.alert(t.titel, e instanceof Error ? e.message : ''); }
  };
  const umschalten = (art: 'gedaechtnis' | 'sync', an: boolean) => {
    if (an) { setFrage(art); return; }
    Alert.alert(art === 'gedaechtnis' ? t.gedaechtnis : t.sync, art === 'gedaechtnis' ? t.ausGd : t.ausSync, [{ text: t.abbrechen, style: 'cancel' }, { text: t.ja, style: 'destructive', onPress: () => void schalten(art, false) }]);
  };
  const vergessen = (id?: string) => Alert.alert(id ? t.loeschenFrage : t.alleFrage, undefined, [{ text: t.abbrechen, style: 'cancel' }, { text: t.loeschen, style: 'destructive', onPress: () => {
    void gedaechtnisAktion({ aktion: id ? 'vergessen' : 'alle_loeschen', id }).then((j) => setS({ ...s, eintraege: j.eintraege ?? [] })).catch(() => undefined);
  } }]);

  const zeile = (art: 'gedaechtnis' | 'sync', titel: string, kurz: string) => (
    <View style={[st.zeile, { borderColor: f.linie }]}>
      <View style={{ flex: 1 }}><Text style={[st.t, { color: f.text }]}>{titel}</Text><Text style={[st.k, { color: f.grau }]}>{s.optionen[art] ? t.an : t.aus} · {kurz}</Text></View>
      <Switch value={s.optionen[art]} onValueChange={(v) => umschalten(art, v)} trackColor={{ true: f.akzent, false: f.linie }} accessibilityLabel={titel} />
    </View>
  );
  return (
    <View>
      <Text style={titelStil}>{t.titel}</Text>
      {zeile('gedaechtnis', t.gedaechtnis, t.gedaechtnisKurz)}
      {zeile('sync', t.sync, t.syncKurz)}
      {frage && (
        <View style={[st.frage, { borderColor: f.linie, backgroundColor: f.flaeche }]}>
          <Text style={[st.ft, { color: f.text }]}>{s.texte[frage].text}</Text>
          <View style={{ flexDirection: 'row', gap: 10, flexWrap: 'wrap', marginTop: 10 }}>
            <Pressable onPress={() => void schalten(frage, true)} style={[st.knopf, { backgroundColor: f.text }]}><Text style={{ color: f.hg, fontWeight: '700' }}>{t.einverstanden}</Text></Pressable>
            <Pressable onPress={() => setFrage(null)} style={[st.knopf, { borderWidth: 1, borderColor: f.linie }]}><Text style={{ color: f.text, fontWeight: '600' }}>{t.abbrechen}</Text></Pressable>
          </View>
        </View>
      )}
      {s.optionen.gedaechtnis && (
        <View style={{ marginTop: 12 }}>
          <Text style={[st.k, { color: f.grau }]}>{t.gemerkt}</Text>
          {s.eintraege.length === 0 ? <Text style={[st.k, { color: f.grau, marginTop: 8 }]}>{t.nichts}</Text> : s.eintraege.map((e) => (
            <Pressable key={e.id} onLongPress={() => vergessen(e.id)} style={[st.eintrag, { borderColor: f.linie }]}>
              <Text style={{ color: f.text, fontSize: 14, flex: 1 }}>{e.text}</Text>
              <Pressable onPress={() => vergessen(e.id)} hitSlop={8} accessibilityLabel={t.loeschen}><Text style={{ color: f.grau, fontSize: 20 }}>×</Text></Pressable>
            </Pressable>
          ))}
          {s.eintraege.length > 0 && <Pressable onPress={() => vergessen()} style={{ marginTop: 8 }}><Text style={{ color: f.text, textDecorationLine: 'underline' }}>{t.alleLoeschen}</Text></Pressable>}
        </View>
      )}
    </View>
  );
}
const st = StyleSheet.create({
  zeile: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderBottomWidth: 1 },
  t: { fontSize: 15, fontWeight: '600' },
  k: { fontSize: 13, marginTop: 2, lineHeight: 18 },
  frage: { borderWidth: 1, borderRadius: 14, padding: 14, marginTop: 12 },
  ft: { fontSize: 14, lineHeight: 20 },
  knopf: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 9 },
  eintrag: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, borderRadius: 10, paddingVertical: 8, paddingHorizontal: 12, marginTop: 6 },
});
