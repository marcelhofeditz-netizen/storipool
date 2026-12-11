// Nur serverseitig: Verkauf von Marcels Hörbüchern (Stripe Checkout ohne Login, Download per signierter URL).
// Dateien liegen im Selfpublishbot-Speicher: komplette Hörbücher in leserunde/eingang/<buch>/, Die Linie kapitelweise in hoerbuecher/die-linie/.
import type { SupabaseClient } from '@supabase/supabase-js';
import { SELFPUBLISHBOT_ORIGIN } from './info';
import { stripe } from './druck/zahlung';

interface Quelle { bucket: string; prefix: string; muster: RegExp; titel: (datei: string, i: number, n: number) => string }
interface Buch { slug: string; titel: string; untertitel: string; quelle: Quelle }

const teil = (t: string) => (_d: string, i: number, n: number) => n > 1 ? `${t} – Teil ${i + 1} von ${n}` : t;

export const HOERBUECHER: Record<string, Buch> = {
  'die-rueckkehr': { slug: 'die-rueckkehr', titel: 'Die Rückkehr', untertitel: 'Ein Jahr allein mit den Maschinen · Hörbuch',
    quelle: { bucket: 'leserunde', prefix: 'eingang/die-rueckkehr', muster: /\.mp3$/i, titel: teil('Die Rückkehr') } },
  'das-ganze': { slug: 'das-ganze', titel: 'Das Ganze', untertitel: 'Roman · Hörbuch',
    quelle: { bucket: 'leserunde', prefix: 'eingang/das-ganze', muster: /\.mp3$/i, titel: teil('Das Ganze') } },
  'die-linie': { slug: 'die-linie', titel: 'Die Linie', untertitel: 'Roman · Hörbuch',
    quelle: { bucket: 'hoerbuecher', prefix: 'die-linie', muster: /^Die_Linie_\d{2}_.*\.mp3$/,
      titel: (d) => d.replace(/^Die_Linie_(\d{2})_/, '$1 · ').replace(/\.mp3$/i, '').replace(/_/g, ' ').replace(/ue/g, 'ü').replace(/oe/g, 'ö') } },
};

export const SHOP: Record<string, { name: string; cent: number; buecher: string[] }> = {
  'hoerbuch-die-rueckkehr': { name: 'Hörbuch „Die Rückkehr“', cent: 1299, buecher: ['die-rueckkehr'] },
  'hoerbuch-das-ganze': { name: 'Hörbuch „Das Ganze“', cent: 1299, buecher: ['das-ganze'] },
  'hoerbuch-die-linie': { name: 'Hörbuch „Die Linie“', cent: 1299, buecher: ['die-linie'] },
  'hoerbuch-paket': { name: 'Hörbücher „Die Rückkehr“ + „Das Ganze“', cent: 1999, buecher: ['die-rueckkehr', 'das-ganze'] },
};

export async function hoerbuchCheckout(produkt: string): Promise<string> {
  const p = SHOP[produkt];
  if (!p) throw new Error('Unbekanntes Produkt');
  const s = await stripe<{ url: string }>('checkout/sessions', {
    mode: 'payment', locale: 'de',
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: p.cent, tax_behavior: 'inclusive', product_data: { name: p.name, description: 'MP3-Download' } } }],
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
  const s = await stripe<{ payment_status: string; metadata?: Record<string, string> | null }>(`checkout/sessions/${encodeURIComponent(sessionId)}`, undefined, 'GET');
  const p = s.metadata?.app === 'selfpublishbot' ? SHOP[s.metadata?.produkt ?? ''] : undefined;
  if (!p) return { fehler: 'unbekannt' as const };
  if (s.payment_status !== 'paid') return { fehler: 'nicht_bezahlt' as const };
  const buecher = [];
  for (const slug of p.buecher) { const b = HOERBUECHER[slug]; buecher.push({ titel: b.titel, untertitel: b.untertitel, dateien: await dateien(db, b) }); }
  return { buecher };
}
