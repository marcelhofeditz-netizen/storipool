import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cookieNutzer } from '@/lib/web-nutzer';
import { paketeAktiv } from '@/lib/pakete/preis';
import { SCHAUFENSTER_EMAIL, istSchaufenster, schaufensterDaten } from '@/lib/schaufenster';
import { transkriptionAktiv } from '@/lib/werkstatt/arbeit';
import WebApp from './web-app';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Selfpublishbot', robots: { index: false, follow: false } };

/** Web-App: gleiche Funktionen wie die App (Schreiben · Meine Bücher · Konto). Mit Login – oder als Schaufenster
 *  (?schaufenster=1) ohne Login mit einem Beispielbuch; dort ist nur Schauen und der anonyme Chat möglich. */
export default async function AppPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const u = await cookieNutzer();
  if (u) return <WebApp email={u.email} />;
  if (istSchaufenster(sp.schaufenster)) return <WebApp email={SCHAUFENSTER_EMAIL} schaufenster={schaufensterDaten({ paketeAktiv: paketeAktiv(), transkription: transkriptionAktiv() })} />;
  // gast=1: Wer ohne Konto hierher tippt („Buch starten“), bekommt dort auch den Weg in den Chat ohne Anmeldung
  // bereich=buecher: „Jetzt buchen“ auf der Preisseite – nach dem Code direkt zu „Meine Bücher“ (ein #-Anker ginge beim Anmelden verloren)
  if (sp.bereich === 'buecher') redirect(`/login?next=${encodeURIComponent('/app?bereich=buecher')}&gast=1`);
  redirect('/login?next=/app&gast=1');
}
