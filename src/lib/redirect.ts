/** Nur eigene, relative Pfade als Rücksprung (keine offenen Weiterleitungen) */
export function safeNext(v: string | null | undefined): string {
  if (!v || !v.startsWith('/') || v.startsWith('//') || v.startsWith('/\\') || /[\r\n]/.test(v)) return '/app';
  return v.slice(0, 2000);
}

/** Bereiche der Web-App, die als #… verlinkt werden (Mails, Connector, Startseite) – neue Reiter hier ergänzen */
export const ANKER = ['chat', 'werkstatt', 'buecher', 'konto'];
/** Hängt einen bekannten Bereich an das Ziel /app an, alles andere bleibt unverändert */
export function nextMitAnker(next: string, hash: string): string {
  return /^\/app(\?[^#]*)?$/.test(next) && hash.startsWith('#') && ANKER.includes(hash.slice(1)) ? next + hash : next;
}
