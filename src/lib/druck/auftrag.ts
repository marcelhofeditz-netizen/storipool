// Nur serverseitig: Geschenkbuch – Vorschau (PDFs), Bezahlung (Stripe) und Druckauftrag (Lulu).
import type { SupabaseClient } from '@supabase/supabase-js';
import { eigenesBuch, kapitelLaden } from '../buecher';
import { SELFPUBLISHBOT_ORIGIN } from '../info';
import { innenteil, rueckenSchaetzung, umschlag } from './satz';
import { druckAktiv, druckauftrag, umschlagMasse, type Adresse } from './lulu';
import { GESCHENKBUCH, euro, gesamtCent, preisJeExemplar } from './preis';
import { stripe } from './zahlung';

const BUCKET = 'druck';
const NAMEN: Record<string, string> = { eigene_worte: 'Eigene Worte · KI als Hilfsmittel', selbst_erzaehlt: 'Selbst erzählt', mit_ki: 'Eigene Geschichte · mit KI erzählt', ki_erzaehlt: 'KI-erzählt' };

async function link(db: SupabaseClient, pfad: string, sekunden: number) {
  const { data, error } = await db.storage.from(BUCKET).createSignedUrl(pfad, sekunden);
  if (error || !data) throw new Error('Datei nicht abrufbar');
  return data.signedUrl;
}
async function ablegen(db: SupabaseClient, pfad: string, pdf: Uint8Array) {
  const { error } = await db.storage.from(BUCKET).upload(pfad, pdf, { contentType: 'application/pdf', upsert: true });
  if (error) throw new Error('PDF konnte nicht gespeichert werden');
}

/** Druckfertige PDFs aus dem aktuellen Stand des Buchs erzeugen und eine Vorschau anlegen. */
export async function vorschau(db: SupabaseClient, userId: string, buchId: string, o: { untertitel?: string; widmung?: string; klappentext?: string } = {}) {
  const buch = await eigenesBuch(db, userId, buchId);
  const kapitel = await kapitelLaden(db, buchId);
  if (!kapitel.length) throw new Error('Das Buch hat noch keine Kapitel.');
  const daten = { titel: buch.titel, autor: buch.autor, untertitel: o.untertitel ?? null, widmung: o.widmung ?? null, siegel: buch.siegel ? NAMEN[buch.siegel] ?? null : null, kapitel, klappentext: o.klappentext ?? null };
  const innen = await innenteil(daten);
  const { data: row, error } = await db.from('spb_druckauftraege').insert({ user_id: userId, buch_id: buchId, seiten: innen.seiten, innen_pfad: 'tmp' }).select('id').single();
  if (error || !row) throw new Error('Vorschau konnte nicht angelegt werden');
  const id = (row as { id: string }).id;
  const innenPfad = `${userId}/${id}/innenteil.pdf`;
  await ablegen(db, innenPfad, innen.pdf);
  let umschlagPfad: string | null = null;
  if (druckAktiv()) {
    const mass = await umschlagMasse(innen.seiten);
    umschlagPfad = `${userId}/${id}/umschlag.pdf`;
    await ablegen(db, umschlagPfad, await umschlag(daten, mass, rueckenSchaetzung(innen.seiten)));
  }
  await db.from('spb_druckauftraege').update({ innen_pfad: innenPfad, umschlag_pfad: umschlagPfad, updated_at: new Date().toISOString() }).eq('id', id);
  return {
    auftrag_id: id, seiten: innen.seiten,
    vorschau_innenteil: await link(db, innenPfad, 24 * 3600),
    vorschau_umschlag: umschlagPfad ? await link(db, umschlagPfad, 24 * 3600) : null,
    preis: { je_exemplar: euro(GESCHENKBUCH.einzeln_cent), ab_5_exemplaren: euro(GESCHENKBUCH.ab5_cent), inklusive: '7 % USt. und Versand innerhalb Deutschlands' },
    format: 'Hardcover A5, matter Umschlag, Innenteil schwarz-weiß',
    widerruf: 'Kein Widerrufsrecht: Das Buch wird eigens nach dieser Vorschau gedruckt (§ 312g Abs. 2 Nr. 1 BGB). AGB: www.selfpublishbot.de/agb',
    bestellbar: druckAktiv() && !!process.env.STRIPE_SECRET_KEY,
    hinweis: druckAktiv() ? 'Bitte die Vorschau prüfen. Bestellen mit der auftrag_id und der Menge.' : 'Die Druckerei wird gerade angebunden – die Vorschau des Innenteils kannst du schon ansehen.',
  };
}

