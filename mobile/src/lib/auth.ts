// Anmeldung wie beim Connector: OAuth 2.1 mit PKCE im System-Browser (ASWebAuthenticationSession /
// Custom Tabs). Tokens liegen verschlüsselt im Schlüsselbund bzw. Keystore (expo-secure-store).
import * as AuthSession from 'expo-auth-session';
import * as SecureStore from 'expo-secure-store';
import * as WebBrowser from 'expo-web-browser';
import { DISCOVERY, ORIGIN, REDIRECT_URI, RESOURCE } from './config';

WebBrowser.maybeCompleteAuthSession();

const K_CLIENT = 'spb_client_id';
const K_TOKENS = 'spb_tokens';
const SCOPES = ['mcp', 'offline_access'];

interface Tokens { access: string; refresh: string | null; expiresAt: number }

let cache: Tokens | null = null;
let refreshing: Promise<string | null> | null = null;
const listeners = new Set<(signedIn: boolean) => void>();

export function onAuthChange(fn: (signedIn: boolean) => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
const emit = (v: boolean) => listeners.forEach((l) => l(v));

async function clientId(): Promise<string> {
  const known = await SecureStore.getItemAsync(K_CLIENT);
  if (known) return known;
  const res = await fetch(`${ORIGIN}/api/oauth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      client_name: 'Selfpublishbot App', redirect_uris: [REDIRECT_URI],
      grant_types: ['authorization_code', 'refresh_token'], token_endpoint_auth_method: 'none',
    }),
  });
  if (!res.ok) throw new Error('Registrierung fehlgeschlagen');
  const j = (await res.json()) as { client_id: string };
  await SecureStore.setItemAsync(K_CLIENT, j.client_id);
  return j.client_id;
}

async function save(t: AuthSession.TokenResponse) {
  cache = {
    access: t.accessToken,
    refresh: t.refreshToken ?? cache?.refresh ?? null,
    expiresAt: Date.now() + (t.expiresIn ?? 3600) * 1000,
  };
  await SecureStore.setItemAsync(K_TOKENS, JSON.stringify(cache));
}

async function load(): Promise<Tokens | null> {
  if (cache) return cache;
  const raw = await SecureStore.getItemAsync(K_TOKENS);
  cache = raw ? (JSON.parse(raw) as Tokens) : null;
  return cache;
}

export async function isSignedIn(): Promise<boolean> {
  return Boolean(await load());
}

/** Öffnet die Selfpublishbot-Anmeldung (E-Mail + Code) im System-Browser. */
export async function signIn(): Promise<boolean> {
  const id = await clientId();
  const request = new AuthSession.AuthRequest({
    clientId: id, redirectUri: REDIRECT_URI, scopes: SCOPES, usePKCE: true,
    responseType: AuthSession.ResponseType.Code, extraParams: { resource: RESOURCE },
  });
  const result = await request.promptAsync(DISCOVERY, { preferEphemeralSession: false });
  if (result.type !== 'success' || !result.params.code) return false;
  const tokens = await AuthSession.exchangeCodeAsync({
    clientId: id, code: result.params.code, redirectUri: REDIRECT_URI,
    extraParams: { code_verifier: request.codeVerifier ?? '', resource: RESOURCE },
  }, DISCOVERY);
  await save(tokens);
  emit(true);
  return true;
}

async function refresh(t: Tokens): Promise<string | null> {
  if (!t.refresh) return null;
  try {
    const next = await AuthSession.refreshAsync({ clientId: await clientId(), refreshToken: t.refresh, extraParams: { resource: RESOURCE } }, DISCOVERY);
    await save(next);
    return next.accessToken;
  } catch {
    return null;
  }
}

/** Gültiges Zugriffstoken (erneuert rotierend kurz vor Ablauf); null = neu anmelden. */
export async function accessToken(): Promise<string | null> {
  const t = await load();
  if (!t) return null;
  if (t.expiresAt - Date.now() > 120_000) return t.access;
  refreshing ??= refresh(t).finally(() => { refreshing = null; });
  const a = await refreshing;
  if (!a) await signOut();
  return a;
}

export async function signOut() {
  cache = null;
  await SecureStore.deleteItemAsync(K_TOKENS);
  emit(false);
}
