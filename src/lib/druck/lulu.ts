// Nur serverseitig: Lulu Print API (Druck und Versand des Geschenkbuchs).
// Env: LULU_CLIENT_KEY, LULU_CLIENT_SECRET, LULU_SANDBOX=1 für die Testumgebung. Ohne Schlüssel ist der Druck aus.

/** A5-Hardcover (Casewrap), Schwarzweiß-Innenteil, Standardqualität, 60#-Papier, matter Umschlag */
export const POD_PAKET = '0583X0827.BW.STD.CW.060UW444.MXX';

export type Versand = 'MAIL' | 'PRIORITY_MAIL' | 'GROUND' | 'EXPEDITED' | 'EXPRESS';
export interface Adresse { name: string; street1: string; street2?: string; city: string; postcode: string; country_code: string; state_code?: string; phone_number: string }

const basis = () => (process.env.LULU_SANDBOX === '1' ? 'https://api.sandbox.lulu.com' : 'https://api.lulu.com');
export const druckAktiv = () => Boolean(process.env.LULU_CLIENT_KEY && process.env.LULU_CLIENT_SECRET);

let token: { wert: string; bis: number } | null = null;
async function zugriff(): Promise<string> {
  if (token && token.bis > Date.now() + 30_000) return token.wert;
  if (!druckAktiv()) throw new Error('Druck ist noch nicht eingerichtet (Lulu-Schlüssel fehlen).');
  const auth = Buffer.from(`${process.env.LULU_CLIENT_KEY}:${process.env.LULU_CLIENT_SECRET}`).toString('base64');
  const r = await fetch(`${basis()}/auth/realms/glasstree/protocol/openid-connect/token`, {
    method: 'POST', headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/x-www-form-urlencoded' }, body: 'grant_type=client_credentials',
  });
  if (!r.ok) throw new Error(`Lulu-Anmeldung fehlgeschlagen (${r.status})`);
  const j = (await r.json()) as { access_token: string; expires_in: number };
  token = { wert: j.access_token, bis: Date.now() + j.expires_in * 1000 };
  return token.wert;
}

async function lulu<T>(pfad: string, body: unknown): Promise<T> {
  const r = await fetch(`${basis()}${pfad}`, { method: 'POST', headers: { Authorization: `Bearer ${await zugriff()}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const j = (await r.json().catch(() => ({}))) as T & { detail?: string };
  if (!r.ok) throw new Error(`Lulu ${pfad}: ${r.status} ${JSON.stringify(j).slice(0, 300)}`);
  return j;
}

/** Umschlagmaße in Punkt für Format und Seitenzahl (inkl. Rücken und Beschnitt) */
export async function umschlagMasse(seiten: number) {
  const j = await lulu<{ width: string | number; height: string | number }>('/cover-dimensions/', { pod_package_id: POD_PAKET, interior_page_count: seiten, unit: 'pt' });
  return { breite: Number(j.width), hoehe: Number(j.height) };
}

export interface Kosten { druck_netto: number; versand_netto: number; gesamt_brutto: number; waehrung: string }
/** Live-Kosten bei Lulu für Seitenzahl, Menge und Ziel */
export async function kosten(seiten: number, menge: number, adresse: Pick<Adresse, 'city' | 'postcode' | 'country_code' | 'street1' | 'phone_number'>, versand: Versand = 'MAIL'): Promise<Kosten> {
  const j = await lulu<{ currency: string; line_item_costs: { total_cost_excl_tax: string }[]; shipping_cost: { total_cost_excl_tax: string }; total_cost_incl_tax: string }>('/print-job-cost-calculations/', {
    line_items: [{ page_count: seiten, pod_package_id: POD_PAKET, quantity: menge }],
    shipping_address: { ...adresse, state_code: '' }, shipping_option: versand,
  });
  return {
    druck_netto: j.line_item_costs.reduce((s, l) => s + Number(l.total_cost_excl_tax), 0),
    versand_netto: Number(j.shipping_cost.total_cost_excl_tax),
    gesamt_brutto: Number(j.total_cost_incl_tax),
    waehrung: j.currency,
  };
}

/** Druckauftrag anlegen – die PDFs müssen per URL abrufbar sein (signierte Links aus dem Speicher). */
export async function druckauftrag(a: { bestellnummer: string; titel: string; menge: number; innenUrl: string; umschlagUrl: string; adresse: Adresse; versand: Versand; kontaktEmail: string }) {
  return lulu<{ id: number; status: { name: string } }>('/print-jobs/', {
    external_id: a.bestellnummer, contact_email: a.kontaktEmail, shipping_level: a.versand,
    line_items: [{ external_id: a.bestellnummer, title: a.titel.slice(0, 250), quantity: a.menge, pod_package_id: POD_PAKET,
      interior: { source_url: a.innenUrl }, cover: { source_url: a.umschlagUrl } }],
    shipping_address: { ...a.adresse, state_code: a.adresse.state_code ?? '' },
  });
}
