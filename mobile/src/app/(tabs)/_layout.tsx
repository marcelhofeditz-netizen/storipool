import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { C } from '../../lib/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Reiter in der Akzentfarbe der Figur, ruhig und flach (Marcel 13.12.2026)
        tabBarActiveTintColor: C.gruen,
        tabBarInactiveTintColor: C.grau,
        tabBarStyle: { borderTopColor: C.linie, backgroundColor: C.schwarz, borderTopWidth: 1, paddingTop: 4 },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '600', letterSpacing: 0 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Erzählen', tabBarIcon: ({ color, size }) => <Ionicons name="mic-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="buecher" options={{ title: 'Meine Bücher', tabBarIcon: ({ color, size }) => <Ionicons name="book-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="werkstatt" options={{ title: 'Werkstatt', tabBarIcon: ({ color, size }) => <Ionicons name="create-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="regal" options={{ title: 'Regal', tabBarIcon: ({ color, size }) => <Ionicons name="library-outline" color={color as string} size={size} /> }} />
      <Tabs.Screen name="konto" options={{ title: 'Konto', tabBarIcon: ({ color, size }) => <Ionicons name="person-outline" color={color as string} size={size} /> }} />
    </Tabs>
  );
}
