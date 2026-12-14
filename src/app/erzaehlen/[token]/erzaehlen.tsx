'use client';
// Oma-Modus: große Schrift, ein großer Knopf, Bernd liest jede Frage vor. Kein Login, keine Einstellungen.
import { useCallback, useEffect, useRef, useState } from 'react';

type Zustand = { name: string; rolle: 'erzaehler' | 'familie'; anrede: 'du' | 'sie'; fuer: string; buch: string; begruessung: string; frage: string; antworten: number; minuten: number };
type SpeechErk = { lang: string; continuous: boolean; interimResults: boolean; start: () => void; stop: () => void; onresult: (e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void; onend: () => void };
type Phase = 'laden' | 'start' | 'bereit' | 'aufnahme' | 'denkt' | 'schreiben' | 'pause' | 'weg';
const MAX_SEK = 8 * 60;

const css = `
.ez{max-width:760px;margin:0 auto;padding:8px 4px 40px;font-size:22px;line-height:1.45;color:#1D1D1F}
.ez h1{font-size:30px;line-height:1.2;margin:8px 0 14px}
.ez .frage{font-size:30px;line-height:1.3;font-weight:700;margin:18px 0 8px}
.ez .reaktion{color:#6E6E73;font-style:italic;margin:16px 0 0}
.ez .mic{display:flex;align-items:center;justify-content:center;flex-direction:column;width:220px;height:220px;border-radius:50%;border:0;margin:28px auto 10px;background:#1D1D1F;color:#fff;font-size:24px;font-weight:700;cursor:pointer;box-shadow:0 10px 30px rgba(0,0,0,.18)}
.ez .mic.rec{background:#D7263D;animation:ezp 1.6s infinite}
.ez .mic span{font-size:64px;line-height:1;margin-bottom:8px}
@keyframes ezp{0%,100%{box-shadow:0 0 0 0 rgba(215,38,61,.45)}50%{box-shadow:0 0 0 22px rgba(215,38,61,0)}}
.ez .hinweis{text-align:center;color:#6E6E73;font-size:19px}
.ez .knoepfe{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:26px}
.ez .k{padding:16px 14px;border-radius:16px;border:2px solid #1D1D1F;background:#fff;font-size:19px;font-weight:600;cursor:pointer;color:#1D1D1F;text-align:center}
.ez .k.voll{background:#1D1D1F;color:#fff;width:100%;font-size:24px;padding:22px}
.ez textarea,.ez input{width:100%;box-sizing:border-box;font-size:22px;padding:14px;border:2px solid #C7C7CC;border-radius:14px;font-family:inherit}
.ez .gesp{background:#F5F5F7;border-radius:16px;padding:14px 16px;margin-top:18px;font-size:18px;color:#3A3A3C}
.ez .fehler{background:#FFF0F3;border-radius:14px;padding:14px 16px;margin:14px 0;font-size:19px}
.ez .denkt{text-align:center;margin:40px 0;font-size:24px}
.ez .punkte span{display:inline-block;width:14px;height:14px;margin:0 5px;border-radius:50%;background:#1D1D1F;animation:ezd 1.2s infinite}
.ez .punkte span:nth-child(2){animation-delay:.2s}.ez .punkte span:nth-child(3){animation-delay:.4s}
@keyframes ezd{0%,80%,100%{opacity:.2}40%{opacity:1}}
@media(max-width:520px){.ez{font-size:20px}.ez .frage{font-size:26px}.ez .knoepfe{grid-template-columns:1fr}}
`;

export default function Erzaehlen({ token }: { token: string }) {
  const [z, setZ] = useState<Zustand | null>(null);
  const [phase, setPhase] = useState<Phase>('laden');
  const [frage, setFrage] = useState('');
  const [reaktion, setReaktion] = useState('');
  const [gespeichert, setGespeichert] = useState('');
  const [fehler, setFehler] = useState('');
  const [sek, setSek] = useState(0);
  const [text, setText] = useState('');
  const [von, setVon] = useState('');
  const [anzahl, setAnzahl] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const teile = useRef<Blob[]>([]);
  const start = useRef(0);
  const uhr = useRef<ReturnType<typeof setInterval> | null>(null);
  const audio = useRef<HTMLAudioElement | null>(null);
  const erkennung = useRef<{ stop: () => void } | null>(null);
  const live = useRef('');
  const api = `/api/erzaehlen/${encodeURIComponent(token)}`;
  const sie = z?.anrede === 'sie';

  useEffect(() => {
    fetch(api).then(async (r) => {
      const j = await r.json();
      if (!r.ok) { setFehler(j.error); setPhase('weg'); return; }
      setZ(j); setFrage(j.frage); setAnzahl(j.antworten); setPhase('start');
      try { setVon(localStorage.getItem('spb-erzaehlen-von') ?? ''); } catch { /* egal */ }
    }).catch(() => { setFehler('Die Seite konnte nicht geladen werden. Bitte später noch einmal öffnen.'); setPhase('weg'); });
  }, [api]);

  const vorlesen = useCallback(async (was: 'frage' | 'begruessung', r = '', f = '') => {
    try {
      audio.current?.pause();
      const res = await fetch(`${api}?aktion=vorlesen`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ was, reaktion: r }) });
      if (!res.ok) throw new Error();
      const a = new Audio(URL.createObjectURL(await res.blob()));
      audio.current = a; await a.play();
    } catch {
      // Ersatz: Stimme des Geräts
      try { const u = new SpeechSynthesisUtterance(`${r} ${f}`.trim()); u.lang = 'de-DE'; u.rate = 0.9; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch { /* still */ }
    }
  }, [api]);

  function losgehen() {
    if (z?.rolle === 'familie' && !von.trim()) { setFehler('Wie heißt du? Dann weiß Oma, von wem die Erinnerung ist.'); return; }
    setFehler('');
    try { if (von) localStorage.setItem('spb-erzaehlen-von', von); } catch { /* egal */ }
    setPhase('bereit');
    void vorlesen(anzahl ? 'frage' : 'begruessung', '', anzahl ? frage : `${z?.begruessung ?? ''} ${frage}`);
  }

  async function aufnehmen() {
    setFehler('');
    audio.current?.pause(); try { speechSynthesis.cancel(); } catch { /* egal */ }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setPhase('schreiben'); setFehler('Auf diesem Gerät kann ich leider nicht zuhören – hier kann man die Antwort auch schreiben.'); return; }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
      const typ = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg'].find((t) => MediaRecorder.isTypeSupported?.(t));
      const r = new MediaRecorder(stream, { ...(typ ? { mimeType: typ } : {}), audioBitsPerSecond: 32000 });
      teile.current = [];
      r.ondataavailable = (e) => { if (e.data.size) teile.current.push(e.data); };
      r.onstop = () => { stream.getTracks().forEach((t) => t.stop()); void senden(); };
      r.start(1000); rec.current = r; start.current = Date.now(); setSek(0); setPhase('aufnahme');
      // Ersatz-Spracherkennung im Browser (falls der Server die Aufnahme nicht anhören kann)
      live.current = '';
      try {
        const SR = (window as unknown as { SpeechRecognition?: new () => SpeechErk; webkitSpeechRecognition?: new () => SpeechErk }).SpeechRecognition ?? (window as unknown as { webkitSpeechRecognition?: new () => SpeechErk }).webkitSpeechRecognition;
        if (SR) {
          const sr = new SR(); sr.lang = 'de-DE'; sr.continuous = true; sr.interimResults = false;
          sr.onresult = (ev) => { for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) live.current += ev.results[i][0].transcript + ' '; };
          sr.onend = () => { if (rec.current?.state === 'recording') { try { sr.start(); } catch { /* egal */ } } };
          sr.start(); erkennung.current = sr;
        }
      } catch { /* ohne Ersatz */ }
      uhr.current = setInterval(() => {
        const s = Math.round((Date.now() - start.current) / 1000); setSek(s);
        if (s >= MAX_SEK) stoppen();
      }, 500);
    } catch {
      setFehler(sie ? 'Ich darf das Mikrofon nicht benutzen. Bitte oben im Browser „Erlauben“ tippen – oder unten die Antwort schreiben.' : 'Ich darf das Mikrofon nicht benutzen. Bitte oben im Browser „Erlauben“ tippen – oder unten die Antwort schreiben.');
    }
  }

  function stoppen() {
    if (uhr.current) clearInterval(uhr.current);
    try { erkennung.current?.stop(); } catch { /* egal */ }
    if (rec.current && rec.current.state !== 'inactive') rec.current.stop();
  }

  async function senden(schrift?: string) {
    setPhase('denkt'); setFehler('');
    const f = new FormData();
    if (schrift != null) f.append('text', schrift);
    else {
      const typ = rec.current?.mimeType || 'audio/webm';
      f.append('audio', new Blob(teile.current, { type: typ }), 'antwort');
      f.append('sekunden', String(Math.round((Date.now() - start.current) / 1000)));
      if (live.current.trim()) f.append('live', live.current.trim());
    }
    if (von) f.append('von', von);
    try {
      const r = await fetch(`${api}?aktion=antwort`, { method: 'POST', body: f });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error);
      setReaktion(j.reaktion ?? ''); setFrage(j.frage);
      if (j.gespeichert) { setGespeichert(j.transkript); setAnzahl(j.antworten ?? anzahl + 1); setText(''); }
      setPhase('bereit');
      void vorlesen('frage', j.reaktion ?? '', j.frage);
    } catch (e) {
      setFehler(e instanceof Error && e.message ? e.message : 'Das hat nicht geklappt. Bitte noch einmal.');
      setPhase(schrift != null ? 'schreiben' : 'bereit');
    }
  }

  async function andereFrage() {
    setPhase('denkt');
    try { const r = await fetch(`${api}?aktion=weiter`, { method: 'POST' }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setReaktion(''); setFrage(j.frage); setPhase('bereit'); void vorlesen('frage', '', j.frage); }
    catch { setPhase('bereit'); }
  }

  async function foto(datei: File | undefined) {
    if (!datei) return;
    setPhase('denkt'); setFehler('');
    try {
      const bild = await createImageBitmap(datei);
      const m = Math.min(1, 1280 / Math.max(bild.width, bild.height));
      const c = document.createElement('canvas'); c.width = Math.round(bild.width * m); c.height = Math.round(bild.height * m);
      c.getContext('2d')!.drawImage(bild, 0, 0, c.width, c.height);
      const jpeg = c.toDataURL('image/jpeg', 0.8).split(',')[1];
      const r = await fetch(`${api}?aktion=foto`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jpeg }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error);
      setReaktion(''); setFrage(j.frage); setPhase('bereit'); void vorlesen('frage', '', j.frage);
    } catch (e) { setFehler(e instanceof Error && e.message ? e.message : 'Das Foto konnte ich nicht öffnen.'); setPhase('bereit'); }
  }

  const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

  return (
    <div className="ez">
      <style>{css}</style>
      {phase === 'laden' && <p className="denkt">Einen Moment …</p>}
      {phase === 'weg' && <><h1>Hoppla</h1><p className="fehler">{fehler}</p></>}

      {z && phase === 'start' && (
        <>
          <h1>{z.rolle === 'familie' ? `Erinnerungen für das Buch über ${z.fuer}` : `Hallo ${z.name}!`}</h1>
          <p>{z.begruessung}</p>
          {anzahl > 0 && <p className="gesp">Schon {anzahl} {anzahl === 1 ? 'Antwort' : 'Antworten'} erzählt – schön, dass {sie ? 'Sie wieder da sind' : 'du wieder da bist'}!</p>}
          {z.rolle === 'familie' && <p><input placeholder="Dein Name, z. B. Lena" value={von} onChange={(e) => setVon(e.target.value)} maxLength={60} /></p>}
          {fehler && <p className="fehler">{fehler}</p>}
          <button className="k voll" onClick={losgehen}>{anzahl ? 'Weitererzählen' : 'Los geht’s'}</button>
          <p className="hinweis" style={{ marginTop: 16 }}>Bernd liest jede Frage vor – bitte den Ton am Gerät einschalten.</p>
        </>
      )}

      {z && ['bereit', 'aufnahme', 'denkt', 'schreiben'].includes(phase) && (
        <>
          {reaktion && phase !== 'denkt' && <p className="reaktion">{reaktion}</p>}
          {phase !== 'denkt' && <p className="frage">{frage}</p>}
          {fehler && <p className="fehler">{fehler}</p>}

          {phase === 'bereit' && (
            <>
              <button className="mic" onClick={aufnehmen} aria-label="Aufnahme starten"><span>🎙</span>Erzählen</button>
              <p className="hinweis">Einmal drücken, erzählen – und dann auf „Fertig“.</p>
            </>
          )}
          {phase === 'aufnahme' && (
            <>
              <button className="mic rec" onClick={stoppen} aria-label="Aufnahme beenden"><span>■</span>Fertig</button>
              <p className="hinweis">Ich höre zu … {mmss(sek)}{sek > MAX_SEK - 60 ? ' – gleich ist dieses Stück voll' : ''}</p>
            </>
          )}
          {phase === 'denkt' && <div className="denkt"><p>Bernd hört sich das an …</p><div className="punkte"><span /><span /><span /></div></div>}
          {phase === 'schreiben' && (
            <div style={{ marginTop: 18 }}>
              <textarea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={sie ? 'Hier können Sie Ihre Antwort schreiben …' : 'Hier kannst du deine Antwort schreiben …'} />
              <div className="knoepfe">
                <button className="k" onClick={() => setPhase('bereit')}>Zurück</button>
                <button className="k" style={{ background: '#1D1D1F', color: '#fff' }} disabled={!text.trim()} onClick={() => senden(text)}>Abschicken</button>
              </div>
            </div>
          )}

          {phase === 'bereit' && (
            <div className="knoepfe">
              <button className="k" onClick={() => vorlesen('frage', reaktion, frage)}>🔊 Nochmal vorlesen</button>
              <button className="k" onClick={andereFrage}>↻ Andere Frage</button>
              <label className="k">📷 Foto zeigen<input type="file" accept="image/*" hidden onChange={(e) => foto(e.target.files?.[0])} /></label>
              <button className="k" onClick={() => { setFehler(''); setPhase('schreiben'); }}>✍️ Lieber schreiben</button>
            </div>
          )}

          {gespeichert && phase === 'bereit' && (
            <div className="gesp"><b>Gespeichert ✓</b> – {anzahl} {anzahl === 1 ? 'Antwort' : 'Antworten'} im Buch.<br /><span style={{ fontSize: 16 }}>„{gespeichert.length > 220 ? `${gespeichert.slice(0, 220)} …` : gespeichert}“</span></div>
          )}
          {phase === 'bereit' && <p style={{ textAlign: 'center', marginTop: 24 }}><button className="k" style={{ border: 0, color: '#6E6E73' }} onClick={() => { audio.current?.pause(); setPhase('pause'); }}>Für heute aufhören</button></p>}
        </>
      )}

      {z && phase === 'pause' && (
        <>
          <h1>{sie ? 'Vielen Dank!' : 'Danke dir!'}</h1>
          <p>{sie ? 'Alles, was Sie erzählt haben, ist sicher gespeichert. Wann immer Sie mögen, öffnen Sie einfach wieder diesen Link – Bernd macht genau hier weiter.' : 'Alles, was du erzählt hast, ist sicher gespeichert. Wann immer du magst, öffne einfach wieder diesen Link – Bernd macht genau hier weiter.'}</p>
          <button className="k voll" onClick={() => setPhase('bereit')}>Doch noch weitererzählen</button>
        </>
      )}
      <p className="hinweis" style={{ fontSize: 14, marginTop: 40 }}>Aufnahmen werden nur in Text umgewandelt und nicht gespeichert. Fotos werden nur angeschaut, nicht gespeichert. Was du erzählst, wird als Text im Buch gespeichert, das für dich angelegt wurde – du kannst jederzeit aufhören oder die Löschung verlangen. Selfpublishbot · Dr. Hofeditz Real Estate GmbH, Hamburg · <a href="/datenschutz.html#erzaehlen">Datenschutz</a></p>
    </div>
  );
}
