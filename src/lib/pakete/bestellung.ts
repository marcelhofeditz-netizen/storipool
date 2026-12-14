// Nur serverseitig: Publishing-Pakete und menschliches Lektorat bestellen (Stripe Checkout) und abschließen.
import type { SupabaseClient } from '@supabase/supabase-js';
import { eigenesBuch, kapitelLaden } from '../buecher';
import { SELFPUBLISHBOT_ORIGIN } from '../info';
import { mailSenden } from '../mail';
import { stripe } from '../druck/zahlung';
import { euro } from '../druck/preis';
import { STIMMEN, istStimme } from './stimmen';
import { LEKTORAT, PAKETE, SPRACHEN, istLektorat, istPaket, lektoratCent, normseiten, paketCent, paketeAktiv, type Paket, type Produkt } from './preis';

/** Empfänger der Bestell-Benachrichtigungen (Marcel). */
export const BESTELL_MAIL = 'marcel@offmarketpool.com';

interface Zeile { id: string; produkt: Produkt; status: string; preis_cent: number; normseiten: number | null; created_at: string }

async function zeichen(db: SupabaseClient, buchId: string): Promise<number> {
  const kapitel = await kapitelLaden(db, buchId);
  const k = kapitel.reduce((s, x) => s + x.text.length, 0);
  if (k > 0) return k;
  // Werkstatt-Bücher: Text liegt in den Abschnitten
  const { data } = await db.from('spb_abschnitte').select('original').eq('buch_id', buchId).neq('status', 'archiviert');
  return ((data ?? []) as { original: string }[]).reduce((s, x) => s + x.original.length, 0);
}

async function bestellungen(db: SupabaseClient, userId: string, buchId: string): Promise<Zeile[]> {
  const { data } = await db.from('spb_bestellungen').select('id, produkt, status, preis_cent, normseiten, created_at').eq('user_id', userId).eq('buch_id', buchId).order('created_at', { ascending: false });
  return (data ?? []) as Zeile[];
}
const bezahlt = (z: Zeile[]) => z.filter((x) => ['bezahlt', 'in_arbeit', 'erledigt'].includes(x.status));

/** Was kann man für dieses Buch bestellen, zu welchem Preis – und was ist schon bestellt. */
export async function angebot(db: SupabaseClient, userId: string, buchId: string) {
  const buch = await eigenesBuch(db, userId, buchId);
  const zeichenZahl = await zeichen(db, buch.id);
  const seiten = zeichenZahl ? normseiten(zeichenZahl) : 0;
  const z = await bestellungen(db, userId, buch.id);
  const pakete = bezahlt(z).map((x) => x.produkt).filter(istPaket);
  return {
    aktiv: paketeAktiv(),
    normseiten: seiten,
    pakete: (Object.keys(PAKETE) as Paket[]).map((p) => {
      const pr = paketCent(p, pakete);
      return { produkt: p, name: PAKETE[p].name, beschreibung: PAKETE[p].beschreibung, preis: pr ? euro(pr.cent) : null, angerechnet: pr?.angerechnet ? euro(pr.angerechnet) : null, gebucht: !pr };
    }),
    sprachen: SPRACHEN,
    stimmen: STIMMEN,
    lektorat: (Object.keys(LEKTORAT) as (keyof typeof LEKTORAT)[]).map((l) => ({
      produkt: l, name: LEKTORAT[l].name, beschreibung: LEKTORAT[l].beschreibung, je_seite: euro(LEKTORAT[l].cent_je_seite),
      preis: seiten ? euro(lektoratCent(l, Math.min(seiten, 1000))) : null,
    })),
    ki_lektorat: 'Sprachlektorat in 4 Stufen mit KI ist in der Werkstatt kostenlos.',
    bestellt: bezahlt(z).map((x) => ({ produkt: x.produkt, status: x.status, preis: euro(x.preis_cent), datum: x.created_at })),
  };
}

