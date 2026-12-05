'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import type { KapitelKurz } from '@/lib/leserunde/daten';

type RundeInfo = { titel: string; untertitel: string | null; autor: string | null; fassung: string; hinweis: string | null };
type Hoerbuch = { start: number; ende: number; genau: boolean; teile: { url: string; start: number; dauer: number }[] };
type Kapitel = { nr: number; titel: string; teil: string | null; absaetze: string[]; audio: string | null; hoerbuch?: Hoerbuch | null };

/** Durchgehendes Hörbuch aus mehreren Dateien: startet am Kapitelanfang und läuft über Dateigrenzen weiter. */
function HoerbuchPlayer({ hb, onStelle }: { hb: Hoerbuch; onStelle: (sekImKapitel: number) => void }) {
  const ref = useRef<HTMLAudioElement>(null);
  const teilFuer = (sek: number) => Math.max(0, hb.teile.findIndex((t) => sek >= t.start && sek < t.start + t.dauer));
  const [teil, setTeil] = useState(() => teilFuer(hb.start));
  const sprung = useRef<number | null>(hb.start - hb.teile[teilFuer(hb.start)].start);
  const global = () => hb.teile[teil].start + (ref.current?.currentTime ?? 0);
  return (
    <div className="lr-audio">
      <audio
        ref={ref}
        controls
        preload="metadata"
        src={hb.teile[teil].url}
        onLoadedMetadata={() => {
          const a = ref.current;
          if (a && sprung.current !== null) { a.currentTime = sprung.current; sprung.current = null; }
        }}
        onEnded={() => {
          if (teil < hb.teile.length - 1) {
            sprung.current = 0;
            setTeil(teil + 1);
            setTimeout(() => ref.current?.play().catch(() => {}), 50);
          }
        }}
      />
      <button className="btn" onClick={() => { ref.current?.pause(); onStelle(Math.max(0, global() - hb.start)); }}>Hier stört was</button>
      <p className="muted lr-audio-hinweis">
        Startet am Anfang dieses Kapitels{hb.genau ? '' : ' (ungefähr)'} und läuft danach einfach weiter.
      </p>
    </div>
  );
}
type Entwurf = { art: 'stelle' | 'hoeren' | 'allgemein'; zitat?: string; sekunde?: number } | null;

const speicher = {
  get(k: string) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* privat */ } },
};

const zeit = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

const FRAGEN: [string, string][] = [
  ['gepackt', 'Hat dich das Kapitel gepackt? Warum (nicht)?'],
  ['abgeschaltet', 'Wo hast du abgeschaltet oder überflogen?'],
  ['unklar', 'Was war unklar, unglaubwürdig oder zu viel?'],
];

