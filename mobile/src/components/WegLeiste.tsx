// Weg-Leiste der App (Marcel 14.12.2026, wie in der Bot-Vorlage): Ziel, Schritte mit Fortschritt, Preis am Schritt.
// Stand = Arten vom Server (/api/weg) + was nur auf dem Gerät liegt (lokaleArten). Logik: ../lib/weg.ts.
import { useCallback, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { wegStand, WEG_TEXTE, type WegKonfig, type WegSchritt } from '../lib/weg';

const tx = WEG_TEXTE.de;
// Store-Regeln: in der App keine Beträge für Käufe außerhalb der App – nur der Hinweis, dass der Schritt etwas kostet
const KOSTET = 'kostenpflichtig';
const KOSTET_SATZ = 'Dieser Schritt ist kostenpflichtig.';
const F = { text: '#1D1D1F', grau: '#6E6E73', linie: '#E5E5EA', hell: '#F2F2F7', weiss: '#FFFFFF' };
const hell = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return false; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6; };

export function WegLeiste({ laden, lokaleArten = [], hier, gehe, akzent }: {
  laden: () => Promise<{ weg: WegKonfig; arten: string[] }>;
  lokaleArten?: string[];
  hier?: string;
  gehe: (s: WegSchritt) => void;
  akzent: string;
}) {
  const [daten, setDaten] = useState<{ weg: WegKonfig; arten: string[] } | null>(null);
  useFocusEffect(useCallback(() => {
    let aus = false;
    laden().then((d) => { if (!aus && d?.weg) setDaten(d); }).catch(() => undefined);
    return () => { aus = true; };
  }, [laden]));
  const schluessel = lokaleArten.join('|');
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const weg = useMemo(() => (daten ? wegStand(daten.weg, [...daten.arten, ...lokaleArten]) : null), [daten, schluessel]);
  if (!weg) return null;
  const auf = hell(akzent) ? F.text : F.weiss;
  const akt = weg.naechster !== null ? weg.schritte[weg.naechster] : null;
  return (
    <View style={s.box} accessibilityLabel={`${tx.ziel}: ${weg.ziel}. ${weg.zeile}`}>
      <View style={s.kopf}>
        <Text style={s.ziel} numberOfLines={2}><Text style={[s.tag, { backgroundColor: akzent, color: auf }]}> {tx.ziel} </Text>  {weg.ziel}</Text>
        <Text style={s.zeile}>{weg.zeile}</Text>
      </View>
      <View style={s.balken}><View style={{ height: 4, width: `${Math.round((weg.erledigt / weg.gesamt) * 100)}%`, backgroundColor: akzent }} /></View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingTop: 10 }}>
        {weg.schritte.map((st, i) => (
          <Pressable key={st.id} onPress={() => gehe(st)} accessibilityRole="button"
            style={[s.schritt, st.aktuell && { borderColor: akzent, borderWidth: 2 }, !!st.tab && st.tab === hier && { backgroundColor: F.hell }]}>
            <View style={[s.nr, st.erledigt && { backgroundColor: akzent }, st.aktuell && { backgroundColor: F.text }]}>
              <Text style={[s.nrText, st.erledigt && { color: auf }, st.aktuell && { color: F.weiss }]}>{st.erledigt ? '✓' : i + 1}</Text>
            </View>
            <View style={{ flexShrink: 1 }}>
              <Text style={s.titel} numberOfLines={1}>{st.titel}</Text>
              <Text style={[s.preis, !st.kostenlos && s.kostet]} numberOfLines={1}>{st.kostenlos ? tx.kostenlos : KOSTET}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
      {akt && (
        <Pressable onPress={() => gehe(akt)} style={{ marginTop: 12 }} accessibilityRole="button">
          <Text style={s.weiterText} numberOfLines={3}>{akt.text}{akt.preis ? ` ${KOSTET_SATZ}` : ` ${tx.kostenlosSatz}`}</Text>
          <Text style={[s.weiterKnopf, { color: hell(akzent) ? F.text : akzent }]}>{tx.weiter}: {akt.titel} ›</Text>
        </Pressable>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  box: { alignSelf: 'stretch', borderWidth: 1, borderColor: F.linie, borderRadius: 16, padding: 14, marginBottom: 14, backgroundColor: F.weiss },
  kopf: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 10 },
  ziel: { flex: 1, color: F.text, fontSize: 15, fontWeight: '600', lineHeight: 21 },
  tag: { fontSize: 11, fontWeight: '700' },
  zeile: { color: F.grau, fontSize: 13, fontWeight: '600' },
  balken: { height: 4, borderRadius: 4, backgroundColor: F.hell, overflow: 'hidden', marginTop: 10 },
  schritt: { flexDirection: 'row', alignItems: 'center', gap: 8, minWidth: 150, maxWidth: 220, paddingVertical: 9, paddingHorizontal: 12, borderWidth: 1, borderColor: F.linie, borderRadius: 12, backgroundColor: F.weiss },
  nr: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: F.hell },
  nrText: { color: F.grau, fontSize: 12, fontWeight: '700' },
  titel: { color: F.text, fontSize: 14, fontWeight: '600' },
  preis: { color: '#34A853', fontSize: 12 },
  kostet: { color: '#B26A00' },
  weiterText: { color: F.text, fontSize: 14, lineHeight: 20 },
  weiterKnopf: { marginTop: 6, fontSize: 15, fontWeight: '700' },
});
