// KERN – Server-Teil zu verbinden.ts: Connector schon verbunden? Schritt nach der Anmeldung zeigen?
import { cookies } from 'next/headers';
import { createClient, createServiceClient } from './supabase';
import { VERBINDEN_COOKIE, zielNachLogin } from './verbinden';

export async function verbundeneKi(userId: string): Promise<string[]> {
  const { data, error } = await createServiceClient().from('api_tokens').select('client_kind')
    .eq('user_id', userId).is('revoked_at', null).in('client_kind', ['claude', 'chatgpt']);
  if (error) throw new Error(error.message);
  return [...new Set(((data ?? []) as { client_kind: string }[]).map((t) => t.client_kind))];
}

/** Nach erfolgreicher Anmeldung aufrufen. Ein Fehler hier darf die Anmeldung nie aufhalten. */
export async function nachLogin(next: string): Promise<string> {
  try {
    const store = await cookies();
    if (zielNachLogin(next, { gesehen: store.get(VERBINDEN_COOKIE)?.value === '1', verbunden: false }) === next) return next;
    const { data: { user } } = await (await createClient()).auth.getUser();
    if (!user) return next;
    const ziel = zielNachLogin(next, { gesehen: false, verbunden: (await verbundeneKi(user.id)).length > 0 });
    if (ziel !== next) store.set(VERBINDEN_COOKIE, '1', { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 60 * 60 * 24 * 365, path: '/' });
    return ziel;
  } catch (e) {
    console.warn('[verbinden] Schritt übersprungen', e instanceof Error ? e.message : e);
    return next;
  }
}