export default function Leserunde({ token, runde, kapitel }: { token: string; runde: RundeInfo; kapitel: KapitelKurz[] }) {
  const [name, setName] = useState('');
  const [nameEingabe, setNameEingabe] = useState('');
  const [aktiv, setAktiv] = useState<number | null>(null);
  const [kap, setKap] = useState<Kapitel | null>(null);
  const [laden, setLaden] = useState(false);
  const [auswahl, setAuswahl] = useState('');
  const [entwurf, setEntwurf] = useState<Entwurf>(null);
  const [notiz, setNotiz] = useState('');
  const [antworten, setAntworten] = useState<Record<string, string>>({});
  const [meldung, setMeldung] = useState('');
  const [gelesen, setGelesen] = useState<number[]>([]);
  const audioRef = useRef<HTMLAudioElement>(null);
  const textRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setName(speicher.get('lr_name') ?? '');
    try { setGelesen(JSON.parse(speicher.get(`lr_gelesen_${token}`) ?? '[]')); } catch { /* leer */ }
    const h = Number(location.hash.replace('#k', ''));
    if (location.hash.startsWith('#k') && Number.isInteger(h)) setAktiv(h);
  }, [token]);

  useEffect(() => {
    if (aktiv === null) { setKap(null); return; }
    let ab = false;
    setLaden(true); setKap(null); setAntworten({}); setAuswahl('');
    fetch(`/api/leserunde/${token}?kapitel=${aktiv}`)
      .then((r) => r.json())
      .then((d) => { if (!ab) { setKap(d.error ? null : d); window.scrollTo(0, 0); } })
      .finally(() => !ab && setLaden(false));
    history.replaceState(null, '', `#k${aktiv}`);
    return () => { ab = true; };
  }, [aktiv, token]);

  // Markierten Text im Kapitel erkennen
  useEffect(() => {
    const pruefen = () => {
      const sel = window.getSelection();
      const t = sel?.toString().trim() ?? '';
      if (t && textRef.current && sel?.anchorNode && textRef.current.contains(sel.anchorNode)) setAuswahl(t.slice(0, 600));
      else if (!t) setAuswahl('');
    };
    document.addEventListener('selectionchange', pruefen);
    return () => document.removeEventListener('selectionchange', pruefen);
  }, []);

  const senden = useCallback(async (body: Record<string, unknown>) => {
    setMeldung('');
    const r = await fetch(`/api/leserunde/${token}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, ...body }) });
    const d = await r.json().catch(() => ({}));
    if (!r.ok) { setMeldung(d.error ?? 'Das hat nicht geklappt.'); return false; }
    setMeldung('Danke, ist angekommen.');
    setTimeout(() => setMeldung(''), 2500);
    return true;
  }, [name, token]);

  const entwurfSenden = async () => {
    if (!entwurf || !notiz.trim()) return;
    const ok = await senden({ art: entwurf.art, kapitel: entwurf.art === 'allgemein' ? null : aktiv, zitat: entwurf.zitat, sekunde: entwurf.sekunde, text: notiz });
    if (ok) { setEntwurf(null); setNotiz(''); window.getSelection()?.removeAllRanges(); setAuswahl(''); }
  };

  const fragenSenden = async () => {
    if (aktiv === null) return;
    const ok = await senden({ art: 'kapitel', kapitel: aktiv, antworten });
    if (ok) {
      const neu = Array.from(new Set([...gelesen, aktiv]));
      setGelesen(neu); speicher.set(`lr_gelesen_${token}`, JSON.stringify(neu));
      setAntworten({});
    }
  };

  if (!name) {
    return (
      <div className="lr">
        <div className="eyebrow">Leserunde · {runde.fassung}</div>
        <h1>{runde.titel}</h1>
        {runde.untertitel && <p className="lr-unter">{runde.untertitel}</p>}
        {runde.hinweis && <p>{runde.hinweis}</p>}
        <p className="muted">Damit der Autor weiß, von wem die Anmerkungen kommen: Wie heißt du? Der Name wird nur hier in der Leserunde verwendet.</p>
        <input className="lr-input" placeholder="Vorname" value={nameEingabe} onChange={(e) => setNameEingabe(e.target.value)} maxLength={60} />
        <button className="btn solid" disabled={!nameEingabe.trim()} onClick={() => { const n = nameEingabe.trim(); setName(n); speicher.set('lr_name', n); }}>Los geht’s</button>
      </div>
    );
  }

  const idx = kapitel.findIndex((k) => k.nr === aktiv);

  return (
    <div className="lr">
      {aktiv === null ? (
        <>
          <div className="eyebrow">Leserunde · {runde.fassung}</div>
          <h1>{runde.titel}</h1>
          {runde.untertitel && <p className="lr-unter">{runde.untertitel}</p>}
          {runde.autor && <p className="muted">{runde.autor}</p>}
          <div className="ok lr-anleitung">
            <strong>So gibst du Feedback, {name}:</strong>
            <ul>
              <li>Beim Lesen: Stelle markieren → „Stelle anmerken“.</li>
              <li>Beim Hören: „Hier stört was“ tippen – die Stelle im Hörbuch wird mitgespeichert.</li>
              <li>Am Kapitelende: drei kurze Fragen.</li>
            </ul>
            Ehrlich ist hilfreicher als nett.
          </div>
          {kapitel.map((k, i) => (
            <div key={k.nr}>
              {k.teil && k.teil !== kapitel[i - 1]?.teil && <div className="lr-teil">{k.teil}</div>}
              <button className="card lr-kap" onClick={() => setAktiv(k.nr)}>
                <span>{k.titel}</span>
                <span className="muted">{gelesen.includes(k.nr) ? '✓ ' : ''}{k.hat_audio ? '🎧' : ''}</span>
              </button>
            </div>
          ))}
          <div className="row">
            <button className="btn" onClick={() => setEntwurf({ art: 'allgemein' })}>Allgemeines Feedback zum Buch</button>
          </div>
        </>
      ) : (
        <>
          <button className="lr-zurueck" onClick={() => setAktiv(null)}>← Alle Kapitel</button>
          {laden && <p className="muted">Lädt …</p>}
          {kap && (
            <>
              {kap.teil && <div className="eyebrow">{kap.teil}</div>}
              <h1>{kap.titel}</h1>
              {kap.hoerbuch ? (
                <HoerbuchPlayer key={kap.nr} hb={kap.hoerbuch} onStelle={(sek) => setEntwurf({ art: 'hoeren', sekunde: sek })} />
              ) : kap.audio ? (
                <div className="lr-audio">
                  <audio ref={audioRef} controls preload="none" src={kap.audio} />
                  <button className="btn" onClick={() => {
                    const a = audioRef.current;
                    const s = a?.currentTime ?? 0;
                    a?.pause();
                    setEntwurf({ art: 'hoeren', sekunde: s });
                  }}>Hier stört was</button>
                </div>
              ) : (
                <p className="muted">Das Hörbuch zu diesem Kapitel kommt noch.</p>
              )}
              <div className="lr-text" ref={textRef}>
                {kap.absaetze.map((a, i) => (a.startsWith('## ') ? <h3 key={i}>{a.slice(3)}</h3> : a === '* * *' ? <p key={i} className="lr-trenner">* * *</p> : <p key={i}>{a}</p>))}
              </div>
              <div className="lr-fragen">
                <div className="eyebrow">Am Ende des Kapitels</div>
                {FRAGEN.map(([k, f]) => (
                  <label key={k}>
                    {f}
                    <textarea rows={3} value={antworten[k] ?? ''} onChange={(e) => setAntworten({ ...antworten, [k]: e.target.value })} />
                  </label>
                ))}
                <button className="btn solid" onClick={fragenSenden} disabled={!Object.values(antworten).some((v) => v.trim())}>Antworten senden</button>
              </div>
              <div className="row lr-nav">
                {idx > 0 && <button className="btn" onClick={() => setAktiv(kapitel[idx - 1].nr)}>← Vorheriges</button>}
                {idx < kapitel.length - 1 && <button className="btn solid" onClick={() => setAktiv(kapitel[idx + 1].nr)}>Nächstes Kapitel →</button>}
              </div>
            </>
          )}
          {auswahl && !entwurf && (
            <button className="lr-markiert" onClick={() => setEntwurf({ art: 'stelle', zitat: auswahl })}>
              Stelle anmerken: „{auswahl.length > 60 ? auswahl.slice(0, 60) + '…' : auswahl}“
            </button>
          )}
        </>
      )}

      {entwurf && (
        <div className="lr-sheet">
          <div className="lr-sheet-in">
            <strong>
              {entwurf.art === 'stelle' && 'Anmerkung zur Stelle'}
              {entwurf.art === 'hoeren' && `Anmerkung bei ${zeit(entwurf.sekunde ?? 0)} im Kapitel`}
              {entwurf.art === 'allgemein' && 'Feedback zum ganzen Buch'}
            </strong>
            {entwurf.zitat && <blockquote>„{entwurf.zitat}“</blockquote>}
            <textarea autoFocus rows={4} value={notiz} onChange={(e) => setNotiz(e.target.value)} placeholder="Was stört, was fehlt, was ist toll?" />
            <div className="row">
              <button className="btn" onClick={() => { setEntwurf(null); setNotiz(''); }}>Abbrechen</button>
              <button className="btn solid" disabled={!notiz.trim()} onClick={entwurfSenden}>Senden</button>
            </div>
          </div>
        </div>
      )}
      {meldung && <div className="lr-toast">{meldung}</div>}
    </div>
  );
}
