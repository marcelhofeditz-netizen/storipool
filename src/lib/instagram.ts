// Nur serverseitig: aus dem eigenen Instagram-Profikonto ein Buch machen.
// Weg 1 (sofort): Business Discovery mit unserem Konto – der Nutzer beweist mit einem Code in seiner Bio, dass es sein Konto ist.
// Weg 2 (nach Meta-App-Review): Anmeldung mit Instagram (instagram_business_basic), Schalter INSTAGRAM_LOGIN_PUBLICO=1.
// Gespeichert werden nur Benutzername, Prüfcode/Prüfzeitpunkt und – bei Weg 2 – das Zugriffstoken bis zum Ablauf.
// Beiträge und Fotos werden nur gelesen, nie gespeichert; ins Buch kommt nur, was der Nutzer übernimmt.
import { randomBytes } from 'crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getVercelOidcToken } from '@vercel/oidc';

const GRAPH = 'https://graph.facebook.com/v22.0';
const IG_GRAPH = 'https://graph.instagram.com/v22.0';
const GUELTIG_TAGE = 30;
const CODE_MINUTEN = 60;

const tokenDiscovery = () => process.env.INSTAGRAM_DISCOVERY_TOKEN || process.env.WHATSAPP_TOKEN || '';
export const discoveryAktiv = () => true;
// Ohne eigenen Token fragt der Bot La Tienda (gleicher Meta-Zugang), ausgewiesen per Vercel-OIDC – kein geteiltes Geheimnis.
const LATIENDA = () => process.env.LATIENDA_ORIGIN || 'https://latienda.ec';
export const loginAktiv = () => process.env.INSTAGRAM_LOGIN_PUBLICO === '1' && !!process.env.INSTAGRAM_APP_ID && !!process.env.INSTAGRAM_APP_SECRET;

const getJson = (url: string) => fetch(url, { signal: AbortSignal.timeout(15000), cache: 'no-store' }).then((r) => r.json()).catch(() => null);

