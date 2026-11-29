// Geschenkbuch-Preise (inkl. 7 % USt. und Versand innerhalb Deutschlands) – Quelle für Website, Connector und Checkout.
export const GESCHENKBUCH = { einzeln_cent: 4900, ab5_cent: 3900, max_menge: 50, laender: ['DE'] as const };

export function preisJeExemplar(menge: number): number {
  return menge >= 5 ? GESCHENKBUCH.ab5_cent : GESCHENKBUCH.einzeln_cent;
}
export function gesamtCent(menge: number): number {
  if (!Number.isInteger(menge) || menge < 1 || menge > GESCHENKBUCH.max_menge) throw new Error(`Menge 1 bis ${GESCHENKBUCH.max_menge}`);
  return preisJeExemplar(menge) * menge;
}
export const euro = (cent: number) => `${(cent / 100).toFixed(2).replace('.', ',')} €`;
