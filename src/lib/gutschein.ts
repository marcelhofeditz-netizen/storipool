// Nur serverseitig: Geschenkgutscheine (Marcel 13.12.2026).
// Kauf ohne Konto per Stripe Checkout → nach Zahlung ein einmaliger Stripe-Promotion-Code über den Paketwert
// → PDF-Gutschein per Mail an den Käufer. Eingelöst wird der Code im Stripe-Checkout jedes Pakets
// (allow_promotion_codes), auch für Lektorat oder Marcels Hörbücher.
import { randomInt } from 'node:crypto';
import type { SupabaseClient } from '@supabase/supabase-js';
import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib';
import { SELFPUBLISHBOT_ORIGIN } from './info';
import { mailSenden } from './mail';
import { stripe } from './druck/zahlung';
import { euro } from './druck/preis';
import { BESTELL_MAIL } from './pakete/bestellung';
import { PAKETE, istPaket, paketeAktiv, type Paket } from './pakete/preis';

export const gutscheinAktiv = paketeAktiv;
const JAHRE_GUELTIG = 3;
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export const GUTSCHEIN_TEXT: Record<Paket, string> = {
  ebook: 'Das eigene Buch als E-Book – mit ISBN, im Regal und bei Kindle, Apple Books und Tolino.',
  hoerbuch: 'Die eigene Geschichte als Hörbuch – erzählt mit Bernd, vertont mit KI-Stimme, als MP3 für die ganze Familie. Dazu das E-Book.',
  komplett: 'Die eigene Geschichte als Hörbuch, E-Book und gedrucktes Hardcover – mit menschlicher Durchsicht.',
};

export function neuerCode(): string {
  const teil = () => Array.from({ length: 4 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');
  return `SPB-${teil()}-${teil()}`;
}

/** Nur Zeichen, die die PDF-Standardschrift (WinAnsi) kann; Länge begrenzen. */
export function sauber(t: unknown, max: number): string {
  if (typeof t !== 'string') return '';
  return t.replace(/[^\x20-\x7E\xA0-\xFF„“‚‘’–—…€\n]/g, '').replace(/\n{3,}/g, '\n\n').trim().slice(0, max);
}

interface Zeile { id: string; paket: Paket; wert_cent: number; fuer: string | null; von: string | null; nachricht: string | null; email: string | null; code: string | null; status: string; mail_at: string | null; created_at: string }

export async function gutscheinKaufen(db: SupabaseClient, e: { paket: string; fuer?: string; von?: string; nachricht?: string; email?: string }) {
  if (!gutscheinAktiv()) throw new Error('Gutscheine sind gleich wieder verfügbar.');
  if (!istPaket(e.paket)) throw new Error('Bitte ein Paket wählen.');
  const paket = e.paket;
  const email = typeof e.email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e.email.trim()) ? e.email.trim().slice(0, 200) : null;
  const wert = PAKETE[paket].cent;
  const { data: row, error } = await db.from('spb_gutscheine').insert({
    paket, wert_cent: wert, fuer: sauber(e.fuer, 60) || null, von: sauber(e.von, 60) || null, nachricht: sauber(e.nachricht, 280) || null, email,
  }).select('id').single();
  if (error || !row) throw new Error('Gutschein konnte nicht angelegt werden.');
  const id = (row as { id: string }).id;
  const s = await stripe<{ id: string; url: string }>('checkout/sessions', {
    mode: 'payment', locale: 'de',
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: wert, tax_behavior: 'inclusive',
      product_data: { name: `Geschenkgutschein ${PAKETE[paket].name} – Selfpublishbot`, description: GUTSCHEIN_TEXT[paket] } } }],
    ...(email ? { customer_email: email } : {}),
    invoice_creation: { enabled: true },
    custom_text: { submit: { message: `Du bekommst den Gutschein sofort als PDF zum Ausdrucken und per Mail. Einlösbar ${JAHRE_GUELTIG} Jahre lang. Es gelten unsere AGB: www.selfpublishbot.de/agb` } },
    metadata: { app: 'selfpublishbot', art: 'gutschein', gutschein_id: id, paket },
    success_url: `${SELFPUBLISHBOT_ORIGIN}/api/gutschein/zurueck?session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SELFPUBLISHBOT_ORIGIN}/geschenk#kaufen`,
  });
  await db.from('spb_gutscheine').update({ stripe_session: s.id, updated_at: new Date().toISOString() }).eq('id', id);
  return { bezahlen: s.url, summe: euro(wert) };
}

