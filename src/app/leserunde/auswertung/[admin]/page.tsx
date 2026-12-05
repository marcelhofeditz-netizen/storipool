import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { createServiceClient } from '@/lib/supabase';
import { kapitelListe, rundeAdmin } from '@/lib/leserunde/daten';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Auswertung Leserunde · Selfpublishbot', robots: { index: false, follow: false } };

type Fb = { id: number; kapitel_nr: number | null; name: string; art: string; zitat: string | null; sekunde: number | null; text: string | null; antworten: Record<string, string> | null; created_at: string };
const zeit = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const FRAGE: Record<string, string> = { gepackt: 'Gepackt?', abgeschaltet: 'Abgeschaltet bei', unklar: 'Unklar / zu viel' };

/** Auswertung für den Autor: alle Anmerkungen nach Kapitel */
export default async function Auswertung({ params }: { params: Promise<{ admin: string }> }) {
  const { admin } = await params;
  const db = createServiceClient();
  const runde = await rundeAdmin(admin, db);
  if (!runde) notFound();
  const kapitel = await kapitelListe(runde.id, db);
  const { data } = await db.from('spb_lr_feedback').select('*').eq('runde_id', runde.id).order('created_at');
  const fb = (data ?? []) as Fb[];
  const leser = Array.from(new Set(fb.map((f) => f.name)));
  const { count: offen } = await db.from('spb_lr_tts_jobs').select('id', { count: 'exact', head: true }).eq('runde_id', runde.id).neq('status', 'fertig');
  const gruppen: [string, Fb[]][] = [
    ['Zum ganzen Buch', fb.filter((f) => f.kapitel_nr === null)],
    ...kapitel.map((k) => [k.titel, fb.filter((f) => f.kapitel_nr === k.nr)] as [string, Fb[]]),
  ];

  return (
    <div className="lr">
      <div className="eyebrow">Auswertung · {runde.fassung}</div>
      <h1>{runde.titel}</h1>
      <p className="muted">
        {fb.length} Anmerkungen von {leser.length} {leser.length === 1 ? 'Person' : 'Personen'}{leser.length ? `: ${leser.join(', ')}` : ''}.
        {' '}Hörbuch: {kapitel.filter((k) => k.hat_audio).length} von {kapitel.length} Kapiteln fertig{offen ? ` (${offen} Teile in Arbeit)` : ''}.
      </p>
      <p className="muted">Leselink zum Teilen: <a href={`/leserunde/${runde.token}`}>/leserunde/{runde.token}</a></p>
      {gruppen.filter(([, l]) => l.length).map(([titel, liste]) => (
        <section key={titel} className="lr-ausw">
          <h2>{titel} <span className="muted">({liste.length})</span></h2>
          {liste.map((f) => (
            <div key={f.id} className="lr-fb">
              <div className="muted">{f.name} · {new Date(f.created_at).toLocaleDateString('de-DE')} · {f.art === 'stelle' ? 'Stelle' : f.art === 'hoeren' ? `Hörbuch ${zeit(f.sekunde ?? 0)}` : f.art === 'kapitel' ? 'Kapitelfragen' : 'Allgemein'}</div>
              {f.zitat && <blockquote>„{f.zitat}“</blockquote>}
              {f.text && <p>{f.text}</p>}
              {f.antworten && Object.entries(f.antworten).map(([k, v]) => <p key={k}><strong>{FRAGE[k] ?? k}:</strong> {v}</p>)}
            </div>
          ))}
        </section>
      ))}
      {!fb.length && <p>Noch keine Anmerkungen.</p>}
    </div>
  );
}