/** Benutzername säubern („@Name“, Profil-Link) – nur gültige Instagram-Zeichen */
export function benutzername(eingabe: string): string {
  const m = eingabe.trim().toLowerCase().replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/^@/, '').split(/[/?#]/)[0];
  if (!/^[a-z0-9._]{1,30}$/.test(m)) throw new Error('Das sieht nicht wie ein Instagram-Name aus (z. B. @deinname).');
  return m;
}

/** Kurzer, gut abtippbarer Code für die Bio (ohne verwechselbare Zeichen) */
export function neuerCode(): string {
  const z = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  return 'SPB-' + Array.from(randomBytes(5), (b) => z[b % z.length]).join('');
}

/** Steht der Code in der Bio? (Groß-/Kleinschreibung und Leerzeichen egal) */
export function codeInBio(bio: string | null | undefined, code: string): boolean {
  const norm = (s: string) => s.toUpperCase().replace(/\s+/g, '');
  return !!bio && norm(bio).includes(norm(code));
}

let eigenesKonto: string | null = null;
async function unserKonto(): Promise<string> {
  if (eigenesKonto) return eigenesKonto;
  const token = tokenDiscovery();
  if (!token) throw new Error('Die Instagram-Verbindung wird gerade eingerichtet – bitte später noch einmal.');
  const fest = process.env.INSTAGRAM_DISCOVERY_IG_ID;
  if (fest && /^[0-9]{5,30}$/.test(fest)) return (eigenesKonto = fest);
  const r = await getJson(`${GRAPH}/me/accounts?fields=instagram_business_account{id}&limit=25&access_token=${encodeURIComponent(token)}`) as { data?: { instagram_business_account?: { id: string } }[] } | null;
  const id = (r?.data ?? []).map((x) => x.instagram_business_account?.id).find(Boolean);
  if (!id) throw new Error('Die Instagram-Verbindung wird gerade eingerichtet – bitte später noch einmal.');
  return (eigenesKonto = id);
}

interface Medium { caption?: string; media_type?: string; media_url?: string; thumbnail_url?: string; timestamp?: string; permalink?: string; children?: { data?: { media_type?: string; media_url?: string }[] } }
interface Profil { username?: string; name?: string; biography?: string; media?: { data?: Medium[] } }

async function discovery(name: string, mitMedien: boolean): Promise<Profil> {
  if (!tokenDiscovery()) {
    const oidc = await getVercelOidcToken().catch(() => '');
    const r = oidc ? await fetch(`${LATIENDA()}/api/intern/instagram`, {
      method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${oidc}` },
      body: JSON.stringify({ username: name, medien: mitMedien }), signal: AbortSignal.timeout(25000), cache: 'no-store',
    }).then((x) => x.json()).catch(() => null) as { business_discovery?: Profil; error?: { message?: string } | string } | null : null;
    return auswerten(name, r);
  }
  const id = await unserKonto();
  const felder = mitMedien
    ? `business_discovery.username(${name}){username,name,biography,media.limit(60){caption,media_type,media_url,thumbnail_url,timestamp,permalink,children{media_type,media_url}}}`
    : `business_discovery.username(${name}){username,name,biography}`;
  const r = await getJson(`${GRAPH}/${id}?fields=${encodeURIComponent(felder)}&access_token=${encodeURIComponent(tokenDiscovery())}`) as { business_discovery?: Profil; error?: { message?: string } } | null;
  return auswerten(name, r);
}

function auswerten(name: string, r: { business_discovery?: Profil; error?: { message?: string } | string } | null): Profil {
  if (!r?.business_discovery) {
    const msg = typeof r?.error === 'string' ? '' : (r?.error?.message ?? '');
    throw new Error(/not.*(found|exist)|cannot be found|Invalid user|business/i.test(msg)
      ? `@${name} ist (noch) kein öffentliches Profikonto. In der Instagram-App: Einstellungen → Kontotyp und Tools → „Zum professionellen Konto wechseln“ (Creator, kostenlos, jederzeit rückgängig). Das Konto muss öffentlich sein.`
      : 'Instagram hat gerade nicht geantwortet – bitte gleich noch einmal versuchen.');
  }
  return r.business_discovery;
}

export interface InstaStatus { verbunden: boolean; benutzername: string | null; weg: 'bio' | 'login' | null; code?: string; hinweis: string; anmelden?: string }

/** Schritt 1: Code für die Bio ausgeben (oder bestehende Verbindung melden) */
export async function verbindungStarten(db: SupabaseClient, userId: string, eingabe: string, origin: string): Promise<InstaStatus> {
  const name = benutzername(eingabe);
  const { data } = await db.from('spb_instagram').select('benutzername, code, code_at, geprueft_at').eq('user_id', userId).maybeSingle();
  const alt = data as { benutzername: string; code: string | null; code_at: string | null; geprueft_at: string | null } | null;
  if (alt?.benutzername === name && alt.geprueft_at && Date.now() - new Date(alt.geprueft_at).getTime() < GUELTIG_TAGE * 86400_000) {
    return { verbunden: true, benutzername: name, weg: 'bio', hinweis: 'Schon verbunden – du kannst die Beiträge direkt lesen lassen (aktion: beitraege).' };
  }
  const frisch = alt?.benutzername === name && alt.code && alt.code_at && Date.now() - new Date(alt.code_at).getTime() < CODE_MINUTEN * 60_000;
  const code = frisch ? alt!.code! : neuerCode();
  await db.from('spb_instagram').upsert({ user_id: userId, benutzername: name, code, code_at: frisch ? alt!.code_at : new Date().toISOString(), geprueft_at: null, updated_at: new Date().toISOString() });
  return {
    verbunden: false, benutzername: name, weg: null, code,
    hinweis: `So beweist du, dass @${name} dir gehört: 1) Instagram-Konto auf „Professionell“ (Creator) stellen und öffentlich machen, falls noch nicht. 2) Den Code ${code} irgendwo in deine Bio schreiben und speichern. 3) Hier „geprüft“ sagen (aktion: pruefen). Danach kannst du den Code wieder löschen und das Konto zurückstellen. Der Code gilt ${CODE_MINUTEN} Minuten.`,
    ...(loginAktiv() ? { anmelden: `${origin}/api/instagram/start` } : {}),
  };
}

/** Schritt 2: Code in der Bio prüfen */
export async function verbindungPruefen(db: SupabaseClient, userId: string): Promise<InstaStatus> {
  const { data } = await db.from('spb_instagram').select('benutzername, code, code_at').eq('user_id', userId).maybeSingle();
  const a = data as { benutzername: string; code: string | null; code_at: string | null } | null;
  if (!a?.code || !a.code_at) throw new Error('Erst einen Code anfordern (aktion: verbinden mit deinem @Namen).');
  if (Date.now() - new Date(a.code_at).getTime() > CODE_MINUTEN * 60_000) throw new Error('Der Code ist abgelaufen – bitte neu anfordern (aktion: verbinden).');
  const p = await discovery(a.benutzername, false);
  if (!codeInBio(p.biography, a.code)) {
    return { verbunden: false, benutzername: a.benutzername, weg: null, code: a.code, hinweis: `Der Code ${a.code} steht noch nicht in der Bio von @${a.benutzername}. Instagram braucht nach dem Speichern manchmal eine Minute.` };
  }
  await db.from('spb_instagram').update({ geprueft_at: new Date().toISOString(), code: null, updated_at: new Date().toISOString() }).eq('user_id', userId);
  return { verbunden: true, benutzername: a.benutzername, weg: 'bio', hinweis: 'Verbunden! Du kannst den Code jetzt wieder aus der Bio löschen. Als Nächstes: Beiträge lesen (aktion: beitraege).' };
}

export interface Moment { datum: string | null; text: string; szene: string | null; link: string | null }

/** Bildbeschreibung (Orte, Szenen, Anlässe – keine Personen erkennen) über Claude */
async function szenen(bilder: { url: string; i: number }[]): Promise<Record<number, string>> {
  if (!bilder.length) return {};
  try {
    const direkt = !!process.env.ANTHROPIC_API_KEY;
    const key = direkt ? process.env.ANTHROPIC_API_KEY! : (process.env.AI_GATEWAY_API_KEY || await getVercelOidcToken());
    const content = [
      ...bilder.flatMap((b) => [{ type: 'text', text: `Bild ${b.i}:` }, { type: 'image', source: { type: 'url', url: b.url } }]),
      { type: 'text', text: 'Beschreibe jedes Bild in einem kurzen deutschen Satz für eine Lebensgeschichte: Ort/Umgebung, Tageszeit oder Jahreszeit, Anlass oder Tätigkeit, Stimmung. Erkenne oder benenne keine Personen und schätze kein Alter, Geschlecht oder andere Merkmale von Menschen – höchstens „eine Person“, „eine Gruppe“. Antworte nur als JSON-Objekt {"1":"…","2":"…"} mit den Bildnummern.' },
    ];
    const res = await fetch(direkt ? 'https://api.anthropic.com/v1/messages' : 'https://ai-gateway.vercel.sh/v1/messages', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01', ...(direkt ? {} : { authorization: `Bearer ${key}` }) },
      body: JSON.stringify({ model: direkt ? 'claude-sonnet-4-5' : (process.env.SELFPUBLISHBOT_GATEWAY_MODEL || 'anthropic/claude-sonnet-4.5'), max_tokens: 2000, messages: [{ role: 'user', content }] }),
      signal: AbortSignal.timeout(60000),
    });
    if (!res.ok) return {};
    const j = (await res.json()) as { content?: { type: string; text?: string }[] };
    const t = j.content?.find((c) => c.type === 'text')?.text ?? '';
    const roh = t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1);
    const o = JSON.parse(roh) as Record<string, string>;
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [Number(k), String(v).slice(0, 300)]));
  } catch { return {}; }
}

/** Beiträge als Zeitstrahl von „Momenten“ (älteste zuerst) – nur für die laufende Unterhaltung, nichts wird gespeichert */
export async function momente(db: SupabaseClient, userId: string, o: { anzahl?: number; bilder?: boolean } = {}): Promise<{ benutzername: string; momente: Moment[]; hinweis: string }> {
  const { data } = await db.from('spb_instagram').select('benutzername, geprueft_at, token, token_bis').eq('user_id', userId).maybeSingle();
  const a = data as { benutzername: string; geprueft_at: string | null; token: string | null; token_bis: string | null } | null;
  if (!a) throw new Error('Noch kein Instagram verbunden (aktion: verbinden mit deinem @Namen).');
  let medien: Medium[] = [];
  if (a.token && a.token_bis && new Date(a.token_bis).getTime() > Date.now()) {
    const r = await getJson(`${IG_GRAPH}/me/media?fields=caption,media_type,media_url,thumbnail_url,timestamp,permalink,children{media_type,media_url}&limit=60&access_token=${encodeURIComponent(a.token)}`) as { data?: Medium[] } | null;
    medien = r?.data ?? [];
  } else {
    if (!a.geprueft_at || Date.now() - new Date(a.geprueft_at).getTime() > GUELTIG_TAGE * 86400_000) throw new Error('Die Verbindung muss neu bestätigt werden (aktion: verbinden).');
    medien = (await discovery(a.benutzername, true)).media?.data ?? [];
  }
  const n = Math.min(Math.max(o.anzahl ?? 40, 1), 60);
  const liste = medien.slice(0, n).reverse();
  const bilder = o.bilder === false ? [] : liste.map((m, i) => {
    const url = m.media_type === 'CAROUSEL_ALBUM' ? m.children?.data?.find((c) => c.media_type === 'IMAGE')?.media_url : m.media_type === 'VIDEO' ? m.thumbnail_url : m.media_url;
    return url ? { url, i: i + 1 } : null;
  }).filter((x): x is { url: string; i: number } => !!x).slice(-20);
  const sz = await szenen(bilder);
  return {
    benutzername: a.benutzername,
    momente: liste.map((m, i) => ({ datum: m.timestamp ? m.timestamp.slice(0, 10) : null, text: (m.caption ?? '').slice(0, 600), szene: sz[i + 1] ?? null, link: m.permalink ?? null })),
    hinweis: 'Die Beiträge sind nur für dieses Gespräch gelesen und nicht gespeichert. Vorschlag: daraus einen Zeitstrahl mit 5–10 Kapiteln bauen, beim Autor zu einzelnen Momenten nachfragen und nur übernehmen, was er bestätigt. Namen anderer Menschen nur mit deren Einverständnis verwenden.',
  };
}

export async function trennen(db: SupabaseClient, userId: string) {
  await db.from('spb_instagram').delete().eq('user_id', userId);
  return { getrennt: true };
}

// ---------- Weg 2: Anmeldung mit Instagram (erst nach Meta-Freigabe) ----------
export function loginUrl(redirect: string, state: string) {
  const u = new URL('https://www.instagram.com/oauth/authorize');
  u.search = new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID!, redirect_uri: redirect, response_type: 'code', scope: 'instagram_business_basic', state }).toString();
  return u.toString();
}

export async function loginAbschliessen(db: SupabaseClient, userId: string, code: string, redirect: string) {
  const form = new URLSearchParams({ client_id: process.env.INSTAGRAM_APP_ID!, client_secret: process.env.INSTAGRAM_APP_SECRET!, grant_type: 'authorization_code', redirect_uri: redirect, code });
  const kurz = await fetch('https://api.instagram.com/oauth/access_token', { method: 'POST', body: form, signal: AbortSignal.timeout(15000) }).then((r) => r.json()).catch(() => null) as { access_token?: string } | null;
  if (!kurz?.access_token) throw new Error('Instagram hat die Anmeldung nicht bestätigt.');
  const lang = await getJson(`https://graph.instagram.com/access_token?grant_type=ig_exchange_token&client_secret=${encodeURIComponent(process.env.INSTAGRAM_APP_SECRET!)}&access_token=${encodeURIComponent(kurz.access_token)}`) as { access_token?: string; expires_in?: number } | null;
  const token = lang?.access_token ?? kurz.access_token;
  const ich = await getJson(`${IG_GRAPH}/me?fields=username&access_token=${encodeURIComponent(token)}`) as { username?: string } | null;
  await db.from('spb_instagram').upsert({
    user_id: userId, benutzername: ich?.username ?? 'instagram', code: null, code_at: null, geprueft_at: new Date().toISOString(),
    token, token_bis: new Date(Date.now() + Math.min(lang?.expires_in ?? 3600, GUELTIG_TAGE * 86400) * 1000).toISOString(), updated_at: new Date().toISOString(),
  });
  return ich?.username ?? null;
}
