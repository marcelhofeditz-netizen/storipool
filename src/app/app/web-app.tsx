'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Werkstatt from './werkstatt';
import WegLeiste from './weg-leiste';
import { buchseiten, tantiemen } from '@/lib/pakete/tantiemen';
import GedaechtnisEinstellungen from './gedaechtnis';
import { ErzaehlPanel, LebensbuchStarten } from './erzaehl-panel';
import { schaufensterInstallieren } from './schaufenster-shim';

type Tab = 'chat' | 'werkstatt' | 'buecher' | 'konto';
const TABS: Tab[] = ['chat', 'werkstatt', 'buecher', 'konto'];
interface Buch { id: string; titel: string; autor: string; genre: string | null; status: string; siegel: string | null; diktat_quote: number | null; updated_at: string }
interface Stand { kapitel: { nr: number; titel: string | null; woerter: number }[]; woerter_gesamt: number; rohtexte: number; siegel_name: string | null }
interface Angebot {
  aktiv: boolean; normseiten: number; ki_lektorat: string; sprachen: Record<string, string>; stimmen?: { id: string; name: string; beschreibung: string }[];
  pakete: { produkt: string; name: string; beschreibung: string; preis: string | null; angerechnet: string | null; gebucht: boolean }[];
  lektorat: { produkt: string; name: string; beschreibung: string; je_seite: string; preis: string | null }[];
  bestellt: { produkt: string; status: string; preis: string; datum: string }[];
}
interface Kit { zielgruppe: string; klappentext: string; kurzbeschreibung: string; autorenseite: string; social: { kanal: string; text: string }[]; amazon: { keywords: string[]; kategorien: string[] }; pressetext: string; launchplan: { wann: string; was: string }[]; erstellt: string }
const euro = (c: number) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
const TAB_HINWEIS: Record<Tab, string> = {
  chat: 'Erzähl Bernd deine Geschichte – per Mikrofon oder getippt. Daraus entstehen deine Kapitel.',
  werkstatt: 'Du hast schon ein Manuskript? Hier importierst du es und überarbeitest es Abschnitt für Abschnitt.',
  buecher: 'Alle deine Bücher – tippe auf ein Buch für Vorschau, Launch-Kit, Lektorat und Veröffentlichen.',
  konto: 'Anmeldung, Verbindung zu Claude oder ChatGPT und dein Konto.',
};
function naechsterSchritt(b: { status: string; siegel: string | null }): { text: string; aktion: 'schreiben' | 'siegel' | 'veroeffentlichen' } {
  if (b.status === 'entwurf' && !b.siegel) return { text: 'Weiterschreiben', aktion: 'schreiben' };
  if (b.status === 'entwurf') return { text: 'Siegel prüfen und einreichen', aktion: 'siegel' };
  return { text: 'Veröffentlichen', aktion: 'veroeffentlichen' };
}
const BEST_STATUS: Record<string, string> = { bezahlt: 'bezahlt', in_arbeit: 'in Arbeit', erledigt: 'erledigt' };
interface KontoInfo { email: string | null; connector: { url: string; verbunden: string[] } }

const SIEGEL: Record<string, string> = { eigene_worte: 'Eigene Worte · KI als Hilfsmittel', selbst_erzaehlt: 'Selbst erzählt', mit_ki: 'Eigene Geschichte · mit KI erzählt', ki_erzaehlt: 'KI-erzählt' };
const STATUS: Record<string, string> = { entwurf: 'Entwurf', eingereicht: 'Eingereicht', veroeffentlicht: 'Im Regal', gesperrt: 'Gesperrt' };
const MCP = 'https://www.selfpublishbot.de/mcp';

