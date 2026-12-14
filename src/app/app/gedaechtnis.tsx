'use client';
// KERN – Gedächtnis und Chats auf allen Geräten im Konto (Marcel 13.12.2026): jeder schaltet selbst ein, Standard aus.
import { useEffect, useState } from 'react';

interface Eintrag { id: string; text: string; erstellt_at: string }
interface Stand { optionen: { gedaechtnis: boolean; sync: boolean }; eintraege: Eintrag[]; texte: { gedaechtnis: { text: string; version: string }; sync: { text: string; version: string } } }

async function senden(body: unknown) {
  const r = await fetch('/api/gedaechtnis', { method: 'POST', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error || 'Das hat nicht geklappt.');
  return j;
}

export default function GedaechtnisEinstellungen() {
  const [s, setS] = useState<Stand | null>(null);
  const [fehler, setFehler] = useState('');
  const [frage, setFrage] = useState<null | 'gedaechtnis' | 'sync'>(null);
  const laden = () => fetch('/api/gedaechtnis', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => { if (j.optionen) setS(j); }).catch(() => undefined);
  useEffect(() => { void laden(); }, []);
  if (!s) return null;

  const schalten = async (art: 'gedaechtnis' | 'sync', an: boolean) => {
    setFehler('');
    if (!an && !confirm(art === 'gedaechtnis' ? 'Gedächtnis ausschalten? Alle gemerkten Eckdaten werden gelöscht.' : 'Abgleich ausschalten? Deine Chats werden vom Server gelöscht – auf diesem Gerät bleiben sie.')) return;
    try {
      const j = await senden({ aktion: 'einstellen', [art]: an, version: s.texte[art].version });
      setS({ ...s, optionen: j.optionen, eintraege: j.eintraege }); setFrage(null);
      if (art === 'sync' && an) location.reload(); // Chat-Fenster gleicht danach ab
    } catch (e) { setFehler(e instanceof Error ? e.message : 'Fehler'); }
  };
  const vergessen = async (id?: string) => {
    if (!id && !confirm('Alle gemerkten Eckdaten löschen?')) return;
    try { const j = await senden({ aktion: id ? 'vergessen' : 'alle_loeschen', id }); setS({ ...s, eintraege: j.eintraege }); } catch (e) { setFehler(e instanceof Error ? e.message : 'Fehler'); }
  };

  const zeile = (art: 'gedaechtnis' | 'sync', titel: string, kurz: string) => (
    <div className="fbgd-zeile">
      <div><b>{titel}</b><span>{s.optionen[art] ? 'An' : 'Aus'} · {kurz}</span></div>
      <button className={`fbgd-schalter ${s.optionen[art] ? 'an' : ''}`} role="switch" aria-checked={s.optionen[art]} aria-label={titel}
        onClick={() => (s.optionen[art] ? schalten(art, false) : setFrage(art))}><i /></button>
    </div>
  );

  return (
    <div className="fbgd">
      <h2>Gedächtnis und Chats</h2>
      {zeile('gedaechtnis', 'Gedächtnis', 'merkt sich Eckdaten für spätere Chats')}
      {zeile('sync', 'Chats auf allen Geräten', 'Chats auf Handy und Computer sehen')}
      {frage && (
        <div className="fbgd-frage">
          <p>{s.texte[frage].text}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="fbbtn" onClick={() => schalten(frage, true)}>Einverstanden, einschalten</button>
            <button className="fbbtn ghost" onClick={() => setFrage(null)}>Abbrechen</button>
          </div>
        </div>
      )}
      {s.optionen.gedaechtnis && (
        <div className="fbgd-liste">
          <p className="muted">Das hat sich der Bot gemerkt. Du kannst einzelne Punkte löschen oder im Chat sagen „Vergiss, dass …“.</p>
          {s.eintraege.length === 0 ? <p className="muted">Noch nichts gemerkt.</p> : (
            <ul>{s.eintraege.map((e) => <li key={e.id}><span>{e.text}</span><button aria-label="Löschen" title="Löschen" onClick={() => vergessen(e.id)}>×</button></li>)}</ul>
          )}
          {s.eintraege.length > 0 && <button className="fbbtn ghost" onClick={() => vergessen()}>Alles löschen</button>}
        </div>
      )}
      {fehler && <p className="muted" style={{ color: '#d33' }}>{fehler}</p>}
    </div>
  );
}