/** Rücksprung oder stündlicher Abgleich: Zahlung prüfen, Code anlegen, PDF mailen. Idempotent. */
export async function gutscheinAbschliessen(db: SupabaseClient, sessionId: string): Promise<{ status: string }> {
  const s = await stripe<{ payment_status: string; metadata?: Record<string, string> | null; customer_details?: { email?: string | null } | null }>(`checkout/sessions/${encodeURIComponent(sessionId)}`, undefined, 'GET');
  const id = s.metadata?.gutschein_id;
  if (s.metadata?.app !== 'selfpublishbot' || s.metadata?.art !== 'gutschein' || !id) return { status: 'unbekannt' };
  if (s.payment_status !== 'paid') return { status: 'nicht_bezahlt' };

  // Nur wer den Datensatz übernimmt (offen/fehler, noch ohne Code), legt den Stripe-Code an.
  const { data: claim } = await db.from('spb_gutscheine').update({ status: 'bezahlt', email: s.customer_details?.email ?? undefined, updated_at: new Date().toISOString() })
    .eq('id', id).eq('stripe_session', sessionId).in('status', ['offen', 'fehler']).is('code', null).select('*').maybeSingle();
  if (claim) {
    const g = claim as Zeile;
    try {
      const redeemBy = Math.floor(Date.now() / 1000) + JAHRE_GUELTIG * 365 * 86400;
      const coupon = await stripe<{ id: string }>('coupons', { amount_off: g.wert_cent, currency: 'eur', duration: 'once', max_redemptions: 1, redeem_by: redeemBy, name: `Gutschein ${PAKETE[g.paket].name}`.slice(0, 40), metadata: { app: 'selfpublishbot', gutschein_id: g.id } });
      let promo: { id: string; code: string } | null = null;
      for (let i = 0; i < 3 && !promo; i++) {
        try { promo = await stripe<{ id: string; code: string }>('promotion_codes', { coupon: coupon.id, code: neuerCode(), max_redemptions: 1, expires_at: redeemBy, metadata: { app: 'selfpublishbot', gutschein_id: g.id } }, 'POST', '2024-06-20'); }
        catch (e) { if (i === 2) throw e; }
      }
      await db.from('spb_gutscheine').update({ code: promo!.code, stripe_coupon: coupon.id, stripe_promo: promo!.id, updated_at: new Date().toISOString() }).eq('id', g.id);
    } catch (e) {
      await db.from('spb_gutscheine').update({ status: 'fehler', updated_at: new Date().toISOString() }).eq('id', g.id);
      throw e;
    }
  }
  await gutscheinMailen(db, id).catch(() => undefined);
  return { status: 'bezahlt' };
}

async function laden(db: SupabaseClient, sessionId: string): Promise<Zeile | null> {
  const { data } = await db.from('spb_gutscheine').select('*').eq('stripe_session', sessionId).eq('status', 'bezahlt').not('code', 'is', null).maybeSingle();
  return (data as Zeile | null) ?? null;
}

/** PDF-Gutschein (A5 quer) für die Download-Seite. null, wenn nicht bezahlt. */
export async function gutscheinPdfFuerSession(db: SupabaseClient, sessionId: string): Promise<Uint8Array | null> {
  const g = await laden(db, sessionId);
  return g ? gutscheinPdf(g) : null;
}

