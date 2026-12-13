// Nur serverseitig: Stripe (REST, Konto der Dr. Hofeditz Real Estate GmbH) – wie Finanzenbot. Env STRIPE_SECRET_KEY.
export const stripeAktiv = () => !!process.env.STRIPE_SECRET_KEY;

export function stripeForm(obj: Record<string, unknown>, prefix = '', out: string[] = []): string[] {
  for (const [k, v] of Object.entries(obj)) {
    if (v === undefined || v === null) continue;
    const key = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((x, i) => (typeof x === 'object' && x !== null ? stripeForm(x as Record<string, unknown>, `${key}[${i}]`, out) : out.push(`${encodeURIComponent(`${key}[${i}]`)}=${encodeURIComponent(String(x))}`)));
    else if (typeof v === 'object') stripeForm(v as Record<string, unknown>, key, out);
    else out.push(`${encodeURIComponent(key)}=${encodeURIComponent(String(v))}`);
  }
  return out;
}

export async function stripe<T = Record<string, unknown>>(pfad: string, daten?: Record<string, unknown>, methode: 'GET' | 'POST' = 'POST', version?: string): Promise<T> {
  if (!stripeAktiv()) throw new Error('Zahlung ist noch nicht eingerichtet.');
  const query = methode === 'GET' && daten ? `?${stripeForm(daten).join('&')}` : '';
  const r = await fetch(`https://api.stripe.com/v1/${pfad}${query}`, {
    method: methode,
    headers: { Authorization: `Bearer ${process.env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded', ...(version ? { 'Stripe-Version': version } : {}) },
    body: methode === 'POST' ? stripeForm(daten ?? {}).join('&') : undefined,
    cache: 'no-store',
  });
  const j = (await r.json()) as T & { error?: { message?: string } };
  if (!r.ok) throw new Error(j.error?.message ?? `Stripe ${r.status}`);
  return j;
}
