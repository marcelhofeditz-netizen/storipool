'use client';
// Oma-Modus in „Meine Bücher“: Erzähl-Links verschicken, Stand sehen, Kapitel aus Erzählungen schreiben lassen.
import { useCallback, useEffect, useState } from 'react';

type Einladung = { id: string; name: string; rolle: 'erzaehler' | 'familie'; anrede: 'du' | 'sie'; aktiv: boolean; url: string; zuletzt: string | null };
type Stand = { einladungen: Einladung[]; antworten: number; offen_fuer_kapitel: number; woerter: number; erzaehlungen: { von: string; antwort: string; created_at: string }[] };

const post = async (body: unknown) => {
  const r = await fetch('/api/web/erzaehlen', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify(body) });
  const j = await r.json(); if (!r.ok) throw new Error(j.error); return j;
};

export function teilenText(e: Pick<Einladung, 'name' | 'rolle' | 'anrede' | 'url'>) {
  if (e.rolle === 'familie') return `Wir schreiben gerade ein Buch über unser Familienleben – magst du eine Erinnerung beisteuern? Einfach den Link öffnen und erzählen, ganz ohne Anmeldung: ${e.url}`;
  return e.anrede === 'sie'
    ? `Guten Tag, ${e.name}! Wir möchten Ihre Geschichte für die Familie festhalten. Öffnen Sie einfach diesen Link, drücken Sie auf den großen Knopf und erzählen Sie – Bernd stellt die Fragen: ${e.url}`
    : `Hallo ${e.name}, wir möchten deine Geschichte für die ganze Familie festhalten. Öffne einfach diesen Link, drück auf den großen Knopf und erzähl – Bernd stellt die Fragen: ${e.url}`;
}

function EinladungZeile({ e, onAus }: { e: Einladung; onAus?: () => void }) {
  return (
    <div className="fbzeile">
      <div>{e.rolle === 'familie' ? `Familie (${e.name})` : e.name}<small>{e.rolle === 'familie' ? 'Für Erinnerungen von Kindern, Enkeln, Freunden' : 'Erzählt die Geschichte'}{e.zuletzt ? ` · zuletzt ${new Date(e.zuletzt).toLocaleDateString('de-DE')}` : ' · noch nicht geöffnet'}{!e.aktiv ? ' · gesperrt' : ''}</small></div>
      <div className="n" style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        <a className="fbbtn" href={`https://wa.me/?text=${encodeURIComponent(teilenText(e))}`} target="_blank" rel="noopener">WhatsApp</a>
        <button className="fbbtn ghost" onClick={() => navigator.clipboard?.writeText(e.url)}>Link kopieren</button>
        <a className="fbbtn ghost" href={e.url} target="_blank" rel="noopener">Öffnen</a>
        {onAus && e.aktiv && <button className="fbbtn ghost" onClick={onAus} title="Link sperren">Sperren</button>}
      </div>
    </div>
  );
}

