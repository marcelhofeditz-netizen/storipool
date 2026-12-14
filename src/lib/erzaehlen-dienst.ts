// Nur serverseitig: Oma-Modus – Erzähl-Links, Antworten (Sprache → Text), Bernds nächste Frage, Vorlesen, Kapitel bauen.
import { randomInt } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { getVercelOidcToken } from '@vercel/oidc';
import { SELFPUBLISHBOT_ORIGIN } from './info';
import { eigenesBuch, kapitelLaden, kapitelSpeichern, rohtextSichern } from './buecher';
import { beschreiben } from './bildbeschreibung';
import { jsonAusText, kiJson } from './werkstatt/ki';
import { sprich } from './leserunde/tts';
import { mailSenden } from './mail';
import { BOT } from './partner-config';
import { abgemeldet, abmeldeUrl } from './offene-vorgaenge-dienst';
import { TRANSKRIPT_MODELL } from './leserunde/transkript';
import {
  KAPITEL_SYSTEM, begruessung, erzaehlErinnerungFaellig, erzaehlErinnerungMail, fotoFrage, interviewSystem, interviewUser, naechsteLeitfadenFrage, neuerToken, startFrage,
  type Anrede, type Rolle,
} from './erzaehlen';

export interface Link { id: string; buch_id: string; user_id: string; token: string; rolle: Rolle; name: string; anrede: Anrede; aktiv: boolean; letzte_frage: string | null; letzte_phase: string | null; foto_beschreibung: string | null; zuletzt_at: string | null; created_at: string }
const MAX_LINKS_JE_BUCH = 20;
const MAX_ANTWORTEN_TAG = 150;
const BERND_STIMME = process.env.SPB_ERZAEHLEN_STIMME || 'Charon';
const BERND_ANWEISUNG = 'Sprich als warmherziger, ruhiger älterer Herr, der einem älteren Menschen eine Frage stellt: langsam, deutlich, freundlich, mit kleinen Pausen. Nicht theatralisch.';
const MODELL = process.env.SPB_ERZAEHLEN_MODELL || process.env.SELFPUBLISHBOT_APP_MODEL || 'claude-sonnet-5-5';

export const erzaehlUrl = (token: string) => `${SELFPUBLISHBOT_ORIGIN}/erzaehlen/${token}`;

async function buchTitel(db: SupabaseClient, buchId: string) {
  const { data } = await db.from('spb_buecher').select('titel, autor').eq('id', buchId).maybeSingle();
  return (data as { titel: string; autor: string } | null) ?? { titel: 'Dein Buch', autor: '' };
}

// ---------- Für die Buch-Besitzerin (angemeldet) ----------

export async function einladen(db: SupabaseClient, userId: string, buchId: string, e: { name: string; rolle?: Rolle; anrede?: Anrede }) {
  await eigenesBuch(db, userId, buchId);
  const name = (e.name ?? '').replace(/[<>]/g, '').trim().slice(0, 60);
  if (!name) throw new Error('Bitte einen Namen angeben, z. B. „Oma Hilde“.');
  const { count } = await db.from('spb_erzaehl_links').select('id', { count: 'exact', head: true }).eq('buch_id', buchId);
  if ((count ?? 0) >= MAX_LINKS_JE_BUCH) throw new Error(`Höchstens ${MAX_LINKS_JE_BUCH} Einladungen je Buch.`);
  const rolle: Rolle = e.rolle === 'familie' ? 'familie' : 'erzaehler';
  const anrede: Anrede = e.anrede === 'sie' ? 'sie' : 'du';
  const token = neuerToken(randomInt);
  const { data, error } = await db.from('spb_erzaehl_links').insert({ buch_id: buchId, user_id: userId, token, rolle, name, anrede }).select('*').single();
  if (error || !data) throw new Error('Einladung konnte nicht angelegt werden.');
  return { ...linkAusgabe(data as Link), hinweis: 'Den Link per WhatsApp oder Mail schicken – ohne Anmeldung, einfach öffnen und erzählen.' };
}

function linkAusgabe(l: Link) {
  return { id: l.id, name: l.name, rolle: l.rolle, anrede: l.anrede, aktiv: l.aktiv, url: erzaehlUrl(l.token), zuletzt: l.zuletzt_at };
}

