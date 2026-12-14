// Weg zum Ziel des Selfpublishbots (Marcel 14.12.2026): Ziel, Schritte, Preis genau am Schritt (Logik in ./weg.ts).
// Preise aus src/lib/pakete/preis.ts – nie doppelt pflegen. Stand nur aus Zählungen, nie Buchinhalte.
import type { WegKonfig } from './weg';
import { PAKETE } from './pakete/preis';

const eur = (c: number) => `${Math.round(c / 100)} €`;

export const BUCH_WEG: WegKonfig = {
  ziel: 'Dein Buch ist veröffentlicht – als E-Book, Hörbuch oder gedruckt',
  schritte: [
    { id: 'anlegen', titel: 'Buch anlegen', text: 'Ein Arbeitstitel genügt – Roman, Sachbuch oder eine Lebensgeschichte.', arten: ['buch'], tab: 'buecher' },
    { id: 'schreiben', titel: 'Erzählen & schreiben', text: 'Erzähl oder diktier – Bernd macht Kapitel daraus, deine Worte bleiben.', arten: ['kapitel'], tab: 'chat' },
    { id: 'einreichen', titel: 'Herkunft & einreichen', text: 'Herkunftssiegel prüfen und das Buch in die Bibliothek geben.', arten: ['eingereicht'], frage: 'Prüf die Herkunft meines Buchs und reich es ein.' },
    { id: 'veroeffentlichen', titel: 'Veröffentlichen', text: 'E-Book mit ISBN und Shops, Hörbuch mit KI-Stimme oder gedruckt im Buchhandel.', arten: ['paket'], tab: 'buecher', preis: `E-Book ${eur(PAKETE.ebook.cent)} · Hörbuch ${eur(PAKETE.hoerbuch.cent)} · Komplett ${eur(PAKETE.komplett.cent)}` },
  ],
};

export function buchArten(s: { buch: boolean; kapitel: boolean; eingereicht: boolean; paket: boolean }): string[] {
  return (Object.entries(s) as [string, boolean][]).filter(([, v]) => v).map(([k]) => k);
}
