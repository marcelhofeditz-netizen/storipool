import type { Metadata } from 'next';
import Weiter from './weiter';

export const metadata: Metadata = { title: 'Übergabe · Selfpublishbot', robots: { index: false, follow: false } };

/** Übergabe von einem Geschwister-Bot (Marcel 13.12.2026). Der Inhalt steckt nur im #-Teil des Links. */
export default function WeiterPage() {
  return <Weiter />;
}