export async function uebersicht(db: SupabaseClient, userId: string, buchId: string, mitTexten = false) {
  await eigenesBuch(db, userId, buchId);
  const { data: links } = await db.from('spb_erzaehl_links').select('*').eq('buch_id', buchId).order('created_at');
  const { data: erz } = await db.from('spb_erzaehlungen').select('id, von, rolle, frage, antwort, phase, foto_beschreibung, kapitel_nr, created_at').eq('buch_id', buchId).order('created_at');
  const liste = (erz ?? []) as { id: string; von: string; rolle: string; frage: string | null; antwort: string; phase: string | null; foto_beschreibung: string | null; kapitel_nr: number | null; created_at: string }[];
  return {
    einladungen: ((links ?? []) as Link[]).map(linkAusgabe),
    antworten: liste.length,
    offen_fuer_kapitel: liste.filter((x) => x.kapitel_nr == null).length,
    woerter: liste.reduce((s, x) => s + x.antwort.split(/\s+/).filter(Boolean).length, 0),
    erzaehlungen: mitTexten ? liste : liste.slice(-5).map((x) => ({ ...x, antwort: x.antwort.slice(0, 200) + (x.antwort.length > 200 ? ' …' : '') })),
  };
}

export async function linkAendern(db: SupabaseClient, userId: string, linkId: string, aktiv: boolean) {
  const { data } = await db.from('spb_erzaehl_links').update({ aktiv }).eq('id', linkId).eq('user_id', userId).select('id').maybeSingle();
  if (!data) throw new Error('Einladung nicht gefunden.');
  return { ok: true, aktiv };
}

/** Noch nicht verarbeitete Erzählungen behutsam zu einem neuen Kapitel formen (in den Worten der Erzählenden). */
export async function kapitelBauen(db: SupabaseClient, userId: string, buchId: string) {
  const buch = await eigenesBuch(db, userId, buchId);
  const { data } = await db.from('spb_erzaehlungen').select('id, von, rolle, frage, antwort, foto_beschreibung').eq('buch_id', buchId).is('kapitel_nr', null).order('created_at').limit(60);
  const rows = (data ?? []) as { id: string; von: string; rolle: string; frage: string | null; antwort: string; foto_beschreibung: string | null }[];
  if (!rows.length) throw new Error('Es gibt noch keine neuen Erzählungen für ein Kapitel.');
  let summe = 0; const nehmen: typeof rows = [];
  for (const r of rows) { if (summe + r.antwort.length > 40000 && nehmen.length) break; nehmen.push(r); summe += r.antwort.length; }
  const user = nehmen.map((r) => `${r.rolle === 'familie' ? `[Familie: ${r.von}]` : `[${r.von}]`}${r.foto_beschreibung ? ` (zu einem Foto: ${r.foto_beschreibung})` : ''}\nFrage: ${r.frage ?? '–'}\nAntwort: ${r.antwort}`).join('\n\n');
  const { daten } = await kiJson(db, { userId, buchId, funktion: 'erzaehlen-kapitel', system: KAPITEL_SYSTEM, user: `Buch: ${buch.titel}\n\n${user}`, maxTokens: 12000 });
  const d = daten as { titel?: string; text?: string };
  if (!d.text?.trim()) throw new Error('Das Kapitel konnte nicht erstellt werden – bitte gleich noch einmal.');
  const nr = (await kapitelLaden(db, buchId)).reduce((m, k) => Math.max(m, k.nr), 0) + 1;
  const r = await kapitelSpeichern(db, userId, buchId, { nr, titel: (d.titel ?? `Kapitel ${nr}`).slice(0, 120), text: d.text });
  await db.from('spb_erzaehlungen').update({ kapitel_nr: nr }).in('id', nehmen.map((x) => x.id));
  return { ...r, titel: d.titel, aus_erzaehlungen: nehmen.length, noch_offen: rows.length - nehmen.length };
}

// ---------- Für die erzählende Person (ohne Login, nur Token) ----------

export async function linkLaden(db: SupabaseClient, token: string): Promise<Link | null> {
  const { data } = await db.from('spb_erzaehl_links').select('*').eq('token', token).eq('aktiv', true).maybeSingle();
  if (!data) return null;
  const { data: b } = await db.from('spb_buecher').select('status').eq('id', (data as Link).buch_id).maybeSingle();
  if (!b || (b as { status: string }).status === 'gesperrt') return null;
  return data as Link;
}

