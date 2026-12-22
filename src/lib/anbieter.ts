// Anmeldung über Google/Apple (Marcel 22.12.2026: „nur die E-Mail, kein Passwort“ – wie im Offmarketpool).
// Die Knöpfe erscheinen von selbst, sobald der Anbieter im Supabase-Projekt des Bots aktiv ist – kein Code, keine Env.
export const ANBIETER = ['google', 'apple'] as const;
export type Anbieter = (typeof ANBIETER)[number];

/** Zwischenspeicher für das Ziel nach Google/Apple (nie in der Rücksprungadresse, die muss exakt freigegeben sein) */
export const ANBIETER_NEXT_COOKIE = 'login_anbieter_next';

/** Aktive Anbieter aus der Antwort von /auth/v1/settings (rein, getestet) */
export function anbieterAus(settings: unknown): Anbieter[] {
  const e = (settings as { external?: Record<string, unknown> } | null)?.external;
  return ANBIETER.filter((a) => e?.[a] === true);
}

/** Google lehnt Anmeldungen in eingebetteten Browsern ab (Instagram, Facebook, LinkedIn, TikTok, Android-WebView) */
export function inAppBrowser(ua: string | null | undefined): boolean {
  return /Instagram|FBAN|FBAV|FB_IAB|LinkedInApp|BytedanceWebview|musical_ly|TikTok|Snapchat|Line\/|; wv\)/i.test(ua ?? '');
}

/** Welche Knöpfe bekommt dieser Browser? */
export function anbieterFuer(aktiv: Anbieter[], ua: string | null | undefined): Anbieter[] {
  return inAppBrowser(ua) ? aktiv.filter((a) => a !== 'google') : aktiv;
}

export function istAnbieter(v: string): v is Anbieter {
  return (ANBIETER as readonly string[]).includes(v);
}

let stand: { bis: number; aktiv: Anbieter[] } | null = null;

/** Nur serverseitig: aktive Anbieter des eigenen Projekts, 5 Minuten gemerkt. Fehler ⇒ keine Knöpfe, der Code geht immer. */
export async function aktiveAnbieter(): Promise<Anbieter[]> {
  if (stand && stand.bis > Date.now()) return stand.aktiv;
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return [];
  let aktiv: Anbieter[] = stand?.aktiv ?? [];
  let dauer = 30_000;
  try {
    const r = await fetch(`${url}/auth/v1/settings`, { headers: { apikey: key }, cache: 'no-store', signal: AbortSignal.timeout(2000) });
    if (r.ok) { aktiv = anbieterAus(await r.json()); dauer = 300_000; }
  } catch { /* Anmeldung per Code bleibt */ }
  stand = { bis: Date.now() + dauer, aktiv };
  return aktiv;
}
