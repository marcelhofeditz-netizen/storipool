import type { Metadata } from 'next';
import Hochladen from './hochladen';

export const metadata: Metadata = { title: 'Hörbücher hochladen', robots: { index: false, follow: false } };

export default async function Page({ params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  return <Hochladen schluessel={key} />;
}
