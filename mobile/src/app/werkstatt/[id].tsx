// Werkstatt-Abschnitt: Original (unveränderlich) · Mein Diktat · Lektorat. Spezifikation: AUTORENWERKSTATT_SPEC.md
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import {
  createAudioPlayer, requestRecordingPermissionsAsync, RecordingPresets, setAudioModeAsync,
  useAudioRecorder, useAudioRecorderState, type AudioPlayer,
} from 'expo-audio';
import {
  abschnitt as abschnittLaden, ART, aufnahmeHochladen, freigeben as freigebenApi, interview, lektorat as lektoratApi, MENSCH, naechster,
  pruefen as pruefenApi, saetzeTeilen, HERKUNFT, sprachdatei, STATUS, STUFEN, textSpeichern, uebersicht,
  type Abschnitt, type Fassung, type Lektorat, type Pruefung,
} from '../../lib/werkstatt';
import { Knopf } from '../../components/Knopf';
import { C, eyebrow } from '../../lib/theme';

type Tab = 'original' | 'diktat' | 'lektorat';
const TABS: [Tab, string][] = [['original', 'Original'], ['diktat', 'Mein Diktat'], ['lektorat', 'Lektorat']];
const uhr = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const fehlerText = (e: unknown) => (e instanceof Error ? e.message : 'Da ist etwas schiefgelaufen.');

/* ── Vorlesen mit Bernds Stimme ── */
function useVorlesen() {
  const [laeuft, setLaeuft] = useState(false);
  const stop = useRef(false);
  const player = useRef<AudioPlayer | null>(null);
  const anhalten = useCallback(() => { stop.current = true; player.current?.pause(); player.current?.remove(); player.current = null; setLaeuft(false); }, []);
  const vorlesen = useCallback(async (text: string) => {
    anhalten(); stop.current = false; setLaeuft(true);
    try {
      await setAudioModeAsync({ playsInSilentMode: true });
      const teile = saetzeTeilen(text);
      let naechste: Promise<string> | null = sprachdatei(teile[0], 0);
      for (let i = 0; i < teile.length && !stop.current; i++) {
        const datei = await naechste!;
        naechste = i + 1 < teile.length ? sprachdatei(teile[i + 1], i + 1) : null;
        if (stop.current) break;
        await new Promise<void>((ok) => {
          const p = createAudioPlayer(datei); player.current = p;
          const sub = p.addListener('playbackStatusUpdate', (st) => { if (st.didJustFinish || stop.current) { sub.remove(); p.remove(); ok(); } });
          p.play();
        });
      }
    } catch (e) { Alert.alert('Vorlesen', fehlerText(e)); }
    setLaeuft(false);
  }, [anhalten]);
  useEffect(() => anhalten, [anhalten]);
  return { vorlesen, anhalten, laeuft };
}

