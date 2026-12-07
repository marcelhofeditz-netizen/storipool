// Partnerbereich (aus der Bot-Vorlage übernommen, 07.12.2026): Verlage und Literaturagenturen beim Selfpublishbot.
// Sie melden sich selbst an, beschreiben Programm und Suchprofil; sichtbar/aktiv erst nach Prüfung durch das Team.
import { SELFPUBLISHBOT_ORIGIN } from './info';

export const UEBERGABE_ARTEN = {
  verlag: { titel: 'Verlag', erlaubnis: 'Handelsregistereintrag bzw. Gewerbeanmeldung' },
  agentur: { titel: 'Literaturagentur', erlaubnis: 'Gewerbeanmeldung' },
} as const;
export type UebergabeArt = keyof typeof UEBERGABE_ARTEN;
export type PartnerArt = UebergabeArt;
export const PARTNER_ARTEN = Object.keys(UEBERGABE_ARTEN) as [PartnerArt, ...PartnerArt[]];
export const TEAM_FIRMA = 'Team Selfpublishbot';

export const BOT = {
  slug: 'selfpublishbot',
  name: 'Selfpublishbot',
  origin: SELFPUBLISHBOT_ORIGIN,
  betreiber: 'Dr. Hofeditz Real Estate GmbH, Am Klein Flottbeker Bahnhof 55, 22609 Hamburg',
  akzent: '#c0841a',
  mailVon: 'Selfpublishbot <login@offmarketpool.de>',
  partnerArten: UEBERGABE_ARTEN,
} as const;
