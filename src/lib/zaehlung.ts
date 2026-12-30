/**
 * Besucherzählung nie auf Seiten mit persönlichem Link (Marcel 30.12.2026, zuerst Offmarketpool).
 *
 * Der Zähler der Vibe League speichert den Pfad der Seite. Bei /partner/<token> usw. ist der Pfad selbst der Zugang.
 * Rein und getestet, genutzt von `src/app/besucher-zaehlung.tsx`. In allen Bots gleich.
 * Neue Seite mit Token im Pfad ⇒ hier eintragen (der Test liest alle Seiten unter src/app).
 */
export const PERSOENLICHE_BEREICHE = [
  '/admin', '/auftrag', '/bericht', '/erzaehlen', '/isfp', '/k', '/kanzlei', '/leserunde', '/mieten/selbstauskunft',
  '/mieten/vertrag', '/partner', '/partnerprogramm/gutschrift', '/verwaltung/meldung', '/verwaltung/portal', '/verwaltung/weg',
] as const;

/** Seiten mit einem dieser Parameter werden nie gezählt. */
const ZUGANG_IN_ADRESSE = ['t', 'token', 'sig', 'key', 'code'];
/** Nur diese Angaben gehen mit der Adresse mit, alles andere (next, session …) bleibt hier. */
const ERLAUBTE_PARAMETER = ['utm_source', 'utm_medium', 'utm_campaign', 'ref', 'source'];

/** Nur mit weiterem Pfadteil: Die öffentliche Seite /partner zählt weiter. */
export function istPersoenlicherPfad(pfad: string): boolean {
  let p = pfad;
  try { p = decodeURIComponent(pfad); } catch { /* kaputte Kodierung: Rohform prüfen */ }
  p = p.replace(/\/{2,}/g, '/');
  return PERSOENLICHE_BEREICHE.some((b) => p.startsWith(`${b}/`) && p.length > b.length + 1);
}

/** Adresse, wie sie gezählt werden darf, oder null, wenn die Seite gar nicht gezählt wird. */
export function zaehlbareAdresse(href: string): string | null {
  let u: URL;
  try { u = new URL(href); } catch { return null; }
  if (istPersoenlicherPfad(u.pathname) || ZUGANG_IN_ADRESSE.some((k) => u.searchParams.has(k))) return null;
  const q = new URLSearchParams();
  for (const k of ERLAUBTE_PARAMETER) { const v = u.searchParams.get(k); if (v) q.set(k, v); }
  const s = q.toString();
  return `${u.origin}${u.pathname}${s ? `?${s}` : ''}`;
}

/** Vom Verweis geht nur die Domain mit, der Pfad kann selbst ein persönlicher Link sein. */
export function zaehlbarerVerweis(referrer: string): string {
  try { const u = new URL(referrer); return /^https?:$/.test(u.protocol) ? `${u.origin}/` : ''; } catch { return ''; }
}
