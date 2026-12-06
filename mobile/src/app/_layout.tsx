import { useEffect, useState } from 'react';
import { Stack, SplashScreen } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { isSignedIn, onAuthChange } from '../lib/auth';
import { C } from '../lib/theme';

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [bereit, setBereit] = useState(false);
  const [angemeldet, setAngemeldet] = useState(false);

  useEffect(() => {
    void (async () => {
      setAngemeldet(await isSignedIn());
      setBereit(true);
      void SplashScreen.hideAsync();
    })();
    return onAuthChange(setAngemeldet);
  }, []);

  if (!bereit) return null;
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.schwarz } }}>
        <Stack.Protected guard={angemeldet}><Stack.Screen name="(tabs)" /><Stack.Screen name="buch/[id]" /><Stack.Screen name="werkstatt/[id]" /></Stack.Protected>
        <Stack.Protected guard={!angemeldet}><Stack.Screen name="login" /></Stack.Protected>
      </Stack>
    </SafeAreaProvider>
  );
}
