// Publishing-Pakete und Lektorat – eine Quelle für Web-App, Preisseite und Checkout. Endpreise inkl. 19 % MwSt.
export type Paket = 'ebook' | 'hoerbuch' | 'komplett';
export type Lektorat = 'korrektorat' | 'lektorat' | 'uebersetzung';
export type Produkt = Paket | Lektorat;

export const PAKETE: Record<Paket, { name: string; cent: number; stufe: number; beschreibung: string }> = {
  ebook: { name: 'E-Book', cent: 2900, stufe: 1, beschreibung: 'Eigene ISBN, EPUB und PDF, Regal mit Siegel, Listung bei Kindle, Apple Books und Tolino' },
  hoerbuch: { name: 'Hörbuch', cent: 7900, stufe: 2, beschreibung: 'Alles aus E-Book plus komplettes Hörbuch mit KI-Stimme, Kapitelmarken, MP3' },
  komplett: { name: 'Komplett', cent: 19900, stufe: 3, beschreibung: 'Alles aus Hörbuch plus Taschenbuch und Hardcover im Buchhandel, ein Hardcover für dich, menschliche Durchsicht' },
};

/** Menschliches Lektorat über Partner-Lektor:innen und Übersetzung, Preis je Normseite (1.500 Zeichen inkl. Leerzeichen). */
export const LEKTORAT: Record<Lektorat, { name: string; cent_je_seite: number; beschreibung: string }> = {
  korrektorat: { name: 'Korrektorat', cent_je_seite: 290, beschreibung: 'Rechtschreibung, Grammatik, Zeichensetzung – durch einen Menschen' },
  lektorat: { name: 'Lektorat', cent_je_seite: 590, beschreibung: 'Stil, Verständlichkeit, Logik und Spannungsbogen – mit Anmerkungen am Rand, inkl. Korrektorat' },
  uebersetzung: { name: 'Übersetzung', cent_je_seite: 190, beschreibung: 'KI-Übersetzung deines Buchs, von einem Menschen gegengelesen – als eigene Ausgabe mit eigener ISBN' },
};
export const SPRACHEN: Record<string, string> = { en: 'Englisch', es: 'Spanisch', fr: 'Französisch', it: 'Italienisch', nl: 'Niederländisch', pl: 'Polnisch' };
export const LEKTORAT_MIN_CENT = 4900;
export const NORMSEITE_ZEICHEN = 1500;
export const MAX_NORMSEITEN = 1000;

/** Schalter: Bestellen erst, wenn Marcel freigibt (Env SPB_PAKETE_AKTIV=1) und Stripe eingerichtet ist. */
export const paketeAktiv = () => process.env.SPB_PAKETE_AKTIV === '1' && !!process.env.STRIPE_SECRET_KEY;

export const normseiten = (zeichen: number) => Math.max(1, Math.ceil(Math.max(0, zeichen) / NORMSEITE_ZEICHEN));

export function lektoratCent(art: Lektorat, seiten: number): number {
  if (!Number.isInteger(seiten) || seiten < 1) throw new Error('Das Buch hat noch keinen Text.');
  if (seiten > MAX_NORMSEITEN) throw new Error(`Mehr als ${MAX_NORMSEITEN} Normseiten – bitte schreib uns, dann machen wir ein Angebot.`);
  return Math.max(LEKTORAT_MIN_CENT, LEKTORAT[art].cent_je_seite * seiten);
}

/** Upgrade: Wer schon ein kleineres Paket bezahlt hat, zahlt nur die Differenz. Gleiches oder größeres Paket → null. */
export function paketCent(paket: Paket, bezahlt: Paket[]): { cent: number; angerechnet: number } | null {
  const hoechstes = bezahlt.reduce<Paket | null>((m, p) => (!m || PAKETE[p].stufe > PAKETE[m].stufe ? p : m), null);
  if (hoechstes && PAKETE[hoechstes].stufe >= PAKETE[paket].stufe) return null;
  const angerechnet = hoechstes ? PAKETE[hoechstes].cent : 0;
  return { cent: PAKETE[paket].cent - angerechnet, angerechnet };
}

export const istPaket = (p: string): p is Paket => p in PAKETE;
export const istLektorat = (p: string): p is Lektorat => p in LEKTORAT;
