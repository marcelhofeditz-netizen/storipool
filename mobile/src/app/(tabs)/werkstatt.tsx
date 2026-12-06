import { useCallback, useState } from 'react';
import { Alert, Linking, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { ApiError } from '../../lib/api';
import { ORIGIN } from '../../lib/config';
import { kapitelListe, STATUS, uebersicht, werkstattBuecher, type Uebersicht, type WBuch } from '../../lib/werkstatt';
import { Knopf } from '../../components/Knopf';
import { Hinweis, Kpi } from '../../components/Liste';
import { C, eyebrow, titel } from '../../lib/theme';

export default function Werkstatt() {
  const [buecher, setBuecher] = useState<WBuch[] | null>(null);
  const [buch, setBuch] = useState<string | null>(null);
  const [ueb, setUeb] = useState<Uebersicht | null>(null);
  const [offen, setOffen] = useState<number | null>(null);
  const [liste, setListe] = useState<Record<number, { id: string; pos: number; status: string }[]>>({});
  const [laedt, setLaedt] = useState(false);

  const laden = useCallback(async (id?: string | null) => {
    setLaedt(true);
    try {
      const b = (await werkstattBuecher()).buecher;
      setBuecher(b);
      const ziel = id ?? buch ?? (b.length === 1 ? b[0].id : null);
      if (ziel) { setBuch(ziel); setUeb(await uebersicht(ziel)); }
    } catch (e) { Alert.alert('Werkstatt', e instanceof ApiError ? e.message : 'Nicht abrufbar.'); }
    setLaedt(false);
  }, [buch]);
  useFocusEffect(useCallback(() => { void laden(); setListe({}); }, [laden]));

  const kapitel = async (nr: number) => {
    if (offen === nr) { setOffen(null); return; }
    setOffen(nr);
    if (!liste[nr] && buch) {
      try { const r = await kapitelListe(buch, nr); setListe((l) => ({ ...l, [nr]: r.abschnitte })); } catch { /* bleibt leer */ }
    }
  };
  const oeffnen = (id: string) => router.push({ pathname: '/werkstatt/[id]', params: { id, buch: buch ?? '' } });

  const fertig = ueb ? ueb.gesamt.status.freigegeben ?? 0 : 0;
  const inArbeit = ueb ? (ueb.gesamt.status.begonnen ?? 0) + (ueb.gesamt.status.diktiert ?? 0) + (ueb.gesamt.status.lektoriert ?? 0) : 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.schwarz }} edges={['top']}>
      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 48 }} refreshControl={<RefreshControl refreshing={laedt} onRefresh={() => laden()} tintColor={C.gold} />}>
        <Text style={eyebrow}>Autorenwerkstatt</Text>
        <Text style={[titel, { marginTop: 4, marginBottom: 18 }]}>{ueb && buch ? ueb.buch.titel : 'Werkstatt'}</Text>

        {buecher && buecher.length === 0 && (
          <>
            <Hinweis>Hier arbeitest du ein fertiges Manuskript Abschnitt für Abschnitt durch: vorlesen lassen, selbst einsprechen, lektorieren, freigeben. Dein Original bleibt dabei unverändert.</Hinweis>
            <Knopf titel="Manuskript im Browser hochladen" art="rahmen" onPress={() => void Linking.openURL(`${ORIGIN}/app#werkstatt`)} style={{ marginTop: 18 }} />
            <Text style={s.klein}>Word, Markdown oder Text. Danach erscheint das Buch hier in der App.</Text>
          </>
        )}

        {buecher && buecher.length > 1 && (
          <View style={s.reihe}>
            {buecher.map((b) => (
              <Pressable key={b.id} onPress={() => { setOffen(null); setListe({}); void laden(b.id); }} style={[s.chip, buch === b.id && s.chipAn]}>
                <Text style={[s.chipT, buch === b.id && { color: C.schwarz }]} numberOfLines={1}>{b.titel}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {ueb && buch && (
          <>
            {ueb.buch.verlagsmodus && <Text style={s.tag}>VERLAGSMODUS</Text>}
            <View style={s.kpis}>
              <Kpi label="Freigegeben" wert={`${fertig}/${ueb.gesamt.abschnitte}`} />
              <Kpi label="In Arbeit" wert={String(inArbeit)} />
              <Kpi label="Diktiert" wert={`${ueb.gesamt.diktat_minuten} min`} />
            </View>
            <View style={s.balken}><View style={[s.balkenIn, { width: `${ueb.gesamt.abschnitte ? (fertig / ueb.gesamt.abschnitte) * 100 : 0}%` }]} /></View>

            {ueb.weiterarbeiten && (
              <Pressable onPress={() => oeffnen(ueb.weiterarbeiten!.abschnitt_id)} style={s.weiter} accessibilityRole="button">
                <Text style={eyebrow}>Weiterarbeiten · Kapitel {ueb.weiterarbeiten.kapitel_nr} · Abschnitt {ueb.weiterarbeiten.pos + 1}</Text>
                <Text style={s.anfang} numberOfLines={3}>{ueb.weiterarbeiten.anfang} …</Text>
                <Text style={s.los}>Öffnen ›</Text>
              </Pressable>
            )}

            <Text style={[eyebrow, { marginTop: 26, marginBottom: 6 }]}>Kapitel</Text>
            {ueb.kapitel.map((k) => (
              <View key={k.nr} style={s.kap}>
                <Pressable onPress={() => void kapitel(k.nr)} style={s.kapKopf} accessibilityRole="button">
                  <Text style={s.kapT} numberOfLines={2}>{k.titel ?? `Kapitel ${k.nr}`}</Text>
                  <Text style={s.kapZ}>{k.freigegeben}/{k.abschnitte}</Text>
                  <Ionicons name={offen === k.nr ? 'chevron-up' : 'chevron-down'} size={18} color={C.grau} />
                </Pressable>
                {offen === k.nr && (
                  <View style={s.reihe}>
                    {(liste[k.nr] ?? []).map((x) => (
                      <Pressable key={x.id} onPress={() => oeffnen(x.id)} style={[s.nr, x.status === 'freigegeben' && s.nrFertig, ['begonnen', 'diktiert', 'lektoriert'].includes(x.status) && s.nrArbeit]}
                        accessibilityLabel={`Abschnitt ${x.pos + 1}, ${STATUS[x.status] ?? x.status}`}>
                        <Text style={[s.nrT, x.status === 'freigegeben' && { color: C.schwarz }]}>{x.pos + 1}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  klein: { color: C.grau, fontSize: 12, lineHeight: 17, marginTop: 12 },
  reihe: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginVertical: 10 },
  chip: { borderRadius: 999, borderWidth: 1, borderColor: C.linie, paddingVertical: 8, paddingHorizontal: 12, maxWidth: '100%' },
  chipAn: { backgroundColor: C.gold, borderColor: C.gold },
  chipT: { color: C.weiss, fontSize: 13, fontWeight: '600' },
  tag: { fontSize: 10, letterSpacing: 2, fontWeight: '800', color: C.weiss, marginBottom: 10 },
  kpis: { flexDirection: 'row', gap: 8 },
  balken: { height: 4, backgroundColor: C.linie, marginTop: 12 },
  balkenIn: { height: 4, backgroundColor: C.gold },
  weiter: { marginTop: 20, borderWidth: 1.5, borderColor: C.weiss, padding: 16 },
  anfang: { color: C.weiss, fontSize: 15, lineHeight: 22, marginTop: 8 },
  los: { color: C.weiss, fontWeight: '800', marginTop: 10, letterSpacing: 1 },
  kap: { borderBottomWidth: 1, borderColor: C.linie },
  kapKopf: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 14 },
  kapT: { flex: 1, color: C.weiss, fontSize: 15 },
  kapZ: { color: C.grau, fontSize: 12, fontVariant: ['tabular-nums'] },
  nr: { borderRadius: 14, width: 40, height: 40, borderWidth: 1, borderColor: C.linie, alignItems: 'center', justifyContent: 'center' },
  nrArbeit: { borderColor: C.weiss, borderWidth: 1.5 },
  nrFertig: { backgroundColor: C.gold, borderColor: C.gold },
  nrT: { color: C.weiss, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