/** Im aufgeklappten Buch */
export function ErzaehlPanel({ buchId, onKapitel }: { buchId: string; onKapitel?: () => void }) {
  const [s, setS] = useState<Stand | null>(null);
  const [name, setName] = useState('');
  const [anrede, setAnrede] = useState<'du' | 'sie'>('du');
  const [laeuft, setLaeuft] = useState('');
  const [msg, setMsg] = useState('');
  const laden = useCallback(async () => {
    const r = await fetch(`/api/web/erzaehlen?buch=${encodeURIComponent(buchId)}`, { credentials: 'same-origin' });
    if (r.ok) setS(await r.json());
  }, [buchId]);
  useEffect(() => { void laden(); }, [laden]);

  async function tun(was: string, body: Record<string, unknown>) {
    setLaeuft(was); setMsg('');
    try { const j = await post(body); if (was === 'kapitel') { setMsg(`Kapitel ${j.nr} „${j.titel}“ geschrieben – aus ${j.aus_erzaehlungen} Erzählungen, in den eigenen Worten.`); onKapitel?.(); } setName(''); await laden(); }
    catch (e) { setMsg(e instanceof Error ? e.message : 'Fehler'); } finally { setLaeuft(''); }
  }

  return (
    <div style={{ marginTop: 18 }}>
      <h2>Erzählen lassen</h2>
      <p>Schick Oma, Opa oder der Familie einen Link: öffnen, auf den großen Knopf drücken, erzählen. Bernd liest die Fragen vor und fragt nach. Alles landet als Diktat in diesem Buch.</p>
      {s?.einladungen.map((e) => <EinladungZeile key={e.id} e={e} onAus={() => tun('link', { aktion: 'link', link_id: e.id, aktiv: false })} />)}
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', margin: '10px 0' }}>
        <input placeholder="Wer erzählt? z. B. Opa Heinz" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} style={{ flex: '1 1 200px' }} />
        <select value={anrede} onChange={(e) => setAnrede(e.target.value as 'du' | 'sie')}><option value="du">du</option><option value="sie">Sie</option></select>
        <button className="fbbtn ghost" disabled={!name.trim() || !!laeuft} onClick={() => tun('einladen', { aktion: 'einladen', buch_id: buchId, name, anrede, rolle: 'erzaehler' })}>Einladen</button>
        <button className="fbbtn ghost" disabled={!!laeuft} onClick={() => tun('einladen', { aktion: 'einladen', buch_id: buchId, name: 'Familie', rolle: 'familie', anrede: 'du' })}>Familien-Link</button>
      </div>
      {s && s.antworten > 0 && (
        <>
          <p>{s.antworten} Antworten · {s.woerter.toLocaleString('de-DE')} Wörter erzählt{s.offen_fuer_kapitel ? ` · ${s.offen_fuer_kapitel} neu` : ''}</p>
          {s.erzaehlungen.slice(-3).map((x, i) => <div className="fbzeile" key={i}><div>{x.von}<small>„{x.antwort}“</small></div><div className="n">{new Date(x.created_at).toLocaleDateString('de-DE')}</div></div>)}
          <button className="fbbtn" disabled={!s.offen_fuer_kapitel || !!laeuft} onClick={() => tun('kapitel', { aktion: 'kapitel', buch_id: buchId })}>{laeuft === 'kapitel' ? 'Bernd schreibt … (bis 2 Min.)' : 'Kapitel aus den Erzählungen schreiben'}</button>
        </>
      )}
      {msg && <div className="fbhin" style={{ marginTop: 10 }}>{msg}</div>}
    </div>
  );
}

/** Unter der Bücherliste: neues Lebensbuch für jemand anderen */
export function LebensbuchStarten({ onFertig }: { onFertig: () => void }) {
  const [offen, setOffen] = useState(false);
  const [name, setName] = useState('');
  const [anrede, setAnrede] = useState<'du' | 'sie'>('du');
  const [laeuft, setLaeuft] = useState(false);
  const [fehler, setFehler] = useState('');
  const [neu, setNeu] = useState<{ titel: string; erzaehler: Einladung; familie: Einladung } | null>(null);
  if (!offen) return <button className="fbbtn ghost" onClick={() => setOffen(true)}>Lebensgeschichte von Oma, Opa …</button>;
  return (
    <div className="fbhin" style={{ marginTop: 12 }}>
      {!neu ? <>
        <b>Wessen Geschichte soll erzählt werden?</b>
        <p style={{ margin: '6px 0 10px' }}>Wir legen das Buch an und machen zwei Links: einen für die Person selbst und einen für die Familie.</p>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <input placeholder="z. B. Oma Hilde" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} style={{ flex: '1 1 200px' }} />
          <select value={anrede} onChange={(e) => setAnrede(e.target.value as 'du' | 'sie')}><option value="du">Bernd duzt</option><option value="sie">Bernd siezt</option></select>
          <button className="fbbtn" disabled={!name.trim() || laeuft} onClick={async () => {
            setLaeuft(true); setFehler('');
            try { setNeu(await post({ aktion: 'lebensbuch', name, anrede })); onFertig(); } catch (e) { setFehler(e instanceof Error ? e.message : 'Fehler'); } finally { setLaeuft(false); }
          }}>{laeuft ? '…' : 'Anlegen'}</button>
        </div>
        {fehler && <p style={{ color: '#c00' }}>{fehler}</p>}
      </> : <>
        <b>„{neu.titel}“ ist angelegt.</b>
        <p style={{ margin: '6px 0 10px' }}>Jetzt den ersten Link an {neu.erzaehler.name} schicken – am besten beim nächsten Besuch gemeinsam öffnen.</p>
        <EinladungZeile e={neu.erzaehler} />
        <EinladungZeile e={neu.familie} />
      </>}
    </div>
  );
}