export default function WerkstattAbschnitt() {
  const { id, buch } = useLocalSearchParams<{ id: string; buch?: string }>();
  const [a, setA] = useState<Abschnitt | null>(null);
  const [fs, setFs] = useState<Fassung[]>([]);
  const [verlagsmodus, setVerlagsmodus] = useState(false);
  const [tab, setTab] = useState<Tab>('original');
  const [laedt, setLaedt] = useState('');
  const [diktat, setDiktat] = useState('');
  const [meine, setMeine] = useState('');
  const [stufe, setStufe] = useState(2);
  const [lekt, setLekt] = useState<Lektorat | null>(null);
  const [befunde, setBefunde] = useState<Pruefung | null>(null);
  const [verlauf, setVerlauf] = useState<{ frage: string; antwort: string }[]>([]);
  const [frage, setFrage] = useState<string | null>(null);
  const [antwort, setAntwort] = useState('');
  const [offenerUpload, setOffenerUpload] = useState<{ uri: string; dauer: number } | null>(null);
  const { vorlesen, anhalten, laeuft } = useVorlesen();

  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const rec = useAudioRecorderState(recorder, 500);
  const [pausiert, setPausiert] = useState(false);
  const aktiv = rec.isRecording || pausiert;

  const laden = useCallback(async () => {
    const j = await abschnittLaden(String(id));
    setA(j.abschnitt); setFs(j.fassungen);
    const m = [...j.fassungen].reverse().find((f) => MENSCH.includes(f.art));
    setDiktat(m?.text ?? '');
    const l = [...j.fassungen].reverse().find((f) => f.art === 'lektorat' || f.art === 'autorenfassung');
    setMeine(l?.text ?? '');
    return j.abschnitt;
  }, [id]);

  useEffect(() => {
    setLekt(null); setBefunde(null); setVerlauf([]); setFrage(null); setTab('original');
    void laden().then((ab) => uebersicht(ab.buch_id).then((u) => setVerlagsmodus(u.buch.verlagsmodus))).catch((e: unknown) => Alert.alert('Werkstatt', fehlerText(e)));
  }, [laden]);
  useEffect(() => { if (verlagsmodus && stufe === 4) setStufe(3); }, [verlagsmodus, stufe]);

  const tun = async (was: string, f: () => Promise<void>) => {
    if (laedt) return;
    setLaedt(was);
    try { await f(); } catch (e) { Alert.alert('Werkstatt', fehlerText(e)); }
    setLaedt('');
  };
  const mensch = [...fs].reverse().find((f) => MENSCH.includes(f.art)) ?? null;

  /* Aufnahme */
  const aufnehmen = async () => {
    anhalten();
    if (pausiert) { recorder.record(); setPausiert(false); return; }
    if (rec.isRecording) { recorder.pause(); setPausiert(true); return; }
    const p = await requestRecordingPermissionsAsync();
    if (!p.granted) { Alert.alert('Mikrofon', 'Bitte erlaube das Mikrofon für Selfpublishbot in den Einstellungen.'); return; }
    const ios = Platform.OS === 'ios';
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true, allowsBackgroundRecording: ios, shouldPlayInBackground: ios });
    if (!ios) await activateKeepAwakeAsync('aufnahme');
    await recorder.prepareToRecordAsync();
    recorder.record();
    void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
  };
  const senden = (uri: string, dauer: number) => tun('Aufnahme wird gesichert und abgeschrieben …', async () => {
    try {
      const r = await aufnahmeHochladen(String(id), uri, dauer);
      setOffenerUpload(null);
      await laden();
      if (r.transkript) setTab('diktat');
      else Alert.alert('Aufnahme gespeichert', r.hinweis ?? 'Das Transkript fehlt noch. Du kannst den Text auch selbst eintippen.');
    } catch (e) { setOffenerUpload({ uri, dauer }); throw e; }
  });
  const beenden = async () => {
    const dauer = (rec.durationMillis ?? 0) / 1000;
    await recorder.stop(); setPausiert(false);
    deactivateKeepAwake('aufnahme');
    await setAudioModeAsync({ allowsRecording: false, allowsBackgroundRecording: false });
    const uri = recorder.uri;
    if (!uri) { Alert.alert('Aufnahme', 'Die Aufnahme konnte nicht gesichert werden.'); return; }
    void senden(uri, dauer);
  };

  /* Diktat-Text speichern (korrigiert oder selbst geschrieben) */
  const diktatSpeichern = () => tun('Speichert …', async () => {
    const t = diktat.trim();
    if (!t || t === mensch?.text) return;
    await textSpeichern(String(id), mensch && mensch.art !== 'geschrieben' ? 'korrigiertes_transkript' : 'geschrieben', t, mensch?.id);
    await laden();
  });

  /* Bernd-Interview */
  const bernd = () => tun('Bernd überlegt …', async () => {
    const neu = frage && antwort.trim() ? [...verlauf, { frage, antwort: antwort.trim() }] : verlauf;
    setVerlauf(neu); setAntwort('');
    setFrage((await interview(String(id), neu)).frage);
  });

  /* Lektorat, Prüfung, Freigabe */
  const lektorieren = () => tun('Lektorat läuft …', async () => {
    const r = await lektoratApi(String(id), stufe, mensch?.id);
    setLekt(r); setMeine(r.text); setBefunde(null);
    await laden(); setMeine(r.text);
  });
  const meineSpeichern = async () => {
    const letzte = [...fs].reverse().find((f) => f.art === 'lektorat' || f.art === 'autorenfassung');
    if (letzte && letzte.text === meine) return letzte.id;
    const r = await textSpeichern(String(id), 'autorenfassung', meine, letzte?.id);
    await laden(); return r.fassung_id;
  };
  const pruefen = () => tun('Prüft …', async () => { setBefunde(await pruefenApi(String(id), await meineSpeichern())); });
  const freigeben = () => Alert.alert('Abschnitt freigeben?', 'Ich gebe diesen Abschnitt bewusst als meine finale Fassung frei.', [
    { text: 'Abbrechen', style: 'cancel' },
    { text: 'Freigeben', onPress: () => void tun('Gibt frei …', async () => {
      const r = await freigebenApi(String(id), await meineSpeichern());
      setBefunde(r);
      if (!r.freigegeben) { Alert.alert('Noch nicht freigegeben', r.hinweis ?? 'Bitte die markierten Punkte klären.'); return; }
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await laden();
    }) },
  ]);
  const weiter = () => tun('Lädt …', async () => {
    const n = await naechster(String(buch || a?.buch_id), String(id));
    if (n.id) router.replace({ pathname: '/werkstatt/[id]', params: { id: n.id, buch: buch || a?.buch_id } });
    else Alert.alert('Geschafft', 'Das war der letzte Abschnitt des Buchs.');
  });

  if (!a) return <SafeAreaView style={s.voll}><ActivityIndicator color={C.gold} style={{ marginTop: 60 }} /></SafeAreaView>;
  const sek = (rec.durationMillis ?? 0) / 1000;

  return (
    <SafeAreaView style={s.voll}>
      <View style={s.kopf}>
        <Pressable onPress={() => { anhalten(); if (aktiv) { Alert.alert('Aufnahme läuft', 'Bitte erst beenden.'); return; } router.back(); }} hitSlop={12} accessibilityLabel="Zurück">
          <Ionicons name="chevron-back" size={26} color={C.weiss} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={eyebrow} numberOfLines={1}>{a.kapitel_titel ?? `Kapitel ${a.kapitel_nr}`} · Abschnitt {a.pos + 1}</Text>
          <Text style={s.status}>{STATUS[a.status] ?? a.status}{verlagsmodus ? '  ·  Verlagsmodus' : ''}</Text>
        </View>
        <Pressable onPress={weiter} hitSlop={12} accessibilityLabel="Nächster Abschnitt"><Ionicons name="chevron-forward" size={24} color={C.weiss} /></Pressable>
      </View>

      <View style={s.tabs}>
        {TABS.map(([k, l]) => (
          <Pressable key={k} onPress={() => setTab(k)} style={[s.tab, tab === k && s.tabAn]} accessibilityRole="tab" accessibilityState={{ selected: tab === k }}>
            <Text style={[s.tabT, tab === k && { color: C.schwarz }]}>{l}</Text>
          </Pressable>
        ))}
      </View>
      {!!laedt && <View style={s.laedt}><ActivityIndicator color={C.weiss} size="small" /><Text style={s.laedtT}>{laedt}</Text></View>}

      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: 140 }} keyboardShouldPersistTaps="handled">
          {tab === 'original' && (
            <>
              <Text style={s.meta}>{a.woerter} Wörter · unveränderlich</Text>
              <View style={s.reihe}>
                <Knopf titel={laeuft ? 'Stopp' : 'Vorlesen'} art="rahmen" onPress={() => (laeuft ? anhalten() : void vorlesen(a.original))} style={{ flex: 1 }} />
                <Knopf titel="Bernd, frag mich" art="rahmen" onPress={bernd} style={{ flex: 1 }} deaktiviert={!!laedt} />
              </View>
              {frage && (
                <View style={s.frage}>
                  <Text style={eyebrow}>Bernd fragt</Text>
                  <Text style={s.frageT}>{frage}</Text>
                  <TextInput value={antwort} onChangeText={setAntwort} placeholder="Kurz antworten (oder unter „Mein Diktat“ einsprechen)" placeholderTextColor={C.grau} multiline style={s.feldKlein} />
                  <Knopf titel="Antwort senden – nächste Frage" art="text" onPress={bernd} deaktiviert={!antwort.trim() || !!laedt} />
                </View>
              )}
              <Text style={s.text} selectable>{a.original}</Text>
            </>
          )}

          {tab === 'diktat' && (
            <>
              <View style={s.aufnahme}>
                <Text style={s.zeit}>{uhr(sek)}</Text>
                <Text style={s.meta}>{rec.isRecording ? (Platform.OS === 'ios' ? 'Nimmt auf – läuft auch bei gesperrtem Bildschirm weiter' : 'Nimmt auf – der Bildschirm bleibt an') : pausiert ? 'Pausiert' : 'Sprich den Abschnitt in deinen eigenen Worten ein.'}</Text>
                <View style={s.reihe}>
                  <Pressable onPress={() => void aufnehmen()} style={[s.mikro, rec.isRecording && s.mikroAn]} accessibilityLabel={rec.isRecording ? 'Pause' : 'Aufnahme starten'} disabled={!!laedt}>
                    <Ionicons name={rec.isRecording ? 'pause' : 'mic'} size={30} color={rec.isRecording ? C.schwarz : C.weiss} />
                  </Pressable>
                  {aktiv && (
                    <Pressable onPress={() => void beenden()} style={s.mikro} accessibilityLabel="Aufnahme beenden und senden">
                      <Ionicons name="stop" size={28} color={C.weiss} />
                    </Pressable>
                  )}
                </View>
                {offenerUpload && <Knopf titel="Aufnahme erneut senden" onPress={() => void senden(offenerUpload.uri, offenerUpload.dauer)} style={{ alignSelf: 'stretch', marginTop: 12 }} />}
              </View>
              <Text style={[eyebrow, { marginTop: 22 }]}>{mensch ? ART[mensch.art] ?? mensch.art : 'Oder selbst schreiben'}</Text>
              <TextInput value={diktat} onChangeText={setDiktat} multiline placeholder="Dein Text in deinen Worten …" placeholderTextColor={C.grau} style={s.feld} textAlignVertical="top" />
              <Knopf titel="Speichern" onPress={diktatSpeichern} deaktiviert={!diktat.trim() || diktat.trim() === mensch?.text || !!laedt} />
              <Text style={s.klein}>Jede Fassung wird neu gespeichert, nichts wird überschrieben. Dein Original bleibt unverändert.</Text>
            </>
          )}

          {tab === 'lektorat' && (
            <>
              <View style={s.reihe}>
                {[1, 2, 3, 4].filter((n) => !(verlagsmodus && n === 4)).map((n) => (
                  <Pressable key={n} onPress={() => setStufe(n)} style={[s.stufe, stufe === n && s.tabAn]}>
                    <Text style={[s.stufeT, stufe === n && { color: C.schwarz }]}>{n}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={s.meta}>Stufe {stufe}: {STUFEN[stufe]}</Text>
              <Knopf titel="Lektorieren" onPress={lektorieren} deaktiviert={!mensch || !!laedt} style={{ marginTop: 10 }} />
              {!mensch && <Text style={s.klein}>Erst diktieren oder schreiben – das Lektorat bearbeitet nur deine eigenen Worte.</Text>}

              {lekt && (
                <View style={{ marginTop: 16 }}>
                  {lekt.aenderungen.length > 0 && <Text style={s.meta}>{lekt.aenderungen.length} Änderungen</Text>}
                  {lekt.aenderungen.slice(0, 8).map((c, i) => (
                    <Text key={i} style={s.aend}><Text style={s.weg}>{c.vorher}</Text>{'  →  '}<Text style={s.neu}>{c.nachher}</Text>{c.grund ? `  (${c.grund})` : ''}</Text>
                  ))}
                  {lekt.nicht_belegt.length > 0 && <Liste titel="Nicht in deinen Worten belegt" punkte={lekt.nicht_belegt} />}
                  {lekt.fragen.length > 0 && <Liste titel="Rückfragen" punkte={lekt.fragen} />}
                  {lekt.ki_vorschlaege.length > 0 && <Liste titel="KI-Vorschläge (nicht übernommen)" punkte={lekt.ki_vorschlaege} />}
                </View>
              )}

              <Text style={[eyebrow, { marginTop: 22 }]}>Meine Fassung</Text>
              <TextInput value={meine} onChangeText={setMeine} multiline placeholder="Nach dem Lektorat steht hier deine Fassung – du kannst sie frei bearbeiten." placeholderTextColor={C.grau} style={s.feld} textAlignVertical="top" />
              {befunde && (
                <View style={s.befunde}>
                  {befunde.befunde.length === 0 && <Text style={s.ok}>Keine Auffälligkeiten.</Text>}
                  {befunde.befunde.map((b, i) => <Text key={i} style={[s.befund, b.schwere === 'blockiert' && { color: C.fehler }]}>{b.schwere === 'blockiert' ? '■' : b.schwere === 'warnung' ? '▲' : '•'}  {b.text}</Text>)}
                  {!!befunde.absaetze?.length && <Text style={[eyebrow, { marginTop: 10 }]}>Herkunft je Absatz</Text>}
                  {befunde.absaetze?.map((x) => <Text key={x.absatz} style={[s.befund, x.herkunft === 'nicht_belegt' && { color: C.fehler }]}>{x.absatz}. {HERKUNFT[x.herkunft] ?? x.herkunft} – {x.anfang.slice(0, 50)} …</Text>)}
                </View>
              )}
              <View style={s.reihe}>
                <Knopf titel="Prüfen" art="rahmen" onPress={pruefen} deaktiviert={!meine.trim() || !!laedt} style={{ flex: 1 }} />
                <Knopf titel="Freigeben" onPress={freigeben} deaktiviert={!meine.trim() || !!laedt} style={{ flex: 1 }} />
              </View>
              {a.status === 'freigegeben' && <Knopf titel="Nächster Abschnitt ›" art="text" onPress={weiter} style={{ marginTop: 8 }} />}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Liste({ titel, punkte }: { titel: string; punkte: string[] }) {
  return (
    <View style={{ marginTop: 12 }}>
      <Text style={eyebrow}>{titel}</Text>
      {punkte.map((p, i) => <Text key={i} style={s.punkt}>•  {p}</Text>)}
    </View>
  );
}

const s = StyleSheet.create({
  voll: { flex: 1, backgroundColor: C.schwarz },
  kopf: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 10 },
  status: { color: C.weiss, fontWeight: '700', fontSize: 14, marginTop: 2 },
  tabs: { flexDirection: 'row', marginHorizontal: 20, borderWidth: 1, borderColor: C.weiss },
  tab: { flex: 1, paddingVertical: 10, alignItems: 'center' },
  tabAn: { backgroundColor: C.gold },
  tabT: { color: C.weiss, fontSize: 12, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
  laedt: { flexDirection: 'row', gap: 10, alignItems: 'center', marginHorizontal: 20, marginTop: 10, padding: 10, backgroundColor: C.dunkel },
  laedtT: { color: C.weiss, fontSize: 13 },
  meta: { color: C.grau, fontSize: 12, marginTop: 6 },
  reihe: { flexDirection: 'row', gap: 10, marginTop: 12, alignItems: 'center' },
  text: { color: C.weiss, fontSize: 17, lineHeight: 27, marginTop: 18 },
  frage: { marginTop: 16, borderLeftWidth: 3, borderColor: C.gold, backgroundColor: C.dunkel, padding: 12 },
  frageT: { color: C.weiss, fontSize: 16, lineHeight: 23, marginTop: 6 },
  feldKlein: { borderWidth: 1, borderColor: C.linie, backgroundColor: C.schwarz, color: C.weiss, padding: 10, marginTop: 10, minHeight: 60, fontSize: 15 },
  aufnahme: { alignItems: 'center', borderWidth: 1, borderColor: C.linie, padding: 20 },
  zeit: { color: C.weiss, fontSize: 40, fontWeight: '800', fontVariant: ['tabular-nums'] },
  mikro: { width: 72, height: 72, borderRadius: 36, borderWidth: 2, borderColor: C.weiss, alignItems: 'center', justifyContent: 'center' },
  mikroAn: { backgroundColor: C.fehler, borderColor: C.fehler },
  feld: { borderRadius: 22, borderWidth: 1, borderColor: C.linie, color: C.weiss, padding: 12, minHeight: 220, fontSize: 16, lineHeight: 24, marginTop: 8, marginBottom: 12 },
  klein: { color: C.grau, fontSize: 12, lineHeight: 17, marginTop: 10 },
  stufe: { width: 52, height: 44, borderWidth: 1, borderColor: C.weiss, alignItems: 'center', justifyContent: 'center' },
  stufeT: { color: C.weiss, fontWeight: '800', fontSize: 16 },
  aend: { color: C.weiss, fontSize: 14, lineHeight: 20, marginTop: 6 },
  weg: { textDecorationLine: 'line-through', color: C.grau },
  neu: { fontWeight: '700' },
  punkt: { color: C.weiss, fontSize: 14, lineHeight: 20, marginTop: 4 },
  befunde: { borderWidth: 1, borderColor: C.linie, padding: 12, marginBottom: 4 },
  befund: { color: C.weiss, fontSize: 14, lineHeight: 20, marginTop: 2 },
  ok: { color: C.weiss, fontSize: 14 },
});