/** Mail mit PDF an den Käufer (einmal) und Info an Marcel. */
async function gutscheinMailen(db: SupabaseClient, id: string) {
  const { data } = await db.from('spb_gutscheine').update({ mail_at: new Date().toISOString() })
    .eq('id', id).eq('status', 'bezahlt').not('code', 'is', null).is('mail_at', null).select('*').maybeSingle();
  if (!data) return;
  const g = data as Zeile;
  const pdf = await gutscheinPdf(g);
  try {
    if (g.email) {
      await mailSenden({
        an: [g.email], von: 'Selfpublishbot <login@offmarketpool.de>', betreff: `Dein Geschenkgutschein: ${PAKETE[g.paket].name}${g.fuer ? ` für ${g.fuer}` : ''}`,
        text: `Hallo${g.von ? ` ${g.von}` : ''},\n\ndanke für deinen Kauf! Im Anhang ist dein Gutschein als PDF – zum Ausdrucken oder Weiterleiten.\n\nGutscheincode: ${g.code}\nWert: ${euro(g.wert_cent)} (${PAKETE[g.paket].name})\nGültig: ${JAHRE_GUELTIG} Jahre\n\nSo geht es los:\n1. Auf ${SELFPUBLISHBOT_ORIGIN}/app#buecher anmelden (kostenlos) und unter „Meine Bücher“ auf „Lebensgeschichte von Oma, Opa …“ tippen.\n2. Den Erzähl-Link per WhatsApp schicken – Oma öffnet ihn, drückt auf den großen Knopf und erzählt. Bernd liest die Fragen vor. Die Familie bekommt einen eigenen Link für ihre Erinnerungen.\n3. Wenn die Geschichte erzählt ist: das Paket buchen und den Code im Bezahlfenster eingeben.\n\nFragen? Einfach auf diese Mail antworten.\n\nBeste Grüße\nDein Selfpublishbot-Team\nDr. Hofeditz Real Estate GmbH, Hamburg`,
        anhaenge: [{ dateiname: `Gutschein-Selfpublishbot-${g.code}.pdf`, inhalt: pdf }],
      });
    }
    await mailSenden({ an: [BESTELL_MAIL], von: 'Selfpublishbot <login@offmarketpool.de>', betreff: `Selfpublishbot: Gutschein verkauft – ${PAKETE[g.paket].name} (${euro(g.wert_cent)})`,
      text: `Neuer Geschenkgutschein bezahlt.\n\nPaket: ${PAKETE[g.paket].name}\nWert: ${euro(g.wert_cent)}\nCode: ${g.code}\nKäufer: ${g.email ?? 'unbekannt'}\nFür: ${g.fuer ?? '–'}\n\nEingelöst wird im Stripe-Checkout des Pakets (Promotion-Code). Tabelle spb_gutscheine.` });
  } catch {
    await db.from('spb_gutscheine').update({ mail_at: null }).eq('id', g.id);
  }
}

/** Stündlich: bezahlte Gutscheine, deren Rücksprung nie ankam oder deren Code/Mail fehlt. */
export async function gutscheinAbgleich(db: SupabaseClient) {
  const seit = new Date(Date.now() - 7 * 86400_000).toISOString();
  const { data } = await db.from('spb_gutscheine').select('stripe_session').or('status.eq.offen,status.eq.fehler,mail_at.is.null').not('stripe_session', 'is', null).gte('updated_at', seit).limit(50);
  const out: string[] = [];
  for (const r of (data ?? []) as { stripe_session: string }[]) {
    try { out.push((await gutscheinAbschliessen(db, r.stripe_session)).status); } catch { out.push('fehler'); }
  }
  return out;
}

// ---------- PDF ----------
function umbrechen(text: string, font: PDFFont, size: number, breite: number): string[] {
  const zeilen: string[] = [];
  for (const absatz of text.split('\n')) {
    let z = '';
    for (const w of absatz.split(/\s+/).filter(Boolean)) {
      const t = z ? `${z} ${w}` : w;
      if (font.widthOfTextAtSize(t, size) > breite && z) { zeilen.push(z); z = w; } else z = t;
    }
    zeilen.push(z);
  }
  return zeilen;
}

