import type { ReactNode } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { C } from '../lib/theme';

export const eur = (n: number | null | undefined) => (n == null ? '–' : n.toLocaleString('de-DE', { style: 'currency', currency: 'EUR' }));

export function Kpi({ label, wert }: { label: string; wert: string }) {
  return <View style={s.kpi}><Text style={s.kl}>{label}</Text><Text style={s.kw}>{wert}</Text></View>;
}
export function Zeile({ titel, unter, rechts, rechtsUnter, tag }: { titel: string; unter?: string; rechts: string; rechtsUnter?: string; tag?: string }) {
  return (
    <View style={s.zeile}>
      <View style={{ flex: 1 }}>
        <Text style={s.t}>{titel}{tag ? <Text style={s.tag}>  {tag.toUpperCase()}</Text> : null}</Text>
        {!!unter && <Text style={s.u}>{unter}</Text>}
      </View>
      <View style={{ alignItems: 'flex-end' }}><Text style={s.t}>{rechts}</Text>{!!rechtsUnter && <Text style={s.u}>{rechtsUnter}</Text>}</View>
    </View>
  );
}
export function Hinweis({ children }: { children: ReactNode }) { return <View style={s.hin}><Text style={s.hinT}>{children}</Text></View>; }

const s = StyleSheet.create({
  kpi: { flex: 1, borderWidth: 1, borderColor: C.linie, padding: 14 },
  kl: { fontSize: 10, letterSpacing: 2, textTransform: 'uppercase', color: C.grau },
  kw: { fontSize: 20, fontWeight: '800', color: C.weiss, marginTop: 6, fontVariant: ['tabular-nums'] },
  zeile: { flexDirection: 'row', gap: 12, paddingVertical: 14, borderBottomWidth: 1, borderColor: C.linie },
  t: { fontSize: 15, color: C.weiss, fontVariant: ['tabular-nums'] },
  u: { fontSize: 12, color: C.grau, marginTop: 2 },
  tag: { fontSize: 10, color: C.gold, fontWeight: '800' },
  hin: { borderLeftWidth: 3, borderColor: C.gold, backgroundColor: C.dunkel, padding: 12, marginVertical: 6 },
  hinT: { color: C.weiss, fontSize: 14, lineHeight: 20 },
});