export default function WebApp({ email, schaufenster }: { email: string | null; schaufenster?: Record<string, unknown> }) {
  // Schaufenster: Beispieldaten statt Konto – vor dem ersten Rendern der Kinder, damit deren Abrufe schon passen
  if (schaufenster) schaufensterInstallieren(schaufenster);
  const [tab, setTab] = useState<Tab>('chat');
  const [buecher, setBuecher] = useState<Buch[] | null>(null);
  const [offen, setOffen] = useState<string | null>(null);
  const [stand, setStand] = useState<Record<string, Stand>>({});
  const [konto, setKonto] = useState<KontoInfo | null>(null);
  const [angebote, setAngebote] = useState<Record<string, Angebot>>({});
  const [kauft, setKauft] = useState('');
  const [meldung, setMeldung] = useState('');
  const [kits, setKits] = useState<Record<string, Kit | null>>({});
  const [kitLaeuft, setKitLaeuft] = useState('');
  const [sprache, setSprache] = useState('en');
  const [stimme, setStimme] = useState('Charon');
  const [preisE, setPreisE] = useState(6.99);
  const [preisP, setPreisP] = useState(14.99);
  const [fehler, setFehler] = useState('');
  const [paketWunsch, setPaketWunsch] = useState(false);
  const [chatFehlt, setChatFehlt] = useState(false);

  useEffect(() => {
    // ?bereich=buecher kommt von „Jetzt buchen“ auf der Preisseite und übersteht die Anmeldung, ein #-Anker nicht
    const bereich = new URLSearchParams(location.search).get('bereich');
    if (bereich === 'buecher') setPaketWunsch(true);
    const h = (location.hash.slice(1) || bereich || 'chat') as Tab;
    if (TABS.includes(h)) setTab(h);
    // Links wie „Konto“ im Chat (/app#konto) ändern in der geöffneten App nur den Anker, ohne neu zu laden
    const anker = () => { const x = location.hash.slice(1) as Tab; if (TABS.includes(x)) setTab(x); };
    window.addEventListener('hashchange', anker);
    const b = new URLSearchParams(location.search).get('bestellung');
    if (b) setMeldung(b === 'bezahlt' ? 'Danke! Deine Bestellung ist bezahlt. Wir melden uns per Mail, sobald es losgeht.' : 'Die Zahlung ist noch nicht bestätigt. Falls du bezahlt hast, erscheint sie hier in spätestens einer Stunde.');
    return () => window.removeEventListener('hashchange', anker);
  }, []);
  const wechseln = (t: Tab) => { setTab(t); history.replaceState(null, '', `#${t}`); };

  const ladeBuecher = useCallback(async () => {
    setFehler('');
    try { const r = await fetch('/api/web/buecher', { credentials: 'same-origin' }); const j = await r.json(); if (!r.ok) throw new Error(j.error); setBuecher(j.buecher); if (j.buecher?.length === 1) void aufklappenRef.current?.(j.buecher[0].id, true); }
    catch (e) { setFehler(e instanceof Error ? e.message : 'Fehler'); }
  }, []);
  useEffect(() => {
    if (tab === 'buecher') void ladeBuecher();
    if (tab === 'konto' && !konto) void fetch('/api/web/konto', { credentials: 'same-origin' }).then((r) => r.json()).then(setKonto).catch(() => undefined);
  }, [tab, konto, ladeBuecher]);

  useEffect(() => {
    if (tab !== 'chat' || document.querySelector('script[data-spb-chat-js]')) return;
    // Kommt die Datei nicht an, einmal neu holen, dann sagen, was zu tun ist. Vorher blieb die Stelle leer.
    const laden = (versuch: number) => {
      const s = document.createElement('script'); s.src = '/assets/web-chat.js'; s.defer = true; s.dataset.spbChatJs = '1';
      s.onerror = () => { if (versuch < 2) setTimeout(() => laden(versuch + 1), 1500); else setChatFehlt(true); };
      document.body.appendChild(s);
    };
    laden(1);
  }, [tab]);

  const aufklappenRef = useRef<null | ((id: string, nurOeffnen?: boolean) => Promise<void>)>(null);
  async function aufklappen(id: string, nurOeffnen = false) {
    setOffen((o) => (nurOeffnen ? id : o === id ? null : id));
    if (stand[id]) return;
    const r = await fetch(`/api/web/buecher?id=${encodeURIComponent(id)}`, { credentials: 'same-origin' });
    if (r.ok) { const j = await r.json(); setStand((s) => ({ ...s, [id]: j })); }
    const a = await fetch(`/api/web/pakete?buch=${encodeURIComponent(id)}`, { credentials: 'same-origin' });
    if (a.ok) { const j = await a.json(); setAngebote((s) => ({ ...s, [id]: j })); }
    const k = await fetch(`/api/web/launch?buch=${encodeURIComponent(id)}`, { credentials: 'same-origin' });
    if (k.ok) { const j = await k.json(); setKits((s) => ({ ...s, [id]: j.kit })); }
  }
  aufklappenRef.current = aufklappen;
  async function kitErstellen(buchId: string) {
    setKitLaeuft(buchId); setFehler('');
    try {
      const r = await fetch('/api/web/launch', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ buch_id: buchId }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error); setKits((s) => ({ ...s, [buchId]: j.kit }));
    } catch (e) { setFehler(e instanceof Error ? e.message : 'Fehler'); } finally { setKitLaeuft(''); }
  }
  async function kaufen(buchId: string, produkt: string) {
    setKauft(produkt); setFehler('');
    try {
      const r = await fetch('/api/web/pakete', { method: 'POST', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ buch_id: buchId, produkt, sprache, stimme }) });
      const j = await r.json(); if (!r.ok) throw new Error(j.error); location.href = j.bezahlen;
    } catch (e) { setFehler(e instanceof Error ? e.message : 'Fehler'); setKauft(''); }
  }
  async function loeschen() {
    if (!confirm('Konto wirklich löschen? Alle deine Bücher, Kapitel und Rohtexte werden entfernt. Das kann nicht rückgängig gemacht werden.')) return;
    const r = await fetch('/api/web/konto', { method: 'DELETE', headers: { 'content-type': 'application/json' }, credentials: 'same-origin', body: JSON.stringify({ bestaetigt: true }) });
    if (!r.ok) { setFehler((await r.json().catch(() => ({}))).error || 'Fehler'); return; }
    try { localStorage.removeItem('selfpublishbot-chat-v1'); } catch { /* egal */ }
    location.href = '/?geloescht=1';
  }
  // Der Chat lädt erst beim ersten Öffnen. Bis er bereit ist, wartet die Frage in window.selfpublishbotFrage – sonst ginge sie verloren.
  const frage = (t: string) => {
    wechseln('chat');
    const w = window as unknown as { selfpublishbotChat?: boolean; selfpublishbotFrage?: string | null };
    if (w.selfpublishbotChat) setTimeout(() => window.dispatchEvent(new CustomEvent('selfpublishbot:frage', { detail: t })), 50);
    else w.selfpublishbotFrage = t;
  };
  // Übergabe von einem Geschwister-Bot (/weiter) – nur im Browser, nie gespeichert
  useEffect(() => { let f: string | null = null; try { f = sessionStorage.getItem('selfpublishbot-frage'); if (f) sessionStorage.removeItem('selfpublishbot-frage'); } catch { /* egal */ } if (f) { const t = f; setTimeout(() => frage(t), 1200); } // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const url = konto?.connector.url ?? MCP;

  return (
    <div className="fbapp">
      <div className="fboben">
        <header className="fbkopfzeile">
          <a href="/" className="fbmarke" aria-label="Selfpublishbot – Startseite">
            <img src="/assets/figur.svg" alt="" width={32} height={32} />
            <span>Selfpublishbot</span>
          </a>
          <button type="button" className={`fbkonto-knopf ${tab === 'konto' ? 'on' : ''}`} onClick={() => wechseln('konto')} aria-label="Konto" title="Konto">
            {(((konto?.email ?? email) ?? '?').trim()[0] ?? '?').toUpperCase()}
          </button>
        </header>
        <nav className="fbnav" aria-label="Bereiche">
          {(['chat', 'werkstatt', 'buecher'] as Tab[]).map((t) => (
            <button key={t} className={tab === t ? 'on' : ''} onClick={() => wechseln(t)} aria-current={tab === t ? 'page' : undefined}>{{ chat: 'Schreiben', werkstatt: 'Werkstatt', buecher: 'Meine Bücher', konto: 'Konto' }[t]}</button>
          ))}
        </nav>
      </div>
      {schaufenster && <div className="fbtab" style={{ paddingTop: 10, paddingBottom: 0 }}><div className="fbhin" style={{ display: 'flex', gap: 10, alignItems: 'center', flexWrap: 'wrap' }}><span style={{ flex: '1 1 220px' }}>Schaufenster mit einem Beispielbuch – schau dich um, der Chat mit Bernd ist echt.</span><a className="fbbtn" href="/login?next=/app">Kostenlos loslegen</a></div></div>}
      <div className="fbtab" style={{ paddingTop: 10, paddingBottom: 0 }}><p style={{ margin: 0, color: '#6E6E73', fontSize: 14 }}>{TAB_HINWEIS[tab]}</p></div>
      {tab !== 'konto' && <WegLeiste akzent="#E05BD0" schluessel="spb" hier={tab} gehe={(st) => { if (st.tab) wechseln(st.tab as Tab); else if (st.frage) frage(st.frage); }} />}
      {meldung && <div className="fbtab" style={{ paddingBottom: 0 }}><div className="fbhin">{meldung}</div></div>}
      {fehler && <div className="fbtab" style={{ paddingBottom: 0 }}><div className="fbhin" style={{ borderColor: '#ff8a8a' }}>{fehler}</div></div>}

      {chatFehlt && tab === 'chat' && <div className="fbtab" role="status"><div className="fbhin"><p style={{ marginTop: 0 }}><b>Der Chat konnte nicht geladen werden.</b> Prüf kurz deine Verbindung und lade die Seite neu. Deine Bücher sind gespeichert.</p><button className="fbbtn" onClick={() => location.reload()}>Neu laden</button></div></div>}
      <div className="fbchat" style={{ display: tab === 'chat' ? 'flex' : 'none' }}><div data-spb-chat data-modus="app" /></div>

      {tab === 'werkstatt' && <Werkstatt />}

      {tab === 'buecher' && (
        <div className="fbtab">
          {paketWunsch && buecher && (
            <div className="fbhin" style={{ marginBottom: 14 }}>
              {buecher.length === 0 ? <>
                <p style={{ marginTop: 0 }}><b>Ein Paket gehört immer zu einem Buch.</b> Leg mit Bernd zuerst dein Buch an, ein Arbeitstitel genügt. Danach stehen hier beim Buch die Pakete zum Buchen.</p>
                <button className="fbbtn" onClick={() => frage('Ich möchte ein neues Buch anfangen.')}>Buch anlegen</button>
              </> : buecher.length === 1 ? 'Die Pakete stehen unten bei deinem Buch unter „Veröffentlichen“.' : 'Tippe auf das Buch, für das du ein Paket buchen willst. Die Pakete stehen dort unter „Veröffentlichen“.'}
            </div>
          )}
          <div className="fbkpis">
            <div className="fbkpi"><span>Bücher</span><b>{buecher?.length ?? '–'}</b></div>
            <div className="fbkpi"><span>Eingereicht</span><b>{buecher ? buecher.filter((b) => b.status !== 'entwurf').length : '–'}</b></div>
          </div>
          <div className="fbliste">
            {!buecher && <div className="fbzeile">Lädt …</div>}
            {buecher?.length === 0 && <div className="fbzeile">Noch kein Buch. Erzähl im Chat, worum es gehen soll – der Selfpublishbot legt es für dich an.</div>}
            {buecher?.map((b) => (
              <div key={b.id}>
                <div className="fbzeile" style={{ cursor: 'pointer' }} onClick={() => aufklappen(b.id)}>
                  <div>{b.titel}{b.siegel && <span className="fbtag">{SIEGEL[b.siegel] ?? b.siegel}</span>}<small>{b.autor} · {STATUS[b.status] ?? b.status} · {new Date(b.updated_at).toLocaleDateString('de-DE')}</small></div>
                  <div className="n" style={{ textAlign: 'right' }}>{b.diktat_quote != null ? `${Math.round(b.diktat_quote * 100)} % eigene Worte` : ''}<small style={{ display: 'block', color: 'var(--g)', fontWeight: 600 }}>Nächster Schritt: {naechsterSchritt(b).text} ›</small></div>
                </div>
                {offen === b.id && (
                  <div className="fbtab" style={{ paddingTop: 8 }}>
                    {(() => { const ns = naechsterSchritt(b); const schritte = ['Schreiben', 'Siegel & Einreichen', 'Veröffentlichen']; const idx = ns.aktion === 'schreiben' ? 0 : ns.aktion === 'siegel' ? 1 : 2; return (
                      <div style={{ display: 'flex', gap: 6, margin: '4px 0 14px', flexWrap: 'wrap' }}>
                        {schritte.map((t, i) => <span key={t} style={{ padding: '6px 10px', borderRadius: 999, fontSize: 13, border: '1px solid ' + (i === idx ? 'var(--g)' : '#E5E5EA'), background: i < idx ? '#F5F5F7' : '#fff', fontWeight: i === idx ? 700 : 400 }}>{i < idx ? '✓ ' : `${i + 1}. `}{t}</span>)}
                        <button className="fbbtn" style={{ marginLeft: 'auto' }} onClick={() => ns.aktion === 'schreiben' ? frage(`Lass uns an meinem Buch „${b.titel}“ weiterschreiben.`) : ns.aktion === 'siegel' ? frage(`Prüf bitte das Herkunftssiegel von „${b.titel}“ und reich es ein.`) : document.getElementById(`veroeffentlichen-${b.id}`)?.scrollIntoView({ behavior: 'smooth' })}>{ns.text}</button>
                      </div>
                    ); })()}
                    {!stand[b.id] ? <p>Lädt …</p> : <>
                      <p>{stand[b.id].kapitel.length} Kapitel · {stand[b.id].woerter_gesamt.toLocaleString('de-DE')} Wörter · {stand[b.id].rohtexte} gesicherte Rohtexte</p>
                      {stand[b.id].kapitel.map((k) => <div className="fbzeile" key={k.nr}><div>{k.nr}. {k.titel || 'Ohne Titel'}</div><div className="n">{k.woerter.toLocaleString('de-DE')} Wörter</div></div>)}
                    </>}
                    <ErzaehlPanel buchId={b.id} onKapitel={async () => { const r = await fetch(`/api/web/buecher?id=${encodeURIComponent(b.id)}`, { credentials: 'same-origin' }); if (r.ok) { const j = await r.json(); setStand((x) => ({ ...x, [b.id]: j })); } }} />
                    {angebote[b.id]?.aktiv && (() => { const a = angebote[b.id]; return (
                      <div style={{ marginTop: 18 }} id={`veroeffentlichen-${b.id}`}>
                        <h2>Veröffentlichen</h2>
                        {a.stimmen && a.pakete.some((p) => !p.gebucht && (p.produkt === 'hoerbuch' || p.produkt === 'komplett')) && (
                          <div style={{ margin: '4px 0 12px' }}>
                            <p style={{ marginBottom: 6 }}>Stimme fürs Hörbuch – vorher reinhören:</p>
                            {a.stimmen.map((st) => (
                              <label key={st.id} className="fbzeile" style={{ cursor: 'pointer' }}>
                                <div><input type="radio" name={`stimme-${b.id}`} checked={stimme === st.id} onChange={() => setStimme(st.id)} style={{ marginRight: 8 }} />{st.name}<small>{st.beschreibung}</small></div>
                                <div className="n"><audio controls preload="none" src={`/api/hoerbuch/stimmprobe?stimme=${st.id}`} style={{ height: 32, maxWidth: 180 }} /></div>
                              </label>
                            ))}
                          </div>
                        )}
                        {a.pakete.map((p) => (
                          <div className="fbzeile" key={p.produkt}>
                            <div>{p.name}<small>{p.beschreibung}{p.angerechnet ? ` · ${p.angerechnet} angerechnet` : ''}</small></div>
                            <div className="n">{p.gebucht ? 'gebucht ✓' : <button className="fbbtn" disabled={!!kauft} onClick={() => kaufen(b.id, p.produkt)}>{kauft === p.produkt ? '…' : p.preis}</button>}</div>
                          </div>
                        ))}
                        <h2 style={{ marginTop: 18 }}>Lektorat</h2>
                        <p>{a.ki_lektorat} Wenn ein Mensch drüberlesen soll:</p>
                        {a.lektorat.map((l) => (
                          <div className="fbzeile" key={l.produkt}>
                            <div>{l.name}<small>{l.beschreibung} · {l.je_seite} je Normseite{a.normseiten ? ` · ${a.normseiten} Normseiten` : ''}</small></div>
                            <div className="n">{l.produkt === 'uebersetzung' && l.preis && <select value={sprache} onChange={(e) => setSprache(e.target.value)} style={{ marginRight: 8 }}>{Object.entries(a.sprachen).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select>}{l.preis ? <button className="fbbtn ghost" disabled={!!kauft} onClick={() => kaufen(b.id, l.produkt)}>{kauft === l.produkt ? '…' : l.preis}</button> : 'erst mit Text'}</div>
                          </div>
                        ))}
                        {a.bestellt.length > 0 && <p style={{ color: '#a8a8a8' }}>Gebucht: {a.bestellt.map((x) => `${x.produkt} (${BEST_STATUS[x.status] ?? x.status})`).join(', ')}</p>}
                      </div>
                    ); })()}
                    {stand[b.id] && stand[b.id].woerter_gesamt > 0 && (
                      <div style={{ marginTop: 18 }}>
                        <h2>Bereit machen</h2>
                        <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
                          {!schaufenster && <a className="fbbtn ghost" href={`/api/web/vorschau?buch=${encodeURIComponent(b.id)}`} target="_blank" rel="noopener">Buchvorschau (PDF)</a>}
                          <button className="fbbtn ghost" disabled={kitLaeuft === b.id} onClick={() => kitErstellen(b.id)}>{kitLaeuft === b.id ? 'Bernd schreibt … (bis 1 Min.)' : kits[b.id] ? 'Launch-Kit neu erstellen' : 'Launch-Kit erstellen'}</button>
                          {kits[b.id] && <a className="fbbtn ghost" href={`/api/web/launch?buch=${encodeURIComponent(b.id)}&format=md`}>Launch-Kit herunterladen</a>}
                        </div>
                        {kits[b.id] && (() => { const k = kits[b.id]!; return (
                          <details style={{ marginTop: 12 }}><summary>Launch-Kit ansehen</summary>
                            <h3>Klappentext</h3><p style={{ whiteSpace: 'pre-wrap' }}>{k.klappentext}</p>
                            <h3>Kurzbeschreibung</h3><p>{k.kurzbeschreibung}</p>
                            <h3>Zielgruppe</h3><p>{k.zielgruppe}</p>
                            <h3>Über dich</h3><p style={{ whiteSpace: 'pre-wrap' }}>{k.autorenseite}</p>
                            <h3>Posts</h3>{k.social.map((x, i) => <div key={i} className="fbzeile"><div>{x.kanal}<small style={{ whiteSpace: 'pre-wrap' }}>{x.text}</small></div><div className="n"><button className="fbbtn ghost" onClick={() => navigator.clipboard?.writeText(x.text)}>Kopieren</button></div></div>)}
                            <h3>Amazon & Shops</h3><p>Keywords: {k.amazon.keywords.join(', ')}<br />Kategorien: {k.amazon.kategorien.join(' · ')}</p>
                            <h3>Pressetext</h3><p style={{ whiteSpace: 'pre-wrap' }}>{k.pressetext}</p>
                            <h3>Launch-Plan</h3>{k.launchplan.map((x, i) => <div key={i} className="fbzeile"><div>{x.wann}<small>{x.was}</small></div></div>)}
                          </details>
                        ); })()}
                        <details style={{ marginTop: 12 }}><summary>Preis & Verdienst rechnen</summary>
                          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', margin: '10px 0' }}>
                            <label>E-Book-Preis € <input type="number" step="0.5" min="0" value={preisE} onChange={(e) => setPreisE(Number(e.target.value))} style={{ width: 80 }} /></label>
                            <label>Taschenbuch € <input type="number" step="0.5" min="0" value={preisP} onChange={(e) => setPreisP(Number(e.target.value))} style={{ width: 80 }} /></label>
                          </div>
                          {tantiemen({ ebook_cent: Math.round(preisE * 100), print_cent: Math.round(preisP * 100), seiten: buchseiten(stand[b.id].woerter_gesamt * 6.5) }).map((t) => (
                            <div className="fbzeile" key={t.kanal}><div>{t.kanal}<small>{t.hinweis ?? 'nach 7 % USt.'}</small></div><div className="n">{euro(t.fuer_dich_cent)} pro Verkauf</div></div>
                          ))}
                          <p style={{ color: '#a8a8a8' }}>Ca. {buchseiten(stand[b.id].woerter_gesamt * 6.5)} Buchseiten. Händler- und Druckwerte sind Schätzungen.</p>
                        </details>
                      </div>
                    )}
                    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginTop: 14 }}>
                      <button className="fbbtn" onClick={() => frage(`Lass uns an meinem Buch „${b.titel}“ weiterschreiben.`)}>Weiterschreiben</button>
                      <button className="fbbtn ghost" onClick={() => frage(`Wie ist die Diktat-Quote von „${b.titel}“?`)}>Siegel prüfen</button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
          <div style={{ marginTop: 20 }}><button className="fbbtn" onClick={() => frage('Ich möchte ein neues Buch anfangen.')}>Neues Buch</button> <button className="fbbtn ghost" onClick={() => frage('Mach aus meinem Instagram ein Buch.')}>Aus Instagram</button> <LebensbuchStarten onFertig={ladeBuecher} /></div>
          <p style={{ color: '#a8a8a8' }}>Deine Bücher sind privat, bis du sie einreichst. Die Rechte bleiben bei dir.</p>
        </div>
      )}

      {tab === 'konto' && (
        <div className="fbtab">
          <h2>{schaufenster ? 'Schaufenster' : 'Angemeldet'}</h2>
          <p>{konto?.email ?? email}</p>
          <h2 id="ki-verbinden">In Claude oder ChatGPT schreiben</h2>
          {konto?.connector.verbunden.length ? <p>Verbunden ✓ ({konto.connector.verbunden.map((k) => (k === 'claude' ? 'Claude' : 'ChatGPT')).join(', ')})</p> : null}
          <p>In Claude: Einstellungen → Konnektoren → „Eigenen Konnektor hinzufügen“. In ChatGPT: Einstellungen → Apps & Konnektoren → „Erstellen“. Diese Adresse einfügen und mit deinem Selfpublishbot-Konto anmelden – dann diktierst du dein Buch dort weiter:</p>
          <div className="fbcopy"><code>{url}</code><button className="fbbtn ghost" onClick={() => navigator.clipboard?.writeText(url)}>Kopieren</button></div>
          <h2>Pakete</h2>
          <p>Schreiben ist kostenlos. E-Book, Hörbuch und gedrucktes Buch findest du auf der <a href="/preise.html" style={{ color: 'var(--g)' }}>Preisseite</a>.</p>
          <GedaechtnisEinstellungen />
          {schaufenster ? <div style={{ marginTop: 18 }}><a className="fbbtn" href="/login?next=/app">Kostenlos anmelden</a></div> : <>
          <h2>Abmelden & Löschen</h2>
          <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
            <a className="fbbtn ghost" href="/auth/logout">Abmelden</a>
            <button className="fbbtn rot" onClick={loeschen}>Konto löschen</button>
          </div></>}
        </div>
      )}
    </div>
  );
}
