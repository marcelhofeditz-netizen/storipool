// KERN – „Mach dein Claude/ChatGPT zum …“ (Marcel 22.12.2026): ein Schritt direkt nach der Anmeldung, ein Klick zum Connector.
// Nutzt den offiziellen Claude-Link, der Name und Adresse im Dialog vorausfüllt; bestätigen muss der Nutzer selbst.
// Reine Logik, getestet in src/__tests__/verbinden.test.ts. Server-Teil: verbinden-dienst.ts, Seite: /verbinden.
const SLUG: string = 'selfpublishbot';
export const NAME = 'Selfpublishbot';
export const ADRESSE = 'https://www.selfpublishbot.de/mcp';
const START_PFADE = ['/app'];

/** Cookie: Der Schritt wird je Browser nur einmal von selbst gezeigt */
export const VERBINDEN_COOKIE = 'verbinden_gesehen';

/** Standard ist der Bot-Name. Geschützte Berufe (Architekt, Steuerberater, Rechtsanwalt …) hier nie eintragen. */
const ROLLEN: Record<string, string> = { baufinanzierungsbot: 'Baufinanzierer' };
export const ROLLE = ROLLEN[SLUG] ?? NAME;
export const TITEL = `Mach dein Claude/ChatGPT zum ${ROLLE}.`;

/** Offizieller Installationslink: claude.com/docs/connectors/building/directory-vs-custom */
export function claudeLink(name: string, url: string): string {
  return `https://claude.ai/customize/connectors?modal=add-custom-connector&connectorName=${encodeURIComponent(name)}&connectorUrl=${encodeURIComponent(url)}`;
}
export const CLAUDE_LINK = claudeLink(NAME, ADRESSE);

/**
 * Ziel nach der Anmeldung. Der Zwischenschritt kommt nur auf dem normalen Weg in die Web-App – nie bei der
 * Connector-Anmeldung (/oauth/…), einer Buchung oder einem anderen Ziel, sonst bricht dort der Ablauf ab.
 */
export function zielNachLogin(next: string, s: { gesehen: boolean; verbunden: boolean }): string {
  if (s.gesehen || s.verbunden) return next;
  const [pfad, query = ''] = next.split('#')[0].split('?');
  if (!START_PFADE.includes(pfad) || query) return next;
  return `/verbinden?next=${encodeURIComponent(next)}`;
}