export async function gutscheinPdf(g: Pick<Zeile, 'paket' | 'wert_cent' | 'fuer' | 'von' | 'nachricht' | 'code' | 'created_at'>): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  doc.setTitle('Geschenkgutschein – Selfpublishbot');
  doc.setAuthor('Selfpublishbot');
  const W = 595.28, H = 419.53; // A5 quer
  const p = doc.addPage([W, H]);
  const reg = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const serif = await doc.embedFont(StandardFonts.TimesRomanItalic);
  const dunkel = rgb(0.114, 0.114, 0.122), grau = rgb(0.43, 0.43, 0.45), linie = rgb(0.9, 0.9, 0.92), akzent = rgb(0.878, 0.357, 0.816);
  const M = 40;
  const breiteGesperrt = (t: string, size: number, font: PDFFont, sp: number) => font.widthOfTextAtSize(t, size) + sp * Math.max(0, t.length - 1);
  const gesperrt = (t: string, x: number, y: number, size: number, font: PDFFont, color: ReturnType<typeof rgb>, sp: number) => {
    for (const ch of t) { p.drawText(ch, { x, y, size, font, color }); x += font.widthOfTextAtSize(ch, size) + sp; }
  };

  p.drawRectangle({ x: 16, y: 16, width: W - 32, height: H - 32, borderColor: linie, borderWidth: 1 });
  p.drawRectangle({ x: 16, y: H - 22, width: W - 32, height: 6, color: akzent });
  gesperrt('SELFPUBLISHBOT', M, H - 58, 10, bold, dunkel, 2.5);
  gesperrt('GESCHENKGUTSCHEIN', W - M - breiteGesperrt('GESCHENKGUTSCHEIN', 10, bold, 2.5), H - 58, 10, bold, grau, 2.5);

  let y = H - 108;
  const titel = g.fuer ? `Für ${g.fuer}:` : 'Für dich:';
  p.drawText(titel, { x: M, y, size: 20, font: serif, color: grau }); y -= 34;
  p.drawText(`Dein eigenes Buch – ${PAKETE[g.paket].name}`, { x: M, y, size: 24, font: bold, color: dunkel }); y -= 24;
  for (const z of umbrechen(GUTSCHEIN_TEXT[g.paket], reg, 11, W - 2 * M)) { p.drawText(z, { x: M, y, size: 11, font: reg, color: grau }); y -= 15; }
  y -= 8;
  if (g.nachricht) {
    for (const z of umbrechen(`„${g.nachricht}“`, serif, 13, W - 2 * M).slice(0, 4)) { p.drawText(z, { x: M, y, size: 13, font: serif, color: dunkel }); y -= 17; }
  }
  if (g.von) { p.drawText(`– ${g.von}`, { x: M, y, size: 11, font: reg, color: grau }); }

  // Code-Box unten
  const bx = M, by = 44, bw = W - 2 * M, bh = 70;
  p.drawRectangle({ x: bx, y: by, width: bw, height: bh, color: rgb(0.96, 0.96, 0.97) });
  gesperrt('GUTSCHEINCODE', bx + 16, by + bh - 22, 8, bold, grau, 1.5);
  gesperrt(g.code ?? '', bx + 16, by + 18, 22, bold, dunkel, 1.5);
  const rechts = [`Wert ${euro(g.wert_cent)}`, `Einlösen auf selfpublishbot.de/app`, `Gültig ${JAHRE_GUELTIG} Jahre ab Kauf`];
  rechts.forEach((t, i) => p.drawText(t, { x: bx + bw - 16 - reg.widthOfTextAtSize(t, 9.5), y: by + bh - 22 - i * 15, size: 9.5, font: i === 0 ? bold : reg, color: i === 0 ? dunkel : grau }));
  p.drawText('Dr. Hofeditz Real Estate GmbH · Hamburg · www.selfpublishbot.de', { x: M, y: 26, size: 7.5, font: reg, color: grau });
  return doc.save();
}
