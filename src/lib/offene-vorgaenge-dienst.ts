// Nur serverseitig: offene Vorgänge melden und erinnern (Service-Client). Regeln in offene-vorgaenge.ts.
// vorgangGestartet(userId, art, ref, titel, link) beim Start, vorgangErledigt(userId, art, ref) beim Abschluss.
import { createServiceClient } from './supabase';
import { abstandOk, erinnerungsMail, faelligeErinnerung, sichererTitel, type OffenerVorgang } from './offene-vorgaenge';
import { mailSenden } from './mail';
import { BOT } from './partner-config';
import { SELFPUBLISHBOT_ORIGIN } from './info';

const TAB = 'spb_vorgaenge';
const MAX_JE_LAUF = 200;
const schluessel = (s: string) => String(s ?? '').trim().slice(0, 80);

/** Vorgang angefangen (wiederholter Aufruf frischt nur Titel/Link auf, die Uhr läuft weiter). */
export async function vorgangGestartet(userId: string, art: string, ref: string, titel: string, link?: string | null): Promise<void> {
  await createServiceClient().from(TAB).upsert({
    user_id: userId, art: schluessel(art), ref: schluessel(ref), titel: sichererTitel(titel), link: link ?? null,
  }, { onConflict: 'user_id,art,ref', ignoreDuplicates: false });
}

/** Vorgang abgeschlossen – ohne ref alle Vorgänge dieser Art. */
export async function vorgangErledigt(userId: string, art: string, ref?: string): Promise<void> {
  let q = createServiceClient().from(TAB).update({ erledigt_at: new Date().toISOString() })
    .eq('user_id', userId).eq('art', schluessel(art)).is('erledigt_at', null);
  if (ref !== undefined) q = q.eq('ref', schluessel(ref));
  await q;
}

export async function offeneVorgaengeBearbeiten(jetzt = new Date()): Promise<number> {
  const db = createServiceClient();
  const { data } = await db.from(TAB)
    .select('user_id, art, ref, titel, link, gestartet_at, erinnert')
    .is('erledigt_at', null).lt('erinnert', 2)
    .lte('gestartet_at', new Date(jetzt.getTime() - 2 * 24 * 3600 * 1000).toISOString())
    .order('gestartet_at').limit(MAX_JE_LAUF);
  const jeNutzer = new Map<string, (OffenerVorgang & { stufe: number })[]>();
  for (const r of (data ?? []) as (OffenerVorgang & { user_id: string })[]) {
    const stufe = faelligeErinnerung(r, jetzt);
    if (!stufe) continue;
    jeNutzer.set(r.user_id, [...(jeNutzer.get(r.user_id) ?? []), { ...r, stufe }]);
  }
  let n = 0;
  for (const [userId, vs] of jeNutzer) {
    const { data: letzte } = await db.from(TAB).select('erinnert_at').eq('user_id', userId)
      .not('erinnert_at', 'is', null).order('erinnert_at', { ascending: false }).limit(1).maybeSingle();
    if (!abstandOk(letzte?.erinnert_at as string | null, jetzt)) continue;
    if (await abgemeldet(userId)) continue;
    const { data: u } = await db.auth.admin.getUserById(userId);
    const email = u?.user?.email;
    if (!email || !u.user?.email_confirmed_at) continue;
    const url = await abmeldeUrl(userId);
    if (!url) continue;
    // Erst vormerken (lieber eine Mail zu wenig als doppelt), dann senden.
    for (const v of vs) {
      await db.from(TAB).update({ erinnert: v.stufe, erinnert_at: jetzt.toISOString() })
        .eq('user_id', userId).eq('art', v.art).eq('ref', v.ref).eq('erinnert', v.erinnert);
    }
    const m = erinnerungsMail(vs, url, vs.every((v) => v.stufe >= 2));
    if (await senden(email, m.betreff, m.text, url)) n++;
  }
  return n;
}

export async function abgemeldet(userId: string): Promise<boolean> {
  const { data } = await createServiceClient().from('spb_mail_abmeldung').select('abgemeldet_at').eq('user_id', userId).maybeSingle();
  return Boolean(data?.abgemeldet_at);
}
export async function abmeldeUrl(userId: string): Promise<string | null> {
  const db = createServiceClient();
  await db.from('spb_mail_abmeldung').upsert({ user_id: userId }, { onConflict: 'user_id', ignoreDuplicates: true });
  const { data } = await db.from('spb_mail_abmeldung').select('token').eq('user_id', userId).maybeSingle();
  return data?.token ? `${SELFPUBLISHBOT_ORIGIN}/api/cron/vorgaenge?aus=${data.token}` : null;
}
async function senden(an: string, betreff: string, text: string, _abmelden: string): Promise<boolean> {
  try { await mailSenden({ an: [an], von: BOT.mailVon, betreff, text }); return true; } catch { return false; }
}

/** Abmelden mit einem Klick (Token aus der Mail) */
export async function vorgaengeAbmelden(token: string): Promise<boolean> {
  if (!/^[0-9a-f-]{36}$/i.test(token)) return false;
  const { data } = await createServiceClient().from('spb_mail_abmeldung').update({ abgemeldet_at: new Date().toISOString() }).eq('token', token).select('user_id');
  return Boolean(data?.length);
}

