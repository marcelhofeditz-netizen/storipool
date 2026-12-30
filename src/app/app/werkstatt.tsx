'use client';
// Autorenwerkstatt – Web-App (Desktop: drei Spalten, mobil: Tabs). Spezifikation: AUTORENWERKSTATT_SPEC.md
import { useCallback, useEffect, useRef, useState } from 'react';

type Status = 'offen' | 'begonnen' | 'diktiert' | 'lektoriert' | 'freigegeben' | 'archiviert';
interface WBuch { id: string; titel: string; autor: string; genre: string | null; verlagsmodus: boolean; updated_at: string }
interface Uebersicht {
  buch: { id: string; titel: string; genre: string | null; verlagsmodus: boolean };
  gesamt: { abschnitte: number; woerter: number; status: Record<string, number>; offene_fragen: number; diktat_minuten: number };
  kapitel: { nr: number; titel: string | null; abschnitte: number; freigegeben: number }[];
  weiterarbeiten: { abschnitt_id: string; kapitel_nr: number; pos: number; status: string; anfang: string } | null;
  kosten: { gesamt_cent: number };
}
interface Fassung { id: string; art: string; text: string; basis_id: string | null; aufnahme_id: string | null; stufe: number | null; aenderungen: Record<string, unknown> | null; fragen: string[] | null; created_at: string }
interface Abschnitt { id: string; buch_id: string; kapitel_nr: number; kapitel_titel: string | null; pos: number; status: Status; original: string; offene_fragen: number; woerter: number }
interface Befund { art: string; schwere: 'hinweis' | 'warnung' | 'blockiert'; text: string }
interface Absatz { absatz: number; anfang: string; herkunft: string }
const HERKUNFT: Record<string, string> = { diktiert: 'Selbst eingesprochen', selbst_geschrieben: 'Selbst geschrieben', aus_eigenen_worten_redigiert: 'Aus eigenen Worten redigiert', aus_original: 'Aus dem Manuskript', nicht_belegt: 'Nicht belegt' };
interface DiffTeil { art: 'gleich' | 'neu' | 'weg'; text: string }

const STATUS: Record<string, string> = { offen: 'Offen', begonnen: 'Begonnen', diktiert: 'Diktiert', lektoriert: 'Lektoriert', freigegeben: 'Freigegeben' };
const ART: Record<string, string> = { rohtranskript: 'Diktat (Rohtranskript)', korrigiertes_transkript: 'Korrigiertes Transkript', geschrieben: 'Selbst geschrieben', lektorat: 'Lektorat', ki_vorschlag: 'KI-Vorschlag', autorenfassung: 'Meine Fassung', freigabe: 'Freigabe' };
const MENSCH = ['rohtranskript', 'korrigiertes_transkript', 'geschrieben'];
const STUFEN = ['', 'Transkription', 'Minimal', 'Redaktionell', 'Kreativ'];

