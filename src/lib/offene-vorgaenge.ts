// Erinnerung an angefangene, nicht beendete Vorgänge (Marcel 08.12.2026: „wenn jemand etwas angefangen und
// nicht zu Ende gemacht hat – das wartet noch auf Beendigung“). Portiert aus der bot-vorlage (Kern), reine Logik
// (getestet); Versand in offene-vorgaenge-dienst.ts. Gespeichert wird nur ein festgelegter Titel und ein Link –
// nie Inhalte aus Chat oder Unterlagen. Höchstens zwei Erinnerungen je Vorgang (nach 2 und 7 Tagen), eine Mail je
// Nutzer in 20 Stunden (gebündelt), Abmeldung wie beim Nachfass.

export const ORIGIN = 'https://www.selfpublishbot.de';
const ABSENDER = 'dein Selfpublishbot';
const PRODUKT = 'beim Selfpublishbot';
const BETREIBER = 'Dr. Hofeditz Real Estate GmbH, Am Klein Flottbeker Bahnhof 55, 22609 Hamburg';

/** Tage nach dem Start je Erinnerung (1. nach 2 Tagen, 2. nach 7 Tagen) */
export const ERINNERUNG_TAGE = [2, 7] as const;
const TAG_MS = 24 * 60 * 60 * 1000;
/** Ruhe zwischen zwei Erinnerungs-Mails an denselben Nutzer (auch über verschiedene Vorgänge) */
export const MIN_ABSTAND_STUNDEN = 20;

export interface OffenerVorgang {
  art: string;
  ref: string;
  titel: string;
  link: string | null;
  gestartet_at: string;
  erinnert: number;
  erledigt_at?: string | null;
}

/** Nächste fällige Erinnerung (1 oder 2) oder null. Verpasste Stufen werden übersprungen. */
export function faelligeErinnerung(v: Pick<OffenerVorgang, 'gestartet_at' | 'erinnert' | 'erledigt_at'>, jetzt: Date, abgemeldet = false): number | null {
  if (abgemeldet || v.erledigt_at || v.erinnert >= ERINNERUNG_TAGE.length) return null;
  const start = Date.parse(v.gestartet_at);
  if (Number.isNaN(start)) return null;
  const tage = (jetzt.getTime() - start) / TAG_MS;
  let stufe: number | null = null;
  ERINNERUNG_TAGE.forEach((t, i) => { if (i + 1 > v.erinnert && tage >= t) stufe = i + 1; });
  return stufe;
}

/** Darf an diesen Nutzer schon wieder eine Erinnerung gehen? (letzte Erinnerung über alle seine Vorgänge) */
export function abstandOk(letzteAt: string | null | undefined, jetzt: Date): boolean {
  if (!letzteAt) return true;
  const t = Date.parse(letzteAt);
  return Number.isNaN(t) || jetzt.getTime() - t >= MIN_ABSTAND_STUNDEN * 3600 * 1000;
}

/** Links nur auf die eigene Website (keine fremden Adressen in Mails). */
export function sichererLink(link: string | null | undefined): string {
  const app = `${ORIGIN}/app`;
  if (!link) return app;
  if (link.startsWith('/') && !link.startsWith('//')) return `${ORIGIN}${link}`;
  try { return new URL(link).origin === new URL(ORIGIN).origin ? link : app; } catch { return app; }
}

/** Titel säubern: kurz, eine Zeile, keine Steuerzeichen. */
export function sichererTitel(titel: string): string {
  return titel.replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
}

export function erinnerungsMail(vorgaenge: Pick<OffenerVorgang, 'titel' | 'link'>[], abmeldeUrl: string, zweite = false): { betreff: string; text: string } {
  if (!vorgaenge.length) throw new Error('keine Vorgänge');
  const einer = vorgaenge.length === 1;
  const betreff = einer
    ? `${sichererTitel(vorgaenge[0].titel)} wartet noch auf dich`
    : `${vorgaenge.length} Sachen warten noch auf dich`;
  const zeilen = [
    'Hallo,', '',
    einer
      ? `du hast „${sichererTitel(vorgaenge[0].titel)}“ angefangen, aber noch nicht abgeschlossen. Du machst einfach da weiter, wo du aufgehört hast:`
      : 'du hast ein paar Dinge angefangen, aber noch nicht abgeschlossen. Du machst einfach da weiter, wo du aufgehört hast:',
    '',
    ...vorgaenge.map((v) => (einer ? sichererLink(v.link) : `• ${sichererTitel(v.titel)}: ${sichererLink(v.link)}`)),
    '',
    zweite
      ? 'Das ist meine letzte Erinnerung dazu. Brauchst du nicht mehr? Dann ignorier die Mail einfach.'
      : 'Hängst du irgendwo fest? Antworte einfach auf diese Mail – wir helfen gern.',
  ];
  const fuss = ['', 'Viele Grüße', ABSENDER, '', '—',
    `Du bekommst diese Mail, weil du ${PRODUKT} etwas angefangen hast. Höchstens zwei Erinnerungen je Vorgang.`,
    `Keine weiteren Mails: ${abmeldeUrl}`, BETREIBER];
  return { betreff, text: [...zeilen, ...fuss].join('\n') };
}