async function verlauf(db: SupabaseClient, linkId: string) {
  const { data } = await db.from('spb_erzaehlungen').select('frage, antwort, phase').eq('link_id', linkId).order('created_at', { ascending: false }).limit(40);
  return ((data ?? []) as { frage: string | null; antwort: string; phase: string | null }[]).reverse();
}

/** Zustand für die Erzählseite: Begrüßung, aktuelle Frage, wie viel schon erzählt wurde. */
export async function zustand(db: SupabaseClient, l: Link) {
  const v = await verlauf(db, l.id);
  const fuer = l.rolle === 'familie' ? await erzaehlerName(db, l.buch_id) : l.name;
  let frage = l.letzte_frage; let phase = l.letzte_phase;
  if (!frage) {
    ({ frage, phase } = startFrage(l.rolle, l.anrede, l.rolle === 'familie' ? fuer : l.name, 0));
    await db.from('spb_erzaehl_links').update({ letzte_frage: frage, letzte_phase: phase }).eq('id', l.id);
  }
  return {
    name: l.name, rolle: l.rolle, anrede: l.anrede, fuer, buch: (await buchTitel(db, l.buch_id)).titel,
    begruessung: begruessung(l.rolle, l.anrede, l.name, fuer), frage, antworten: v.length,
    minuten: Math.round(v.reduce((s, x) => s + x.antwort.split(/\s+/).length, 0) / 130),
  };
}

async function erzaehlerName(db: SupabaseClient, buchId: string) {
  const { data } = await db.from('spb_erzaehl_links').select('name').eq('buch_id', buchId).eq('rolle', 'erzaehler').order('created_at').limit(1).maybeSingle();
  if (data) return (data as { name: string }).name;
  return (await buchTitel(db, buchId)).autor || 'die Hauptperson';
}

