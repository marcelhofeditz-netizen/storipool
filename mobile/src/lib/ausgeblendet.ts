import * as SecureStore from 'expo-secure-store';

const K = 'spb_ausgeblendet';
export async function ausgeblendet(): Promise<string[]> {
  try { return JSON.parse((await SecureStore.getItemAsync(K)) ?? '[]') as string[]; } catch { return []; }
}
export async function ausblenden(bookId: string): Promise<string[]> {
  const liste = [...new Set([...(await ausgeblendet()), bookId])].slice(-500);
  await SecureStore.setItemAsync(K, JSON.stringify(liste));
  return liste;
}