async function api<T>(url: string, body?: unknown): Promise<T> {
  const r = await fetch(url, body === undefined ? { credentials: 'same-origin' } : { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Fehler');
  return j as T;
}

/* ── Wortvergleich im Browser (gleich wie Server, klein gehalten) ── */
function diff(alt: string, neu: string): DiffTeil[] {
  const a = alt.split(/\s+/).filter(Boolean), b = neu.split(/\s+/).filter(Boolean);
  if (a.length * b.length > 2_000_000) return [{ art: 'neu', text: neu }];
  const dp = Array.from({ length: a.length + 1 }, () => new Uint16Array(b.length + 1));
  for (let i = a.length - 1; i >= 0; i--) for (let j = b.length - 1; j >= 0; j--) dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const out: DiffTeil[] = []; let i = 0, j = 0;
  const push = (art: DiffTeil['art'], w: string) => { const l = out[out.length - 1]; if (l && l.art === art) l.text += ' ' + w; else out.push({ art, text: w }); };
  while (i < a.length && j < b.length) { if (a[i] === b[j]) { push('gleich', a[i]); i++; j++; } else if (dp[i + 1][j] >= dp[i][j + 1]) push('weg', a[i++]); else push('neu', b[j++]); }
  while (i < a.length) push('weg', a[i++]); while (j < b.length) push('neu', b[j++]);
  return out;
}
const Diff = ({ alt, neu }: { alt: string; neu: string }) => (
  <p className="ws-text">{diff(alt, neu).map((d, k) => d.art === 'gleich' ? <span key={k}>{d.text} </span> : d.art === 'neu' ? <ins key={k}>{d.text} </ins> : <del key={k}>{d.text} </del>)}</p>
);

/* ── Vorlesen: Bernds Stimme (/api/speak), sonst Browser-Stimme ── */
function useVorlesen() {
  const [laeuft, setLaeuft] = useState(false);
  const stop = useRef(false);
  const audio = useRef<HTMLAudioElement | null>(null);
  const anhalten = useCallback(() => { stop.current = true; audio.current?.pause(); try { speechSynthesis.cancel(); } catch { /* egal */ } setLaeuft(false); }, []);
  const vorlesen = useCallback(async (text: string) => {
    anhalten(); stop.current = false; setLaeuft(true);
    const teile = (text.match(/[^.!?…]+[.!?…]*["“”]?\s*/g) ?? [text]).reduce<string[]>((acc, s) => { const l = acc[acc.length - 1]; if (l && (l + s).length < 1100) acc[acc.length - 1] = l + s; else acc.push(s); return acc; }, []);
    for (const t of teile) {
      if (stop.current) break;
      try {
        const r = await fetch('/api/speak', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text: t }) });
        if (!r.ok) throw new Error('tts');
        const { audio: b64 } = await r.json();
        await new Promise<void>((ok) => { const el = new Audio(`data:audio/mpeg;base64,${b64}`); audio.current = el; el.onended = () => ok(); el.onerror = () => ok(); void el.play().catch(() => ok()); });
      } catch {
        await new Promise<void>((ok) => { const u = new SpeechSynthesisUtterance(t); u.lang = 'de-DE'; u.onend = () => ok(); u.onerror = () => ok(); speechSynthesis.speak(u); });
      }
    }
    setLaeuft(false);
  }, [anhalten]);
  return { vorlesen, anhalten, laeuft };
}

/* ── Aufnahme: MediaRecorder → privater Speicher → Transkript ── */
function useAufnahme(abschnittId: string, fertig: (r: { transkript: string | null; hinweis?: string; aufnahme_id?: string }) => void) {
  const [zustand, setZustand] = useState<'bereit' | 'nimmt' | 'pause' | 'laedt'>('bereit');
  const [sek, setSek] = useState(0);
  const rec = useRef<MediaRecorder | null>(null);
  const teile = useRef<Blob[]>([]);
  const uhr = useRef<ReturnType<typeof setInterval> | null>(null);
  const start = async () => {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const mime = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find((m) => typeof MediaRecorder !== 'undefined' && MediaRecorder.isTypeSupported(m)) ?? '';
    const r = new MediaRecorder(stream, mime ? { mimeType: mime, audioBitsPerSecond: 48000 } : undefined);
    teile.current = []; r.ondataavailable = (e) => { if (e.data.size) teile.current.push(e.data); };
    r.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      if (uhr.current) clearInterval(uhr.current);
      setZustand('laedt');
      const typ = (r.mimeType || mime || 'audio/webm').split(';')[0];
      const blob = new Blob(teile.current, { type: typ });
      try {
        const s = await api<{ pfad: string; upload_url: string }>('/api/werkstatt', { aktion: 'aufnahme_start', abschnitt_id: abschnittId, mime: typ });
        const fd = new FormData(); fd.append('cacheControl', '3600'); fd.append('', blob);
        const up = await fetch(s.upload_url, { method: 'PUT', body: fd, headers: { 'x-upsert': 'false' } });
        if (!up.ok) throw new Error('Upload fehlgeschlagen – bitte nochmal aufnehmen');
        const f = await api<{ transkript: string | null; hinweis?: string; aufnahme_id?: string }>('/api/werkstatt', { aktion: 'aufnahme_fertig', abschnitt_id: abschnittId, pfad: s.pfad, mime: typ, dauer_s: sekRef.current });
        fertig(f);
      } catch (e) { fertig({ transkript: null, hinweis: e instanceof Error ? e.message : 'Fehler' }); }
      setZustand('bereit'); setSek(0);
    };
    r.start(1000); rec.current = r; setZustand('nimmt'); setSek(0);
    uhr.current = setInterval(() => setSek((x) => x + 1), 1000);
  };
  const sekRef = useRef(0); sekRef.current = sek;
  const pause = () => { if (rec.current?.state === 'recording') { rec.current.pause(); if (uhr.current) clearInterval(uhr.current); setZustand('pause'); } };
  const weiter = () => { if (rec.current?.state === 'paused') { rec.current.resume(); uhr.current = setInterval(() => setSek((x) => x + 1), 1000); setZustand('nimmt'); } };
  const ende = () => rec.current?.stop();
  return { zustand, sek, start, pause, weiter, ende };
}
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/* ── Abschnitt ── */
function AbschnittAnsicht({ id, verlagsmodus, zurueck, naechster }: { id: string; verlagsmodus: boolean; zurueck: () => void; naechster: () => void }) {
  const [a, setA] = useState<Abschnitt | null>(null);
  const [fs, setFs] = useState<Fassung[]>([]);
  const [fehler, setFehler] = useState('');
  const [laedt, setLaedt] = useState('');
  const [mobil, setMobil] = useState<'original' | 'diktat' | 'lektorat'>('original');
  const [verlauf, setVerlauf] = useState<{ frage: string; antwort: string }[]>([]);
  const [frage, setFrage] = useState<string | null>(null);
  const [entwurf, setEntwurf] = useState('');
  const [stufe, setStufe] = useState(2);
  const [lekt, setLekt] = useState<{ fassung_id: string; text: string; aenderungen: { art: string; vorher: string; nachher: string; grund: string }[]; nicht_belegt: string[]; fragen: string[]; ki_vorschlaege: string[]; bestand_uebernommen: string[]; befunde: Befund[]; stil?: string[] } | null>(null);
  const [meine, setMeine] = useState('');
  const [befunde, setBefunde] = useState<{ befunde: Befund[]; blockiert: boolean; herkunft: { kategorie: string }; absaetze?: Absatz[] } | null>(null);
  const [zeige, setZeige] = useState<Fassung | null>(null);
  // Wandelt der Server Aufnahmen gerade nicht in Text um, steht das Textfeld vorn und die Aufnahme ist nur Nachweis.
  const [mitText, setMitText] = useState(false);
  const [nurTon, setNurTon] = useState<{ text: string; id?: string } | null>(null);
  const { vorlesen, anhalten, laeuft } = useVorlesen();

  const laden = useCallback(async () => {
    const j = await api<{ abschnitt: Abschnitt; fassungen: Fassung[]; transkription?: boolean }>(`/api/werkstatt?abschnitt=${id}`);
    setA(j.abschnitt); setFs(j.fassungen); setMitText(j.transkription === true);
    const l = [...j.fassungen].reverse().find((f) => f.art === 'lektorat' || f.art === 'autorenfassung');
    if (l) setMeine(l.text);
  }, [id]);
  useEffect(() => { setLekt(null); setBefunde(null); setVerlauf([]); setFrage(null); setMeine(''); setNurTon(null); void laden().catch((e) => setFehler(e.message)); }, [laden]);

  const mensch = [...fs].reverse().find((f) => MENSCH.includes(f.art)) ?? null;
  const aufnahme = useAufnahme(id, (r) => {
    if (r.hinweis && r.aufnahme_id) setNurTon({ text: r.hinweis, id: r.aufnahme_id });
    else if (r.hinweis) setFehler(r.hinweis);
    if (r.transkript && frage) { setVerlauf((v) => [...v, { frage, antwort: r.transkript! }]); setFrage(null); }
    void laden();
  });
  const tun = async (was: string, f: () => Promise<void>) => { setFehler(''); setLaedt(was); try { await f(); } catch (e) { setFehler(e instanceof Error ? e.message : 'Fehler'); } setLaedt(''); };

  const anhoeren = (aid: string) => void api<{ url: string }>(`/api/werkstatt?aufnahme=${aid}`).then((r) => new Audio(r.url).play()).catch(() => setFehler('Die Aufnahme lässt sich gerade nicht abspielen.'));

  const bernd = () => tun('Bernd überlegt …', async () => {
    const q = await api<{ frage: string; art: string }>('/api/werkstatt', { aktion: 'interview', abschnitt_id: id, verlauf });
    setFrage(q.frage); void vorlesen(q.frage);
  });
  const antwortTippen = () => tun('Speichert …', async () => {
    if (!entwurf.trim()) return;
    await api('/api/werkstatt', { aktion: 'text', abschnitt_id: id, art: 'geschrieben', text: entwurf });
    if (frage) { setVerlauf((v) => [...v, { frage, antwort: entwurf }]); setFrage(null); }
    setEntwurf(''); await laden();
  });
  const zusammenfuehren = () => tun('Führt zusammen …', async () => {
    const seit = fs.filter((f) => MENSCH.includes(f.art) && f.art !== 'korrigiertes_transkript');
    if (seit.length < 2) throw new Error('Mindestens zwei eigene Antworten oder Diktate nötig.');
    await api('/api/werkstatt', { aktion: 'text', abschnitt_id: id, art: 'korrigiertes_transkript', text: seit.map((f) => f.text).join('\n\n') });
    await laden();
  });
  const lektorieren = () => tun('Lektorat läuft …', async () => {
    const r = await api<NonNullable<typeof lekt>>('/api/werkstatt', { aktion: 'lektorat', abschnitt_id: id, stufe, basis_id: mensch?.id });
    setLekt(r); setMeine(r.text); setBefunde(null); setMobil('lektorat'); await laden();
  });
  const meineSpeichern = async () => {
    const letzte = [...fs].reverse().find((f) => f.art === 'lektorat' || f.art === 'autorenfassung');
    if (letzte && letzte.text === meine) return letzte.id;
    const r = await api<{ fassung_id: string }>('/api/werkstatt', { aktion: 'text', abschnitt_id: id, art: 'autorenfassung', text: meine, basis_id: letzte?.id });
    await laden(); return r.fassung_id;
  };
  const pruefen = () => tun('Prüft …', async () => {
    const fid = await meineSpeichern();
    setBefunde(await api('/api/werkstatt', { aktion: 'pruefen', abschnitt_id: id, fassung_id: fid }));
  });
  const freigeben = () => tun('Gibt frei …', async () => {
    if (!confirm('Bewusste Freigabe: Ich gebe diesen Abschnitt als meine finale Fassung frei.')) return;
    const fid = await meineSpeichern();
    const r = await api<{ freigegeben: boolean; befunde: Befund[]; blockiert: boolean; herkunft: { kategorie: string }; absaetze?: Absatz[]; hinweis?: string }>('/api/werkstatt', { aktion: 'freigeben', abschnitt_id: id, fassung_id: fid, bestaetigt: true });
    setBefunde(r);
    if (!r.freigegeben) { setFehler(r.hinweis ?? 'Noch nicht freigegeben'); return; }
    await laden();
  });

  if (!a) return <div className="ws-box">{fehler || 'Lädt …'}</div>;
  const spalte = (k: typeof mobil) => `ws-spalte${mobil === k ? ' an' : ''}`;
  return (
    <div className="ws-box">
      <div className="ws-kopf">
        <button className="ws-link" onClick={zurueck}>← Übersicht</button>
        <div><span className="ws-eyebrow">{a.kapitel_titel ?? `Kapitel ${a.kapitel_nr}`} · Abschnitt {a.pos + 1}</span><b>{STATUS[a.status] ?? a.status}</b>{verlagsmodus && <span className="ws-tag">Verlagsmodus</span>}</div>
        <button className="ws-btn" onClick={naechster}>Nächster →</button>
      </div>
      {fehler && <div className="ws-err">{fehler}</div>}
      {laedt && <div className="ws-hin">{laedt}</div>}
      <div className="ws-tabs">{(['original', 'diktat', 'lektorat'] as const).map((k) => <button key={k} className={mobil === k ? 'an' : ''} onClick={() => setMobil(k)}>{{ original: 'Original', diktat: 'Mein Diktat', lektorat: 'Lektorat' }[k]}</button>)}</div>
      <div className="ws-grid">
        <section className={spalte('original')}>
          <h3>Original <small>{a.woerter} Wörter · unveränderlich</small></h3>
          <div className="ws-row"><button className="ws-btn" onClick={() => laeuft ? anhalten() : vorlesen(a.original)}>{laeuft ? 'Stopp' : 'Vorlesen'}</button><button className="ws-btn" onClick={bernd} disabled={!!laedt}>Bernd, frag mich</button></div>
          {frage && <div className="ws-frage"><span className="ws-eyebrow">Bernd fragt</span><p>{frage}</p><small>{mitText ? 'Antworte per Aufnahme oder tippe unter „Mein Diktat“.' : 'Antworte im Textfeld unter „Mein Diktat“.'}</small></div>}
          {verlauf.length > 0 && <details className="ws-verlauf"><summary>Interview ({verlauf.length})</summary>{verlauf.map((v, i) => <div key={i}><b>{v.frage}</b><p>{v.antwort}</p></div>)}</details>}
          <p className="ws-text">{a.original}</p>
        </section>

        <section className={spalte('diktat')}>
          <h3>Mein Diktat <small>deine eigenen Worte</small></h3>
          {(() => {
            const aufnehmen = <>
              <div className="ws-rec">
                {aufnahme.zustand === 'bereit' && <button className={mitText ? 'ws-mic' : 'ws-btn'} onClick={() => { setNurTon(null); void aufnahme.start().catch(() => setFehler('Mikrofon nicht verfügbar – bitte Zugriff erlauben.')); }}>● {mitText ? 'Aufnehmen' : 'Tonaufnahme als Nachweis'}</button>}
                {(aufnahme.zustand === 'nimmt' || aufnahme.zustand === 'pause') && <>
                  <span className="ws-uhr">{aufnahme.zustand === 'nimmt' ? '● ' : '❚❚ '}{mmss(aufnahme.sek)}</span>
                  {aufnahme.zustand === 'nimmt' ? <button className="ws-btn" onClick={aufnahme.pause}>Pause</button> : <button className="ws-btn" onClick={aufnahme.weiter}>Weiter</button>}
                  <button className="ws-btn solid" onClick={aufnahme.ende}>Fertig</button></>}
                {aufnahme.zustand === 'laedt' && <span className="ws-uhr">{mitText ? 'Speichert und transkribiert …' : 'Speichert …'}</span>}
              </div>
              <small className="ws-muted">{!mitText && 'Freiwillig: Die Aufnahme wird gespeichert, aber noch nicht in Text umgewandelt. '}Bildschirm an lassen, solange du aufnimmst (mobile Browser stoppen sonst die Aufnahme).</small>
              {nurTon && <div className="ws-hin">{nurTon.text}{nurTon.id && <> <button className="ws-link" onClick={() => anhoeren(nurTon.id!)}>▶ Anhören</button></>}</div>}
            </>;
            const schreiben = <>
              <textarea className="ws-area" rows={mitText ? 4 : 7} placeholder={frage ? 'Deine Antwort …' : mitText ? 'Oder selbst schreiben …' : 'Erzähl den Abschnitt in deinen Worten …'} value={entwurf} onChange={(e) => setEntwurf(e.target.value)} />
              <div className="ws-row"><button className={mitText ? 'ws-btn' : 'ws-btn solid'} onClick={antwortTippen} disabled={!entwurf.trim()}>Speichern</button><button className="ws-btn" onClick={zusammenfuehren}>Antworten zusammenführen</button></div>
            </>;
            return mitText ? <>{aufnehmen}{schreiben}</> : <><small className="ws-muted">Zum Sprechen: ins Feld tippen, dann auf das Mikrofon deiner Handy-Tastatur.</small>{schreiben}{aufnehmen}</>;
          })()}
          {fs.filter((f) => MENSCH.includes(f.art)).reverse().map((f) => (
            <div key={f.id} className={`ws-fassung${mensch?.id === f.id ? ' an' : ''}`}>
              <span className="ws-eyebrow">{ART[f.art]} · {new Date(f.created_at).toLocaleString('de-DE')}{mensch?.id === f.id ? ' · Grundlage' : ''}</span>
              <p className="ws-text">{f.text}</p>
              {f.aufnahme_id && <button className="ws-link" onClick={() => anhoeren(f.aufnahme_id!)}>▶ Originalaufnahme</button>}
            </div>))}
        </section>

        <section className={spalte('lektorat')}>
          <h3>Lektorat <small>deine Fassung</small></h3>
          <div className="ws-row">
            <select value={stufe} onChange={(e) => setStufe(Number(e.target.value))} className="ws-select">{[1, 2, 3, 4].filter((s) => !(verlagsmodus && s === 4)).map((s) => <option key={s} value={s}>Stufe {s} – {STUFEN[s]}</option>)}</select>
            <button className="ws-btn solid" onClick={lektorieren} disabled={!mensch || !!laedt}>Lektorieren</button>
          </div>
          {!mensch && <small className="ws-muted">Erst diktieren oder schreiben – das Lektorat bearbeitet nur deine eigenen Worte.</small>}
          {lekt && mensch && <><span className="ws-eyebrow">Änderungen gegenüber deinem Diktat</span><Diff alt={mensch.text} neu={lekt.text} /></>}
          {lekt?.nicht_belegt.length ? <div className="ws-warn"><b>Nicht durch dein Diktat gedeckt</b>{lekt.nicht_belegt.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
          {lekt?.bestand_uebernommen.length ? <div className="ws-hin"><b>Aus dem Original – willst du das behalten?</b>{lekt.bestand_uebernommen.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
          {lekt?.fragen.length ? <div className="ws-hin"><b>Rückfragen</b>{lekt.fragen.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
          {lekt?.ki_vorschlaege.length ? <div className="ws-ki"><b>KI-Vorschläge (nicht von dir)</b>{lekt.ki_vorschlaege.map((x, i) => <p key={i}>{x}</p>)}</div> : null}
          {(meine || lekt) && <>
            <textarea className="ws-area" rows={10} value={meine} onChange={(e) => setMeine(e.target.value)} />
            <div className="ws-row">
              <button className="ws-btn" onClick={() => laeuft ? anhalten() : vorlesen(meine)}>{laeuft ? 'Stopp' : 'Vorlesen'}</button>
              <button className="ws-btn" onClick={pruefen} disabled={!!laedt}>Prüfen</button>
              <button className="ws-btn solid" onClick={freigeben} disabled={!!laedt || !meine.trim()}>Freigeben</button>
            </div></>}
          {befunde && <div className={befunde.blockiert ? 'ws-err' : 'ws-hin'}>
            <b>Prüfung · Herkunft: {befunde.herkunft.kategorie.replace(/_/g, ' ')}</b>
            {befunde.befunde.length ? befunde.befunde.map((b, i) => <p key={i}>{b.schwere === 'blockiert' ? '■ ' : b.schwere === 'warnung' ? '▲ ' : '· '}{b.text}</p>) : <p>Keine Auffälligkeiten.</p>}
          </div>}
          {(() => {
            const frei = [...fs].reverse().find((f) => f.art === 'freigabe');
            const abs = befunde?.absaetze ?? ((frei?.aenderungen as { absaetze?: Absatz[] } | null)?.absaetze);
            return abs?.length ? <div className="ws-hin"><b>Herkunft je Absatz</b>{abs.map((x) => <p key={x.absatz}><span className={`ws-tag h-${x.herkunft}`}>{HERKUNFT[x.herkunft] ?? x.herkunft}</span> {x.absatz}. {x.anfang}{x.anfang.length >= 80 ? ' …' : ''}</p>)}<small>Wortabgleich mit deinem Diktat bzw. Text und dem Manuskript – keine KI-Erkennung.</small></div> : null;
          })()}
          {lekt?.stil?.length ? <div className="ws-hin"><b>Stilhinweise</b>{lekt.stil.map((x, i) => <p key={i}>{x}</p>)}<small>Hinweise, kein Beweis für KI-Text. Du entscheidest.</small></div> : null}
          <details className="ws-verlauf"><summary>Versionen ({fs.length})</summary>
            {fs.slice().reverse().map((f) => <div key={f.id}><button className="ws-link" onClick={() => setZeige(zeige?.id === f.id ? null : f)}>{ART[f.art] ?? f.art}{f.stufe ? ` (Stufe ${f.stufe})` : ''} · {new Date(f.created_at).toLocaleString('de-DE')}</button>
              {zeige?.id === f.id && <><p className="ws-text">{f.text}</p>{f.art !== 'freigabe' && <button className="ws-link" onClick={() => setMeine(f.text)}>Diese Version übernehmen</button>}</>}</div>)}
          </details>
        </section>
      </div>
    </div>
  );
}

/* ── Werkstatt: Bücher, Import, Übersicht ── */
export default function Werkstatt() {
  const [buecher, setBuecher] = useState<WBuch[] | null>(null);
  const [buch, setBuch] = useState<string | null>(null);
  const [ueb, setUeb] = useState<Uebersicht | null>(null);
  const [abschnitt, setAbschnitt] = useState<string | null>(null);
  const [kapitelOffen, setKapitelOffen] = useState<number | null>(null);
  const [liste, setListe] = useState<Record<number, { id: string; pos: number; status: string }[]>>({});
  const [fehler, setFehler] = useState('');
  const [archiv, setArchiv] = useState<{ name: string; url: string; bytes: number }[] | null>(null);
  const [laedt, setLaedt] = useState(false);
  const datei = useRef<HTMLInputElement>(null);
  const [form, setForm] = useState({ titel: '', autor: '', genre: 'sachbuch', verlagsmodus: true });

  const ladeBuecher = useCallback(() => api<{ buecher: WBuch[] }>('/api/werkstatt').then((j) => setBuecher(j.buecher)).catch((e) => setFehler(e.message)), []);
  const ladeUeb = useCallback(async (b: string) => { setUeb(await api<Uebersicht>(`/api/werkstatt?buch=${b}`)); }, []);
  useEffect(() => { void ladeBuecher(); }, [ladeBuecher]);
  useEffect(() => { if (buch) void ladeUeb(buch).catch((e) => setFehler(e.message)); }, [buch, ladeUeb]);

  async function importieren() {
    const f = datei.current?.files?.[0];
    if (!f) { setFehler('Bitte eine Datei wählen (.docx, .pdf, .md oder .txt).'); return; }
    setLaedt(true); setFehler('');
    const fd = new FormData(); fd.append('datei', f);
    Object.entries(form).forEach(([k, v]) => fd.append(k, String(v)));
    const r = await fetch('/api/werkstatt/import', { method: 'POST', credentials: 'same-origin', body: fd });
    const j = await r.json().catch(() => ({}));
    setLaedt(false);
    if (!r.ok) { setFehler(j.error || 'Import fehlgeschlagen'); return; }
    if (j.hinweise?.length) setFehler(j.hinweise.join(' '));
    await ladeBuecher(); setBuch(j.buch_id);
  }
  async function kapitelAuf(nr: number) {
    setKapitelOffen(kapitelOffen === nr ? null : nr);
    if (liste[nr] || !buch) return;
    // Abschnitte des Kapitels über die Übersicht des Servers: einfache Liste
    const r = await api<{ abschnitte: { id: string; kapitel_nr: number; pos: number; status: string }[] }>(`/api/werkstatt/liste?buch=${buch}&kapitel=${nr}`).catch(() => null);
    if (r) setListe((l) => ({ ...l, [nr]: r.abschnitte }));
  }
  async function naechster() {
    if (!buch || !abschnitt) return;
    const r = await api<{ id: string | null }>(`/api/werkstatt/liste?buch=${buch}&nach=${abschnitt}`).catch(() => ({ id: null }));
    if (r.id) setAbschnitt(r.id); else { setAbschnitt(null); void ladeUeb(buch); }
  }
  async function einstellung(upd: Record<string, unknown>) {
    if (!buch) return;
    await api('/api/werkstatt', { aktion: 'einstellungen', buch_id: buch, ...upd }).catch((e) => setFehler(e.message));
    await ladeUeb(buch); await ladeBuecher();
  }

  if (buch && abschnitt) return <div className="ws"><AbschnittAnsicht id={abschnitt} verlagsmodus={!!ueb?.buch.verlagsmodus} zurueck={() => { setAbschnitt(null); setListe({}); void ladeUeb(buch); }} naechster={naechster} /></div>;

  return (
    <div className="ws"><div className="ws-box">
      {fehler && <div className="ws-err">{fehler}</div>}
      {!buch && <>
        <span className="ws-eyebrow">Autorenwerkstatt</span>
        <h2>Dein Manuskript. Deine Worte.</h2>
        <p className="ws-muted">Lade ein vorhandenes Manuskript hoch. Bernd teilt es in Abschnitte, liest vor, stellt Fragen – du sprichst es in deinen eigenen Worten neu. Alles bleibt privat und nachvollziehbar.</p>
        {buecher?.map((b) => <button key={b.id} className="ws-karte" onClick={() => setBuch(b.id)}><b>{b.titel}</b><small>{b.autor}{b.verlagsmodus ? ' · Verlagsmodus' : ''}</small></button>)}
        <div className="ws-import">
          <h3>Manuskript importieren</h3>
          <input ref={datei} type="file" accept=".docx,.pdf,.md,.txt,.markdown" />
          <input className="ws-input" placeholder="Titel (sonst Dateiname)" value={form.titel} onChange={(e) => setForm({ ...form, titel: e.target.value })} />
          <input className="ws-input" placeholder="Autor, wie er auf dem Buch steht" value={form.autor} onChange={(e) => setForm({ ...form, autor: e.target.value })} />
          <select className="ws-select" value={form.genre} onChange={(e) => setForm({ ...form, genre: e.target.value })}><option value="sachbuch">Sachbuch</option><option value="erinnerungen">Autobiografie / Erinnerungen</option><option value="roman">Roman</option><option value="ratgeber">Ratgeber</option></select>
          <label className="ws-check"><input type="checkbox" checked={form.verlagsmodus} onChange={(e) => setForm({ ...form, verlagsmodus: e.target.checked })} /> Strenger Verlagsmodus (keine erfundenen Inhalte, keine kreative Überarbeitung)</label>
          <button className="ws-btn solid" onClick={importieren} disabled={laedt}>{laedt ? 'Importiert …' : 'Importieren'}</button>
          <small className="ws-muted">Kapitel werden an Überschriften erkannt (Word-Überschriften, „# Titel“ oder „Kapitel 1“). Bei PDF aus Schriftgrößen – Word ist am genauesten.</small>
        </div>
      </>}
      {buch && ueb && <>
        <div className="ws-kopf"><button className="ws-link" onClick={() => { setBuch(null); setUeb(null); setListe({}); }}>← Alle Bücher</button><div><span className="ws-eyebrow">Autorenwerkstatt</span><b>{ueb.buch.titel}</b></div></div>
        <div className="ws-kpis">
          <div><span>Abschnitte</span><b>{ueb.gesamt.abschnitte}</b></div>
          <div><span>Freigegeben</span><b>{ueb.gesamt.status.freigegeben ?? 0}</b></div>
          <div><span>In Arbeit</span><b>{(ueb.gesamt.status.begonnen ?? 0) + (ueb.gesamt.status.diktiert ?? 0) + (ueb.gesamt.status.lektoriert ?? 0)}</b></div>
          <div><span>Offene Fragen</span><b>{ueb.gesamt.offene_fragen}</b></div>
          <div><span>Diktat</span><b>{ueb.gesamt.diktat_minuten} min</b></div>
          <div><span>KI-Kosten</span><b>{(ueb.kosten.gesamt_cent / 100).toFixed(2).replace('.', ',')} €</b></div>
        </div>
        <div className="ws-balken"><i style={{ width: `${ueb.gesamt.abschnitte ? ((ueb.gesamt.status.freigegeben ?? 0) / ueb.gesamt.abschnitte) * 100 : 0}%` }} /></div>
        {ueb.weiterarbeiten && <button className="ws-btn solid gross" onClick={() => setAbschnitt(ueb.weiterarbeiten!.abschnitt_id)}>Weiterarbeiten · Kapitel {ueb.weiterarbeiten.kapitel_nr}, Abschnitt {ueb.weiterarbeiten.pos + 1}</button>}
        <h3>Kapitel</h3>
        {ueb.kapitel.map((k) => <div key={k.nr}>
          <button className="ws-zeile" onClick={() => kapitelAuf(k.nr)}><span>{k.titel ?? `Kapitel ${k.nr}`}</span><small>{k.freigegeben}/{k.abschnitte}</small></button>
          {kapitelOffen === k.nr && <div className="ws-abschnitte">{(liste[k.nr] ?? []).map((x) => <button key={x.id} className={`ws-chip s-${x.status}`} onClick={() => setAbschnitt(x.id)}>{x.pos + 1}</button>)}</div>}
        </div>)}
        <h3>Export</h3>
        <div className="ws-row">
          <a className="ws-btn" href={`/api/werkstatt/export?buch=${buch}&art=manuskript`}>Manuskript (Word)</a>
          <a className="ws-btn" href={`/api/werkstatt/export?buch=${buch}&art=entstehung`}>Entstehungsdokumentation (Word)</a>
          <button className="ws-btn" onClick={async () => {
            setFehler('Archiv wird erstellt – bei vielen Aufnahmen dauert das etwas …');
            try { const r = await api<{ teile: { name: string; url: string; bytes: number }[]; hinweis?: string }>(`/api/werkstatt/export?buch=${buch}&art=archiv`); setFehler(r.hinweis ?? ''); setArchiv(r.teile); }
            catch (e) { setFehler(e instanceof Error ? e.message : 'Archiv fehlgeschlagen'); }
          }}>Autorenarchiv (ZIP)</button>
        </div>
        {archiv && <div className="ws-hin"><b>Autorenarchiv bereit (Links 1 Stunde gültig)</b>{archiv.map((x) => <p key={x.url}><a href={x.url}>{x.name}</a> · {(x.bytes / 1048576).toFixed(1).replace('.', ',')} MB</p>)}</div>}
        <ProfilEditor buch={buch} />
        <h3>Einstellungen</h3>
        <label className="ws-check"><input type="checkbox" checked={ueb.buch.verlagsmodus} onChange={(e) => einstellung({ verlagsmodus: e.target.checked })} /> Strenger Verlagsmodus</label>
        <textarea className="ws-area" rows={3} placeholder="Redaktionelle Anforderungen aus deinem Vertrag (optional, fließen ins Lektorat ein)" onBlur={(e) => e.target.value.trim() && einstellung({ anforderungen: e.target.value.trim() })} />
        <small className="ws-muted">Das Autorenarchiv enthält Original, alle Fassungen, deine Aufnahmen und das Protokoll. Die Entstehungsdokumentation ist kein Zertifikat. Sie zeigt nachvollziehbar, was du diktiert, geschrieben und freigegeben hast.</small>
      </>}
    </div></div>
  );
}

/* ── Autorenprofil: Vorgaben für Lektorat und Interview, KI schlägt nur vor ── */
interface Profil { stil: string; anrede: string; begriffe: { begriff: string; hinweis: string }[]; tabu: string[]; notizen: string }
function ProfilEditor({ buch }: { buch: string }) {
  const [p, setP] = useState<Profil | null>(null);
  const [begriffe, setBegriffe] = useState('');
  const [tabu, setTabu] = useState('');
  const [status, setStatus] = useState('');
  const [vorschlag, setVorschlag] = useState(false);
  const fuellen = (x: Profil) => { setP(x); setBegriffe(x.begriffe.map((b) => (b.hinweis ? `${b.begriff} – ${b.hinweis}` : b.begriff)).join('\n')); setTabu(x.tabu.join(', ')); };
  useEffect(() => { void api<Profil>('/api/werkstatt?profil=1').then(fuellen).catch(() => fuellen({ stil: '', anrede: '', begriffe: [], tabu: [], notizen: '' })); }, []);
  if (!p) return null;
  const speichern = async () => {
    setStatus('Speichert …');
    const profil = { ...p, begriffe: begriffe.split('\n').map((z) => z.trim()).filter(Boolean).slice(0, 60).map((z) => { const [b, ...h] = z.split(/\s+[–-]\s+/); return { begriff: b.slice(0, 80), hinweis: h.join(' – ').slice(0, 200) }; }),
      tabu: tabu.split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 60) };
    try { await api('/api/werkstatt', { aktion: 'profil_speichern', profil, aus_vorschlag: vorschlag, buch_id: buch }); setVorschlag(false); setStatus('Gespeichert – gilt ab dem nächsten Lektorat und Interview.'); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Fehler'); }
  };
  const vorschlagen = async () => {
    setStatus('Bernd liest dein Manuskript …');
    try { const r = await api<{ vorschlag: Profil }>('/api/werkstatt', { aktion: 'profil_vorschlag', buch_id: buch }); fuellen({ ...r.vorschlag, tabu: p.tabu, notizen: p.notizen }); setVorschlag(true); setStatus('Vorschlag eingetragen – bitte prüfen, anpassen und erst dann speichern.'); }
    catch (e) { setStatus(e instanceof Error ? e.message : 'Fehler'); }
  };
  return (
    <details className="ws-verlauf">
      <summary>Autorenprofil {p.stil || p.begriffe.length ? '· eingerichtet' : '· noch leer'}</summary>
      <small className="ws-muted">Gilt für Lektorat und Interview in allen deinen Büchern. Die KI schlägt nur vor – gespeichert wird, was du bestätigst.</small>
      <div className="ws-row"><button className="ws-btn" onClick={vorschlagen}>Aus meinem Manuskript vorschlagen</button></div>
      <textarea className="ws-area" rows={4} placeholder="Mein Stil (z. B. kurze Sätze, direkte Ansprache, Beispiele aus der Praxis, trockener Humor)" value={p.stil} onChange={(e) => setP({ ...p, stil: e.target.value })} />
      <input className="ws-input" placeholder="Leseranrede (z. B. „Sie“)" value={p.anrede} onChange={(e) => setP({ ...p, anrede: e.target.value })} />
      <textarea className="ws-area" rows={5} placeholder={'Begriffe und Schreibweisen, je Zeile: Begriff – Hinweis\nz. B. Betongold – immer in Anführungszeichen beim ersten Auftreten'} value={begriffe} onChange={(e) => setBegriffe(e.target.value)} />
      <input className="ws-input" placeholder="Nicht verwenden (Komma-getrennt)" value={tabu} onChange={(e) => setTabu(e.target.value)} />
      <textarea className="ws-area" rows={2} placeholder="Weitere Vorgaben (optional)" value={p.notizen} onChange={(e) => setP({ ...p, notizen: e.target.value })} />
      <div className="ws-row"><button className="ws-btn solid" onClick={speichern}>{vorschlag ? 'Vorschlag bestätigen und speichern' : 'Profil speichern'}</button></div>
      {status && <small className="ws-muted">{status}</small>}
    </details>
  );
}
