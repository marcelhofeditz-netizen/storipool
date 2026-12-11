// Preis- und Tantiemenrechner. Rein rechnerisch, ohne Datenbank. Händler- und Druckwerte sind Schätzungen
// (Stand 12/2026) und in der Oberfläche als solche gekennzeichnet.
export const BUCH_UST = 0.07;
export const AUTOR_ANTEIL = 0.7; // 70 % von dem, was nach Händler bzw. Druck bei uns ankommt
export const ANNAHMEN = {
  ebook_haendler_auszahlung: 0.6, // Anteil vom Nettopreis, den große E-Book-Händler über den Vertrieb auszahlen (Schätzung)
  print_haendler_auszahlung: 0.5, // Anteil vom Nettopreis nach Buchhandelsrabatt (Schätzung)
  druck_grund_cent: 300, // Druckkosten Taschenbuch: Grundpreis (Schätzung)
  druck_je_seite_cent: 1.5, // Druckkosten je Seite s/w (Schätzung)
};

export interface Kanal { kanal: string; preis_cent: number; netto_cent: number; fuer_dich_cent: number; hinweis?: string }

const netto = (brutto: number) => Math.round(brutto / (1 + BUCH_UST));

export function druckkostenCent(seiten: number): number {
  return Math.round(ANNAHMEN.druck_grund_cent + ANNAHMEN.druck_je_seite_cent * Math.max(0, seiten));
}

export function tantiemen(e: { ebook_cent: number; print_cent?: number; seiten?: number }): Kanal[] {
  if (!Number.isFinite(e.ebook_cent) || e.ebook_cent < 0) throw new Error('Ungültiger Preis');
  const n = netto(e.ebook_cent);
  const out: Kanal[] = [
    { kanal: 'Regal (Selfpublishbot)', preis_cent: e.ebook_cent, netto_cent: n, fuer_dich_cent: Math.round(n * AUTOR_ANTEIL) },
    { kanal: 'E-Book-Händler (Kindle, Apple, Tolino)', preis_cent: e.ebook_cent, netto_cent: n, fuer_dich_cent: Math.round(n * ANNAHMEN.ebook_haendler_auszahlung * AUTOR_ANTEIL), hinweis: 'Schätzung – die Händler zahlen je nach Preis unterschiedlich aus' },
  ];
  if (e.print_cent && e.seiten) {
    const pn = netto(e.print_cent);
    const rest = pn * ANNAHMEN.print_haendler_auszahlung - druckkostenCent(e.seiten);
    out.push({ kanal: 'Taschenbuch im Buchhandel', preis_cent: e.print_cent, netto_cent: pn, fuer_dich_cent: Math.max(0, Math.round(rest * AUTOR_ANTEIL)),
      hinweis: rest <= 0 ? 'Preis deckt Druck und Handel nicht – bitte höher ansetzen' : 'Schätzung inkl. Druckkosten und Buchhandelsrabatt' });
  }
  return out;
}

/** Normseiten → grobe Buchseiten A5 (ca. 1.200 Zeichen je gedruckte Seite) */
export const buchseiten = (zeichen: number) => Math.max(32, Math.ceil(zeichen / 1200));