async function transkribiere(audio: Uint8Array, mediaType: string): Promise<string> {
  const key = process.env.AI_GATEWAY_API_KEY || (await getVercelOidcToken().catch(() => ''));
  const headers: Record<string, string> = {
    'ai-gateway-protocol-version': '0.0.1', 'ai-transcription-model-specification-version': '4', 'ai-model-id': TRANSKRIPT_MODELL, 'Content-Type': 'application/json',
  };
  if (key) headers.Authorization = `Bearer ${key}`;
  const res = await fetch('https://ai-gateway.vercel.sh/v4/ai/transcription-model', {
    method: 'POST', headers,
    body: JSON.stringify({ audio: Buffer.from(audio).toString('base64'), mediaType, providerOptions: { openai: { language: 'de' } } }),
    signal: AbortSignal.timeout(55000),
  });
  if (!res.ok) throw new Error(`STT ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return (((await res.json()) as { text?: string }).text ?? '').trim();
}

async function naechsteFrage(l: Link, fuer: string, v: { frage: string | null; antwort: string; phase: string | null }[], antwort: string) {
  const fallback = () => ({ reaktion: l.anrede === 'sie' ? 'Danke, dass Sie das erzählt haben.' : 'Danke, dass du das erzählt hast.', ...naechsteLeitfadenFrage(l.rolle, l.anrede, l.rolle === 'familie' ? fuer : l.name, [...v.map((x) => x.phase ?? ''), l.letzte_phase ?? ''].filter(Boolean)) });
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return fallback();
  for (const model of Array.from(new Set([MODELL, 'claude-sonnet-4-5']))) {
    try {
      const res = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST',
        headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
        body: JSON.stringify({ model, max_tokens: 400, system: interviewSystem(l.rolle, l.anrede, l.name, fuer), messages: [{ role: 'user', content: interviewUser(v, l.letzte_frage ?? '', antwort, l.foto_beschreibung) }] }),
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) { console.error('[erzaehlen] frage', model, res.status, (await res.text()).slice(0, 300)); continue; }
      const j = (await res.json()) as { content: { type: string; text?: string }[] };
      const d = jsonAusText(j.content.filter((b) => b.type === 'text').map((b) => b.text).join('')) as { reaktion?: string; frage?: string; phase?: string };
      if (!d.frage?.trim()) continue;
      return { reaktion: (d.reaktion ?? '').slice(0, 300), frage: d.frage.slice(0, 400), phase: (d.phase ?? 'frei').slice(0, 30) };
    } catch (e) { console.error('[erzaehlen] frage', model, e instanceof Error ? e.message : e); }
  }
  return fallback();
}

/** Antwort entgegennehmen (Sprache oder Text) → Transkript sichern → Bernds Reaktion und nächste Frage. */
export async function antworten(db: SupabaseClient, l: Link, e: { audio?: Uint8Array; mediaType?: string; text?: string; live?: string; sekunden?: number; von?: string }) {
  const seit = new Date(Date.now() - 86400_000).toISOString();
  const { count } = await db.from('spb_erzaehlungen').select('id', { count: 'exact', head: true }).eq('link_id', l.id).gte('created_at', seit);
  if ((count ?? 0) >= MAX_ANTWORTEN_TAG) throw new Error('Für heute ist genug erzählt – morgen geht es weiter.');
  let text = (e.text ?? '').trim().slice(0, 20000);
  const quelle = e.audio ? 'sprache' : 'text';
  if (e.audio) {
    try { text = await transkribiere(e.audio, e.mediaType ?? 'audio/webm'); }
    catch (err) {
      console.error('[erzaehlen] stt', err instanceof Error ? err.message : err);
      // Ersatz: Spracherkennung des Browsers, die während der Aufnahme mitlief
      text = (e.live ?? '').trim().slice(0, 20000);
      if (!text) throw new Error(l.anrede === 'sie' ? 'Ich konnte die Aufnahme gerade nicht anhören. Bitte gleich noch einmal versuchen – oder die Antwort schreiben.' : 'Ich konnte die Aufnahme gerade nicht anhören. Bitte gleich noch einmal versuchen – oder die Antwort schreiben.');
    }
  }
  const v = await verlauf(db, l.id);
  const fuer = l.rolle === 'familie' ? await erzaehlerName(db, l.buch_id) : l.name;
  if (text.replace(/[^\p{L}]/gu, '').length < 3) {
    return { transkript: text, gespeichert: false, reaktion: l.anrede === 'sie' ? 'Ich habe Sie leider nicht verstanden.' : 'Ich habe dich leider nicht verstanden.', frage: l.letzte_frage ?? startFrage(l.rolle, l.anrede, l.name).frage };
  }
  const von = l.rolle === 'familie' ? (e.von?.replace(/[<>]/g, '').trim().slice(0, 60) || l.name) : l.name;
  await db.from('spb_erzaehlungen').insert({ buch_id: l.buch_id, link_id: l.id, von, rolle: l.rolle, frage: l.letzte_frage, phase: l.letzte_phase, antwort: text, quelle, foto_beschreibung: l.foto_beschreibung, sekunden: e.sekunden ? Math.min(3600, Math.round(e.sekunden)) : null });
  // Herkunftsnachweis: die Worte der Erzählenden als Rohtext (gesprochen = Diktat)
  await rohtextSichern(db, l.user_id, l.buch_id, text, quelle === 'sprache' ? 'diktat' : 'getippt').catch(() => undefined);
  const n = await naechsteFrage(l, fuer, v, text);
  await db.from('spb_erzaehl_links').update({ letzte_frage: n.frage, letzte_phase: n.phase, foto_beschreibung: null, zuletzt_at: new Date().toISOString() }).eq('id', l.id);
  return { transkript: text, gespeichert: true, reaktion: n.reaktion, frage: n.frage, antworten: v.length + 1 };
}

/** Foto zeigen: Bernd beschreibt es (ohne Personen zu erkennen) und fragt danach. Das Foto wird nicht gespeichert. */
export async function fotoZeigen(db: SupabaseClient, l: Link, jpegBase64: string) {
  const b = await beschreiben([{ i: 1, jpegBase64 }]);
  const beschreibung = (b[1] ?? '').trim();
  const frage = beschreibung ? fotoFrage(l.anrede, beschreibung.endsWith('.') ? beschreibung : `${beschreibung}.`) : (l.anrede === 'sie' ? 'Erzählen Sie mir von diesem Foto – wann war das, und wer ist darauf?' : 'Erzähl mir von diesem Foto – wann war das, und wer ist darauf?');
  await db.from('spb_erzaehl_links').update({ letzte_frage: frage, letzte_phase: 'foto', foto_beschreibung: beschreibung || 'ein Foto', zuletzt_at: new Date().toISOString() }).eq('id', l.id);
  return { frage };
}

/** Frage überspringen: nächste Lebensphase aus dem Leitfaden. */
export async function ueberspringen(db: SupabaseClient, l: Link) {
  const v = await verlauf(db, l.id);
  const fuer = l.rolle === 'familie' ? await erzaehlerName(db, l.buch_id) : l.name;
  const bisher = [...v.map((x) => x.phase ?? ''), l.letzte_phase ?? ''].filter(Boolean);
  const n = naechsteLeitfadenFrage(l.rolle, l.anrede, l.rolle === 'familie' ? fuer : l.name, bisher);
  await db.from('spb_erzaehl_links').update({ letzte_frage: n.frage, letzte_phase: n.phase, foto_beschreibung: null }).eq('id', l.id);
  return { frage: n.frage };
}

/** Bernd liest vor – nur die Begrüßung oder die aktuelle Frage des Links (kein freier Text). */
export async function vorlesen(db: SupabaseClient, l: Link, was: 'frage' | 'begruessung', reaktion?: string): Promise<Uint8Array> {
  const z = await zustand(db, l);
  const r = (reaktion ?? '').slice(0, 300).replace(/[<>]/g, '');
  const text = was === 'begruessung' ? `${z.begruessung} ${z.frage}` : `${r ? `${r} ` : ''}${z.frage}`;
  return sprich(text, BERND_ANWEISUNG, BERND_STIMME);
}

// ---------- Erinnerung an die Buch-Besitzerin (stündlicher Lauf mit den offenen Vorgängen) ----------

/** Ruhende Erzähler-Links: Buch-Besitzerin bekommt eine Mail mit WhatsApp-Link. Höchstens eine Mail je Nutzerin und Lauf. */
export async function erzaehlErinnerungen(db: SupabaseClient, jetzt = new Date()): Promise<number> {
  const grenze = new Date(jetzt.getTime() - 7 * 86_400_000).toISOString();
  const { data } = await db.from('spb_erzaehl_links')
    .select('id, buch_id, user_id, token, rolle, name, aktiv, zuletzt_at, created_at, erinnert, erinnert_at')
    .eq('aktiv', true).eq('rolle', 'erzaehler').lt('erinnert', 3).lte('created_at', grenze).limit(200);
  type Z = Link & { erinnert: number; erinnert_at: string | null };
  const faellig = ((data ?? []) as Z[]).filter((l) => erzaehlErinnerungFaellig(l, jetzt));
  const gesehen = new Set<string>();
  let n = 0;
  for (const l of faellig) {
    if (gesehen.has(l.user_id)) continue;
    gesehen.add(l.user_id);
    const { data: buch } = await db.from('spb_buecher').select('status').eq('id', l.buch_id).maybeSingle();
    if ((buch as { status?: string } | null)?.status === 'eingereicht') continue;
    if (await abgemeldet(l.user_id)) continue;
    const { data: u } = await db.auth.admin.getUserById(l.user_id);
    const email = u?.user?.email;
    if (!email || !u.user?.email_confirmed_at) continue;
    const aus = await abmeldeUrl(l.user_id);
    if (!aus) continue;
    const { count } = await db.from('spb_erzaehlungen').select('id', { count: 'exact', head: true }).eq('link_id', l.id);
    const tage = Math.floor((jetzt.getTime() - new Date(l.zuletzt_at ?? l.created_at).getTime()) / 86_400_000);
    // erst vormerken, dann senden (lieber eine Mail zu wenig als doppelt)
    const { data: ok } = await db.from('spb_erzaehl_links').update({ erinnert: l.erinnert + 1, erinnert_at: jetzt.toISOString() })
      .eq('id', l.id).eq('erinnert', l.erinnert).select('id').maybeSingle();
    if (!ok) continue;
    const m = erzaehlErinnerungMail({ name: l.name, tage, antworten: count ?? 0, url: erzaehlUrl(l.token), app: `${SELFPUBLISHBOT_ORIGIN}/app#buecher`, abmelden: aus });
    try { await mailSenden({ an: [email], von: BOT.mailVon, betreff: m.betreff, text: m.text }); n++; } catch { /* nächster Lauf nicht erneut – vorgemerkt */ }
  }
  return n;
}
