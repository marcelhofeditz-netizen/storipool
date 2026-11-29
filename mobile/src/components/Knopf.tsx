import { ActivityIndicator, Pressable, StyleSheet, Text, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';
import { C } from '../lib/theme';

export function Knopf({ titel, onPress, art = 'voll', laedt, style, deaktiviert }: {
  titel: string; onPress: () => void; art?: 'voll' | 'rahmen' | 'text'; laedt?: boolean; style?: ViewStyle; deaktiviert?: boolean;
}) {
  const voll = art === 'voll';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={laedt || deaktiviert}
      onPress={() => { void Haptics.selectionAsync(); onPress(); }}
      style={({ pressed }) => [s.base, voll ? s.voll : art === 'rahmen' ? s.rahmen : s.text, (pressed || deaktiviert) && { opacity: 0.6 }, style]}
    >
      {laedt ? <ActivityIndicator color={voll ? C.schwarz : C.weiss} /> : <Text style={[s.label, { color: voll ? C.schwarz : C.weiss }]}>{titel}</Text>}
    </Pressable>
  );
}

const s = StyleSheet.create({
  base: { minHeight: 52, paddingHorizontal: 20, alignItems: 'center', justifyContent: 'center' },
  voll: { backgroundColor: C.gold },
  rahmen: { borderWidth: 1.5, borderColor: C.weiss, backgroundColor: 'transparent' },
  text: { backgroundColor: 'transparent', minHeight: 44 },
  label: { fontSize: 15, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
});