/** Stripe-Checkout für eine geprüfte Vorschau (Lieferadresse und Telefon fragt Stripe ab). */
export async function bestellen(db: SupabaseClient, userId: string, auftragId: string, menge: number, email: string | null) {
  if (!druckAktiv()) throw new Error('Die Druckerei wird gerade angebunden – bestellen geht in Kürze.');
  const { data } = await db.from('spb_druckauftraege').select('id, buch_id, status, umschlag_pfad').eq('id', auftragId).eq('user_id', userId).maybeSingle();
  const a = data as { id: string; buch_id: string; status: string; umschlag_pfad: string | null } | null;
  if (!a) throw new Error('Unbekannte Vorschau – erst selfpublishbot_geschenkbuch ohne auftrag_id aufrufen.');
  if (a.status !== 'vorschau' || !a.umschlag_pfad) throw new Error('Diese Vorschau ist nicht mehr bestellbar – bitte eine neue erzeugen.');
  const buch = await eigenesBuch(db, userId, a.buch_id);
  const summe = gesamtCent(menge);
  const s = await stripe<{ id: string; url: string }>('checkout/sessions', {
    mode: 'payment', locale: 'de',
    line_items: [{ quantity: menge, price_data: { currency: 'eur', unit_amount: preisJeExemplar(menge), tax_behavior: 'inclusive',
      product_data: { name: `Geschenkbuch „${buch.titel.slice(0, 80)}“`, description: 'Hardcover A5, gedruckt und versandt innerhalb Deutschlands' } } }],
    shipping_address_collection: { allowed_countries: [...GESCHENKBUCH.laender] },
    phone_number_collection: { enabled: true },
    ...(email ? { customer_email: email } : {}),
    invoice_creation: { enabled: true },
    custom_text: { submit: { message: 'Das Geschenkbuch wird nach deiner Vorschau eigens für dich gedruckt – deshalb besteht kein Widerrufsrecht (§ 312g Abs. 2 Nr. 1 BGB). Es gelten unsere AGB: www.selfpublishbot.de/agb' } },
    client_reference_id: userId,
    metadata: { app: 'selfpublishbot', produkt: 'geschenkbuch', auftrag_id: a.id, menge: String(menge) },
    success_url: `${SELFPUBLISHBOT_ORIGIN}/api/druck/zurueck?session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SELFPUBLISHBOT_ORIGIN}/app`,
  });
  await db.from('spb_druckauftraege').update({ menge, preis_cent: summe, stripe_session: s.id, updated_at: new Date().toISOString() }).eq('id', a.id);
  return { bezahlen: s.url, summe: euro(summe), menge };
}

interface Session {
  id: string; payment_status: string; customer_details?: { email?: string | null; phone?: string | null; name?: string | null } | null;
  collected_information?: { shipping_details?: { name?: string; address?: Record<string, string | null> } | null } | null;
  shipping_details?: { name?: string; address?: Record<string, string | null> } | null;
  metadata?: Record<string, string> | null;
}

/** Nach der Zahlung: Druckauftrag bei Lulu anlegen (idempotent – nur aus Status „vorschau“/„bezahlt“). */
export async function abschliessen(db: SupabaseClient, sessionId: string): Promise<{ ok: boolean; status: string }> {
  const s = await stripe<Session>(`checkout/sessions/${encodeURIComponent(sessionId)}`, undefined, 'GET');
  if (s.metadata?.app !== 'selfpublishbot' || s.metadata?.produkt !== 'geschenkbuch') return { ok: false, status: 'unbekannt' };
  if (s.payment_status !== 'paid') return { ok: false, status: 'nicht_bezahlt' };
  const { data } = await db.from('spb_druckauftraege').select('id, user_id, buch_id, status, innen_pfad, umschlag_pfad, menge').eq('stripe_session', sessionId).maybeSingle();
  const a = data as { id: string; user_id: string; buch_id: string; status: string; innen_pfad: string; umschlag_pfad: string; menge: number } | null;
  if (!a) return { ok: false, status: 'unbekannt' };
  if (a.status === 'im_druck' || a.status === 'versendet') return { ok: true, status: a.status };
  // Sperre gegen Doppeldruck: nur wer den Status von vorschau/bezahlt auf im_druck setzt, druckt
  const { data: gesperrt } = await db.from('spb_druckauftraege').update({ status: 'im_druck', updated_at: new Date().toISOString() }).eq('id', a.id).in('status', ['vorschau', 'bezahlt', 'fehler']).select('id');
  if (!gesperrt?.length) return { ok: true, status: 'im_druck' };
  try {
    const sd = s.collected_information?.shipping_details ?? s.shipping_details;
    const ad = sd?.address ?? {};
    const adresse: Adresse = {
      name: sd?.name ?? s.customer_details?.name ?? 'Empfänger', street1: ad.line1 ?? '', street2: ad.line2 ?? undefined,
      city: ad.city ?? '', postcode: ad.postal_code ?? '', country_code: ad.country ?? 'DE', phone_number: s.customer_details?.phone ?? '',
    };
    const { data: buch } = await db.from('spb_buecher').select('titel').eq('id', a.buch_id).single();
    const job = await druckauftrag({
      bestellnummer: a.id, titel: (buch as { titel: string }).titel, menge: a.menge,
      innenUrl: await link(db, a.innen_pfad, 7 * 24 * 3600), umschlagUrl: await link(db, a.umschlag_pfad, 7 * 24 * 3600),
      adresse, versand: 'MAIL', kontaktEmail: 'marcel@offmarketpool.com',
    });
    await db.from('spb_druckauftraege').update({ lulu_job_id: job.id, fehler: null, updated_at: new Date().toISOString() }).eq('id', a.id);
    return { ok: true, status: 'im_druck' };
  } catch (e) {
    await db.from('spb_druckauftraege').update({ status: 'fehler', fehler: e instanceof Error ? e.message.slice(0, 500) : 'Fehler', updated_at: new Date().toISOString() }).eq('id', a.id);
    return { ok: false, status: 'fehler' };
  }
}