/** Stripe-Checkout anlegen. Bezahlt wird im Browser (nie In-App). */
export async function bestellen(db: SupabaseClient, userId: string, buchId: string, produkt: string, email: string | null, sprache?: string, stimme?: string) {
  if (!paketeAktiv()) throw new Error('Buchen ist bald möglich – wir schalten es gerade frei.');
  const buch = await eigenesBuch(db, userId, buchId);
  const z = await bestellungen(db, userId, buch.id);
  let cent: number; let angerechnet = 0; let seiten: number | null = null; let name: string; let beschreibung: string;
  if (istPaket(produkt)) {
    const pr = paketCent(produkt, bezahlt(z).map((x) => x.produkt).filter(istPaket));
    if (!pr) throw new Error('Dieses Paket (oder ein größeres) ist für das Buch schon gebucht.');
    if ((produkt === 'hoerbuch' || produkt === 'komplett') && stimme && !istStimme(stimme)) throw new Error('Unbekannte Stimme.');
    ({ cent, angerechnet } = pr); name = `Paket ${PAKETE[produkt].name}`; beschreibung = PAKETE[produkt].beschreibung + (angerechnet ? ` – ${euro(angerechnet)} aus deinem bisherigen Paket angerechnet` : '');
  } else if (istLektorat(produkt)) {
    if (produkt === 'uebersetzung' && (!sprache || !SPRACHEN[sprache])) throw new Error('Bitte eine Zielsprache wählen.');
    if (produkt !== 'uebersetzung' && z.some((x) => x.produkt === produkt && ['bezahlt', 'in_arbeit'].includes(x.status))) throw new Error(`Ein ${LEKTORAT[produkt].name} für dieses Buch läuft schon.`);
    seiten = normseiten(await zeichen(db, buch.id));
    cent = lektoratCent(produkt, seiten);
    name = `${LEKTORAT[produkt].name}${produkt === 'uebersetzung' ? ` ins ${SPRACHEN[sprache!]}` : ''} (${seiten} Normseiten)`; beschreibung = LEKTORAT[produkt].beschreibung;
  } else throw new Error('Unbekanntes Produkt');

  const { data: row, error } = await db.from('spb_bestellungen').insert({ user_id: userId, buch_id: buch.id, produkt, normseiten: seiten, preis_cent: cent, angerechnet_cent: angerechnet, email, sprache: produkt === 'uebersetzung' ? sprache : null, stimme: (produkt === 'hoerbuch' || produkt === 'komplett') && stimme ? stimme : null }).select('id').single();
  if (error || !row) throw new Error('Bestellung konnte nicht angelegt werden');
  const id = (row as { id: string }).id;
  const s = await stripe<{ id: string; url: string }>('checkout/sessions', {
    mode: 'payment', locale: 'de',
    line_items: [{ quantity: 1, price_data: { currency: 'eur', unit_amount: cent, tax_behavior: 'inclusive',
      product_data: { name: `${name} – „${buch.titel.slice(0, 60)}“`, description: beschreibung.slice(0, 300) } } }],
    ...(email ? { customer_email: email } : {}),
    invoice_creation: { enabled: true },
    allow_promotion_codes: true,
    custom_text: { submit: { message: 'Mit der Bestellung verlangst du, dass wir sofort mit der Leistung beginnen. Dein Widerrufsrecht erlischt, sobald sie vollständig erbracht ist (§ 356 Abs. 4 BGB). Es gelten unsere AGB: www.selfpublishbot.de/agb' } },
    client_reference_id: userId,
    metadata: { app: 'selfpublishbot', produkt, bestellung_id: id, buch_id: buch.id },
    success_url: `${SELFPUBLISHBOT_ORIGIN}/api/pakete/zurueck?session={CHECKOUT_SESSION_ID}`,
    cancel_url: `${SELFPUBLISHBOT_ORIGIN}/app#buecher`,
  });
  await db.from('spb_bestellungen').update({ stripe_session: s.id, updated_at: new Date().toISOString() }).eq('id', id);
  return { bezahlen: s.url, summe: euro(cent) };
}

