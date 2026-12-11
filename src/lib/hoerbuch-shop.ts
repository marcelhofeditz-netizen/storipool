// Nur serverseitig: Verkauf von Marcels Hörbüchern (Stripe Checkout ohne Login, Download per signierter URL).
// Dateien liegen im Selfpublishbot-Speicher: komplette Hörbücher in leserunde/eingang/<buch>/, Die Linie kapitelweise in hoerbuecher/die-linie/.
import type { SupabaseClient } from '@supabase/supabase-js';
import { SELFPUBLISHBOT_ORIGIN } from './info';
import { stripe } from './druck/zahlung';
import { mailSenden } from './mail';
import { BOT } from './partner-config';

interface Quelle { bucket: string; prefix: string; muster: RegExp; titel: (datei: string, i: number, n: number) => string }
interface Buch { slug: string; titel: string; untertitel: string; quelle: Quelle }

const teil = (t: string) => (_d: string, i: number, n: number) => n > 1 ? `${t} – Teil ${i + 1} von ${n}` : t;

export const HOERBUECHER: Record<string, Buch> = {
  'die-rueckkehr': { slug: 'die-rueckkehr', titel: 'Die Rückkehr', untertitel: 'Ein Jahr allein mit den Maschinen · Hörbuch · Vorab-Fassung',
    quelle: { bucket: 'leserunde', prefix: 'eingang/die-rueckkehr', muster: /\.mp3$/i, titel: teil('Die Rückkehr') } },
  'das-ganze': { slug: 'das-ganze', titel: 'Das Ganze', untertitel: 'Roman · Hörbuch · Vorab-Fassung',
    quelle: { bucket: 'leserunde', prefix: 'eingang/das-ganze', muster: /\.mp3$/i, titel: teil('Das Ganze') } },
  'die-linie': { slug: 'die-linie', titel: 'Die Linie', untertitel: 'Roman · Hörbuch · Vorab-Fassung',
    quelle: { bucket: 'hoerbuecher', prefix: 'die-linie', muster: /^Die_Linie_\d{2}_.*\.mp3$/,
      titel: (d) => d.replace(/^Die_Linie_(\d{2})_/, '$1 · ').replace(/\.mp3$/i, '').replace(/_/g, ' ').replace(/ue/g, 'ü').replace(/oe/g, 'ö') } },
};

export const SHOP: Record<string, { name: string; cent: number; buecher: string[] }> = {
  'hoerbuch-die-rueckkehr': { name: 'Hörbuch „Die Rückkehr“', cent: 1299, buecher: ['die-rueckkehr'] },
  'hoerbuch-das-ganze': { name: 'Hörbuch „Das Ganze“', cent: 1299, buecher: ['das-ganze'] },
  'hoerbuch-die-linie': { name: 'Hörbuch „Die Linie“', cent: 1299, buecher: ['die-linie'] },
  'hoerbuch-paket': { name: 'Hörbücher „Die Rückkehr“ + „Das Ganze“', cent: 1999, buecher: ['die-rueckkehr', 'das-ganze'] },
};

/** Ehrliche Kennzeichnung: Die Hörbücher sind Vorab-Fassungen (Arbeitsfassung, noch nicht final lektoriert und vertont). */
export const VORAB_HINWEIS = 'Vorab-Fassung: Arbeitsfassung des Hörbuchs, noch nicht final lektoriert und vertont. Die fertige Fassung kann abweichen.';
/** Bezahlt oder per 100-%-Gutschein kostenlos (Stripe meldet dann no_payment_required). */
export const bezahltOderGratis = (status: string) => status === 'paid' || status === 'no_payment_required';

export async function hoerbuchCheckout(produkt: string): Promise<string> {
  const p = SHOP[produkt];
  if (!p) throw new Error('Unbekanntes Produkt');
  const s = await stripe<{ url: string }>('checkout/sessions', {
    mode: 'payment', locale: 'de',
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: p.cent, tax_behavior: 'inclusive', product_data: { name: `${p.name} – Vorab-Fassung`, images: p.buecher.map((b) => `${SELFPUBLISHBOT_ORIGIN}/covers/${b}.jpg`), description: `MP3-Download. ${VORAB_HINWEIS}` } } }],
    allow_promotion_codes: true,
    invoice_creation: { enabled: true },
    custom_text: { submit: { message: 'Du hast ausdrücklich zugestimmt, dass der Download vor Ablauf der Widerrufsfrist beginnt; mit Beginn des Downloads erlischt dein Widerrufsrecht.' } },
    metadata: { app: 'selfpublishbot', produkt, zustimmung_widerruf: 'ja' },
    success_url: `${SELFPUBLISHBOT_ORIGIN}/kauf.html?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SELFPUBLISHBOT_ORIGIN}/#hoerbuecher`,
  });
  return s.url;
}

