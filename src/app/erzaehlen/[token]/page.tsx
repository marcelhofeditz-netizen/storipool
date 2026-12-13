import type { Metadata } from 'next';
import Erzaehlen from './erzaehlen';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Erzähl mir deine Geschichte · Selfpublishbot', robots: { index: false, follow: false } };

/** Oma-Modus: Erzählseite ohne Login – der Link ist der Schlüssel. */
export default async function ErzaehlenSeite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <Erzaehlen token={token} />;
}
