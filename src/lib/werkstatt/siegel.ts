// Siegel „Eigene Worte · KI als Hilfsmittel“: nur für Werkstatt-Bücher im Verlagsmodus,
// wenn jeder Abschnitt bewusst freigegeben ist. Kein Zertifikat, sondern die dokumentierte Entstehung.

export const EIGENE_WORTE = 'eigene_worte';

export interface WerkstattStand { abschnitte: number; freigegeben: number }

export function werkstattSiegel(buch: { werkstatt: boolean; verlagsmodus: boolean }, stand: WerkstattStand) {
  if (!buch.werkstatt || !buch.verlagsmodus) return { siegel: null, offen: null, hinweis: 'Nur für Bücher der Autorenwerkstatt im Verlagsmodus.' };
  const offen = Math.max(0, stand.abschnitte - stand.freigegeben);
  if (stand.abschnitte > 0 && offen === 0) return { siegel: EIGENE_WORTE, offen: 0, hinweis: 'Alle Abschnitte freigegeben – Siegel „Eigene Worte · KI als Hilfsmittel“.' };
  return { siegel: null, offen, hinweis: `Noch ${offen} von ${stand.abschnitte} Abschnitten nicht freigegeben.` };
}
