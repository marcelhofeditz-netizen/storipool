import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase';
import { safeNext } from '@/lib/redirect';
import { ADRESSE, CLAUDE_LINK, NAME, TITEL } from '@/lib/verbinden';
import { verbundeneKi } from '@/lib/verbinden-dienst';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: `${TITEL} · ${NAME}`, robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;

/** Ein Klick zum Connector – nach der Anmeldung, aus Mails und von der Website. Funktioniert auch ohne Anmeldung. */
export default async function VerbindenPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const next = safeNext((Array.isArray(sp.next) ? sp.next[0] : sp.next) ?? '/app');
  const { data: { user } } = await (await createClient()).auth.getUser();
  const ki = user ? await verbundeneKi(user.id).catch(() => [] as string[]) : [];
  return (
    <>
      <div className="eyebrow">{user ? 'Du bist angemeldet' : 'KI verbinden'}</div>
      <h1>{TITEL}</h1>
      {ki.length ? <p className="ok">Schon verbunden ✓ ({ki.map((k) => (k === 'claude' ? 'Claude' : 'ChatGPT')).join(', ')})</p> : null}
      <p>Frag ganz normal in deinem Chat – {NAME} arbeitet im Hintergrund mit. Deine Ergebnisse landen in deinem Konto.</p>
      <div className="row"><a className="btn solid" href={CLAUDE_LINK} target="_blank" rel="noopener">Mit Claude verbinden</a><a className="btn" href="/connector">Mit ChatGPT verbinden</a></div>
      <p className="muted"><strong>Claude:</strong> Name und Adresse sind schon ausgefüllt – nur noch „Hinzufügen“, dann „Verbinden“ und den Zugriff erlauben. Im kostenlosen Claude-Tarif geht ein eigener Connector, in den bezahlten mehrere.</p>
      <p className="muted"><strong>ChatGPT:</strong> Geht mit einem bezahlten Tarif am Computer, die Anleitung zeigt jeden Schritt.</p>
      <details>
        <summary className="muted" style={{ cursor: 'pointer' }}>Der Claude-Link klappt nicht?</summary>
        <p className="muted">Diese Adresse in Claude unter Connectors von Hand einfügen: <code style={{ overflowWrap: 'anywhere' }}>{ADRESSE}</code></p>
      </details>
      <p style={{ marginTop: 28 }}><a href={next}>{user ? `Später – weiter zum ${NAME}` : `Weiter zum ${NAME}`}</a></p>
    </>
  );
}
