import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { cookieNutzer } from '@/lib/web-nutzer';
import { istAdmin } from '@/lib/admin';
import { partnerFuerEmail } from '@/lib/partnerbereich-dienst';
import { manuskript } from '@/lib/verlage-dienst';
import { BOT } from '@/lib/partner-config';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: `Manuskript · ${BOT.name}`, robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const st = {
  box: { maxWidth: 760, margin: '0 auto', padding: '20px 16px 48px', fontFamily: 'Inter, system-ui, sans-serif', color: '#111', lineHeight: 1.6 } as const,
  karte: { border: '1px solid #e6e6e6', borderRadius: 14, padding: 16, margin: '14px 0' } as const,
  klein: { fontSize: 13, color: '#666' } as const,
};

/** Exposé + Leseprobe für freigeschaltete Verlage/Agenturen (und Admin). Nur aktive Freigaben, nur mit Einwilligung des Autors. */
export default async function Manuskript({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<SP> }) {
  const { id } = await params;
  const n = await cookieNutzer();
  if (!n) redirect(`/login?next=${encodeURIComponent(`/partner/manuskript/${id}`)}`);
  const admin = istAdmin(n.email);
  const eigene = (await partnerFuerEmail(n.email)).filter((p) => p.aktiv);
  if (!admin && !eigene.length) redirect('/partner');
  const m = await manuskript(id);
  if (!m) notFound();
  const sp = await searchParams;
  const ok = sp.ok === '1';
  const fehler = typeof sp.fehler === 'string' ? sp.fehler : null;
  return (
    <main style={st.box}>
      <p style={{ ...st.klein, margin: 0 }}><a href="/partner">← Partnerbereich</a></p>
      <h1 style={{ fontSize: 28, margin: '8px 0 2px' }}>{m.titel}</h1>
      <p style={{ margin: 0 }}>{m.autor}{m.genre ? ` · ${m.genre}` : ''} · {m.kapitel_anzahl} Kapitel · rund {m.woerter_gesamt.toLocaleString('de-DE')} Wörter{m.siegel ? ` · Herkunftssiegel: ${m.siegel.replace(/_/g, ' ')}` : ''}</p>
      {ok && <p style={{ background: '#e8fbf1', padding: 10, borderRadius: 8 }}>Gesendet – der Autor bekommt deine Nachricht per Mail und meldet sich direkt bei dir, wenn er möchte.</p>}
      {fehler && <p style={{ background: '#fdecea', padding: 10, borderRadius: 8 }}>{fehler}</p>}
      <section style={st.karte}><h2 style={{ fontSize: 18, marginTop: 0 }}>Exposé</h2><div style={{ whiteSpace: 'pre-wrap' }}>{m.expose}</div></section>
      {m.leseprobe.map((k) => (
        <section key={k.nr} style={st.karte}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Leseprobe – Kapitel {k.nr}{k.titel ? `: ${k.titel}` : ''}</h2>
          <div style={{ whiteSpace: 'pre-wrap', fontFamily: 'Georgia, serif', fontSize: 16 }}>{k.text}</div>
        </section>
      ))}
      {eigene.length > 0 && !ok && (
        <form method="post" action="/api/partner/interesse" style={st.karte}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Interesse melden</h2>
          <input type="hidden" name="freigabe_id" value={m.id} /><input type="hidden" name="partner_id" value={eigene[0].id} />
          <textarea name="nachricht" required minLength={20} maxLength={1500} rows={5} placeholder="Ein paar Sätze an den Autor: was dich anspricht, was du dir als Nächstes wünschst (z. B. vollständiges Manuskript)." style={{ display: 'block', width: '100%', padding: 10, borderRadius: 8, border: '1px solid #ccc', font: 'inherit', boxSizing: 'border-box' }} />
          <p style={st.klein}>Der Autor bekommt deine Nachricht mit deinem Namen, deiner Firma und deiner E-Mail-Adresse und antwortet direkt dir.</p>
          <button style={{ padding: '10px 18px', borderRadius: 999, border: 0, background: '#111', color: '#fff', font: 'inherit', cursor: 'pointer' }}>Nachricht an den Autor senden</button>
        </form>
      )}
      <p style={st.klein}>Vertraulich: Exposé und Leseprobe hat der Autor nur für freigeschaltete Verlage und Agenturen freigegeben. Bitte nicht weitergeben. Die Rechte liegen beim Autor.</p>
    </main>
  );
}