/** Nach der Zahlung (Rücksprung oder stündlicher Abgleich): als bezahlt markieren und Marcel benachrichtigen. Idempotent. */
export async function abschliessen(db: SupabaseClient, sessionId: string): Promise<{ status: string }> {
  const s = await stripe<{ payment_status: string; metadata?: Record<string, string> | null; customer_details?: { email?: string | null } | null }>(`checkout/sessions/${encodeURIComponent(sessionId)}`, undefined, 'GET');
  const id = s.metadata?.bestellung_id;
  if (s.metadata?.app !== 'selfpublishbot' || !id) return { status: 'unbekannt' };
  // 100-%-Gutschein: Stripe meldet no_payment_required
  if (s.payment_status !== 'paid' && s.payment_status !== 'no_payment_required') return { status: 'nicht_bezahlt' };
  const { data: neu } = await db.from('spb_bestellungen').update({ status: 'bezahlt', email: s.customer_details?.email ?? undefined, updated_at: new Date().toISOString() })
    .eq('id', id).eq('stripe_session', sessionId).eq('status', 'offen').select('produkt, preis_cent, normseiten, buch_id, email, sprache, user_id, stimme').maybeSingle();
  if (neu) {
    const b = neu as { produkt: Produkt; preis_cent: number; normseiten: number | null; buch_id: string; email: string | null; sprache: string | null; user_id: string; stimme: string | null };
    // Hörbuch (Paket Hörbuch/Komplett) automatisch erzeugen – Worker /api/hoerbuch/erzeugen
    let hoerbuch = '';
    if (b.produkt === 'hoerbuch' || b.produkt === 'komplett') {
      try {
        const { auftragAnlegen } = await import('./hoerbuch-erzeugen');
        await auftragAnlegen(db, { id, user_id: b.user_id, buch_id: b.buch_id, produkt: b.produkt, email: b.email, stimme: b.stimme });
        hoerbuch = '\n- Hörbuch: wird automatisch erzeugt (Mail an Kunde und dich, sobald fertig); danach Hörprobe im Regal und ggf. Verteilung an Plattformen';
      } catch (e) {
        hoerbuch = `\n- Hörbuch: automatischer Start fehlgeschlagen (${e instanceof Error ? e.message.slice(0, 120) : 'Fehler'}) – bitte von Hand anstoßen`;
      }
    }
    const name = istPaket(b.produkt) ? `Paket ${PAKETE[b.produkt].name}` : `${LEKTORAT[b.produkt as keyof typeof LEKTORAT].name}${b.sprache ? ` ins ${SPRACHEN[b.sprache] ?? b.sprache}` : ''} (${b.normseiten} Normseiten)`;
    const todo = istPaket(b.produkt) ? `\n\nTo-do Veröffentlichung:\n- ISBN zuteilen und beim VLB melden\n- Pflichtexemplar an die DNB (E-Book über das Ablieferungsverfahren; Druckausgabe 2 Exemplare)\n- KI-Angabe je Store (z. B. KDP-Fragen zu KI-Inhalten) passend zum Herkunftssiegel\n- Listung Kindle, Apple Books, Tolino${hoerbuch}${b.produkt === 'komplett' ? '\n- Druckvorlage, Print on Demand, Hardcover an Autor:in, menschliche Durchsicht' : ''}` : b.produkt === 'uebersetzung' ? '\n\nTo-do: KI-Übersetzung erzeugen, gegenlesen lassen, eigene ISBN für die Ausgabe.' : '\n\nTo-do: an Partner-Lektor:in geben.';
    try {
      await mailSenden({ an: [BESTELL_MAIL], von: 'Selfpublishbot <login@offmarketpool.de>', betreff: `Selfpublishbot: neue Bestellung – ${name}`,
        text: `Neue bezahlte Bestellung im Selfpublishbot.\n\nProdukt: ${name}\nBetrag: ${euro(b.preis_cent)}\nKunde: ${b.email ?? 'unbekannt'}\nBuch-ID: ${b.buch_id}\nBestellung: ${id}\n\nStatus in spb_bestellungen auf „in_arbeit“ bzw. „erledigt“ setzen.${todo}` });
    } catch { /* Mail ist Komfort – die Bestellung steht in der Tabelle */ }
  }
  return { status: 'bezahlt' };
}

/** Stündlicher Abgleich: bezahlte Sessions, deren Rücksprung nie ankam. */
export async function abgleich(db: SupabaseClient) {
  const seit = new Date(Date.now() - 3 * 86400_000).toISOString();
  const { data } = await db.from('spb_bestellungen').select('stripe_session').eq('status', 'offen').not('stripe_session', 'is', null).gte('updated_at', seit).limit(50);
  const out: string[] = [];
  for (const r of (data ?? []) as { stripe_session: string }[]) {
    try { out.push((await abschliessen(db, r.stripe_session)).status); } catch { out.push('fehler'); }
  }
  return out;
}
