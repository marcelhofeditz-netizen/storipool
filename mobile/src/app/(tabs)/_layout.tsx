import { Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { C } from '../../lib/theme';

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: C.gold,
        tabBarInactiveTintColor: '#B0B0B0',
        tabBarStyle: { borderTopColor: C.linie, backgroundColor: C.schwarz },
        tabBarLabelStyle: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, textTransform: 'uppercase' },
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