async function dateien(db: SupabaseClient, b: Buch) {
  const q = b.quelle;
  const { data } = await db.storage.from(q.bucket).list(q.prefix, { limit: 200, sortBy: { column: 'name', order: 'asc' } });
  const namen = (data ?? []).map((f) => f.name).filter((n) => q.muster.test(n)).sort();
  const out: { url: string; name: string; titel: string }[] = [];
  for (let i = 0; i < namen.length; i++) {
    const name = `${b.titel.replace(/[^A-Za-z0-9ÄÖÜäöüß]+/g, '_')}_${String(i + 1).padStart(2, '0')}.mp3`;
    const { data: s } = await db.storage.from(q.bucket).createSignedUrl(`${q.prefix}/${namen[i]}`, 3600, { download: name });
    if (s?.signedUrl) out.push({ url: s.signedUrl, name, titel: q.titel(namen[i], i, namen.length) });
  }
  return out;
}

/** Download-Links für eine bezahlte Stripe-Session */
export async function hoerbuchDownload(db: SupabaseClient, sessionId: string) {
  const s = await stripe<Sitzung>(`checkout/sessions/${encodeURIComponent(sessionId)}`, undefined, 'GET');
  const p = s.metadata?.app === 'selfpublishbot' ? SHOP[s.metadata?.produkt ?? ''] : undefined;
  if (!p) return { fehler: 'unbekannt' as const };
  if (!bezahltOderGratis(s.payment_status)) return { fehler: 'nicht_bezahlt' as const };
  await downloadMail(db, s).catch(() => undefined);
  const buecher = [];
  for (const slug of p.buecher) { const b = HOERBUECHER[slug]; buecher.push({ titel: b.titel, untertitel: b.untertitel, cover: `/covers/${b.slug}.jpg`, dateien: await dateien(db, b) }); }
  return { buecher };
}

interface Sitzung { id: string; payment_status: string; metadata?: Record<string, string> | null; customer_details?: { email?: string | null } | null }

/** Einmal je Kauf: Mail mit dem dauerhaften Link zur Download-Seite (keine Buchinhalte, nur der Link). */
export async function downloadMail(db: SupabaseClient, s: Sitzung): Promise<boolean> {
  const p = s.metadata?.app === 'selfpublishbot' ? SHOP[s.metadata?.produkt ?? ''] : undefined;
  const an = s.customer_details?.email;
  if (!p || !bezahltOderGratis(s.payment_status) || !an) return false;
  const { data } = await db.from('spb_hoerbuch_kaeufe').insert({ session_id: s.id, produkt: s.metadata!.produkt, email: an }).select('session_id').maybeSingle();
  if (!data) return false; // schon erfasst → Mail ging schon raus
  const link = `${SELFPUBLISHBOT_ORIGIN}/kauf.html?session_id=${encodeURIComponent(s.id)}`;
  await mailSenden({ an: [an], von: BOT.mailVon, betreff: `Dein Hörbuch: ${p.name.replace(/^Hörbücher? /, '')}`,
    text: `Hallo,\n\ndanke für deinen Kauf! Hier kannst du ${p.buecher.length > 1 ? 'deine Hörbücher' : 'dein Hörbuch'} herunterladen – jederzeit wieder, die Download-Links werden bei jedem Öffnen neu erzeugt:\n\n${link}\n\nHinweis: ${VORAB_HINWEIS}\n\nViel Freude beim Hören!\nSelfpublishbot · Dr. Hofeditz Real Estate GmbH, Hamburg` });
  await db.from('spb_hoerbuch_kaeufe').update({ mail_at: new Date().toISOString() }).eq('session_id', s.id);
  return true;
}

/** Stündlicher Abgleich: bezahlte Hörbuch-Käufe der letzten 3 Tage, die noch keine Mail bekommen haben. */
export async function hoerbuchAbgleich(db: SupabaseClient): Promise<number> {
  const seit = Math.floor(Date.now() / 1000) - 3 * 86400;
  const r = await stripe<{ data: Sitzung[] }>('checkout/sessions', { limit: 100, status: 'complete', 'created[gte]': seit }, 'GET');
  let n = 0;
  for (const s of r.data) if (s.metadata?.produkt?.startsWith('hoerbuch-') && await downloadMail(db, s).catch(() => false)) n++;
  return n;
}
