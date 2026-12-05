import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { kapitelListe, rundeLaden } from '@/lib/leserunde/daten';
import Leserunde from './leserunde';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Leserunde · Selfpublishbot', robots: { index: false, follow: false } };

export default async function LeserundePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const runde = await rundeLaden(token);
  if (!runde) notFound();
  const kapitel = await kapitelListe(runde.id);
  return (
    <Leserunde
      token={token}
      runde={{ titel: runde.titel, untertitel: runde.untertitel, autor: runde.autor, fassung: runde.fassung, hinweis: runde.hinweis }}
      kapitel={kapitel}
    />
  );
}
