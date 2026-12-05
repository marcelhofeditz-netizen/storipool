'use client';
import { useCallback, useEffect, useState } from 'react';

const BUECHER = [
  { id: 'die-rueckkehr', titel: 'Die Rückkehr' },
  { id: 'das-ganze', titel: 'Das Ganze' },
  { id: 'die-linie', titel: 'Die Linie' },
  { id: 'sonstiges', titel: 'Sonstiges' },
];

type Eintrag = { name: string; prozent: number; status: 'wartet' | 'läuft' | 'fertig' | 'fehler'; fehler?: string };

function mb(n: number) { return (n / 1048576).toFixed(1).replace('.', ',') + ' MB'; }

export default function Hochladen({ schluessel }: { schluessel: string }) {
  const [buch, setBuch] = useState('die-rueckkehr');
  const [eintraege, setEintraege] = useState<Eintrag[]>([]);
  const [liste, setListe] = useState<Record<string, { name: string; groesse: number }[]> | null>(null);
  const [fehler, setFehler] = useState('');

  const laden = useCallback(async () => {
    const r = await fetch(`/api/leserunde/hochladen?key=${encodeURIComponent(schluessel)}`);
    if (!r.ok) { setFehler('Dieser Link ist nicht gültig.'); return; }
    setListe((await r.json()).liste);
  }, [schluessel]);
  useEffect(() => { laden(); }, [laden]);

  async function hochladen(dateien: FileList | null) {
    if (!dateien?.length) return;
    const files = Array.from(dateien);
    const start = eintraege.length;
    setEintraege((e) => [...e, ...files.map((f) => ({ name: f.name, prozent: 0, status: 'wartet' as const }))]);
    const setze = (i: number, p: Partial<Eintrag>) => setEintraege((e) => e.map((x, j) => (j === start + i ? { ...x, ...p } : x)));
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setze(i, { status: 'läuft' });
      try {
        const r = await fetch('/api/leserunde/hochladen', {
          method: 'POST', headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ key: schluessel, buch, name: f.name }),
        });
        const j = await r.json();
        if (!r.ok) throw new Error(j.fehler ?? 'Fehler');
        await new Promise<void>((ok, nein) => {
          const x = new XMLHttpRequest();
          x.open('PUT', j.url);
          x.setRequestHeader('content-type', f.type || 'application/octet-stream');
          x.setRequestHeader('x-upsert', 'true');
          x.upload.onprogress = (ev) => { if (ev.lengthComputable) setze(i, { prozent: Math.round((ev.loaded / ev.total) * 100) }); };
          x.onload = () => (x.status < 300 ? ok() : nein(new Error(`${x.status}: ${x.responseText.slice(0, 120)}`)));
          x.onerror = () => nein(new Error('Verbindung abgebrochen'));
          x.send(f);
        });
        setze(i, { status: 'fertig', prozent: 100 });
      } catch (e) {
        setze(i, { status: 'fehler', fehler: e instanceof Error ? e.message : String(e) });
      }
    }
    laden();
  }

  if (fehler) return <main className="lr-hl"><p>{fehler}</p></main>;
  return (
    <main className="lr-hl">
      <h1>Hörbücher hochladen</h1>
      <p className="lr-hl-hinweis">Buch wählen, dann die MP3-Dateien antippen. Mehrere auf einmal gehen. Seite offen lassen, bis alles grün ist.</p>
      <div className="lr-hl-buecher">
        {BUECHER.map((b) => (
          <button key={b.id} className={buch === b.id ? 'aktiv' : ''} onClick={() => setBuch(b.id)}>{b.titel}</button>
        ))}
      </div>
      <label className="lr-hl-waehlen">
        Dateien für „{BUECHER.find((b) => b.id === buch)?.titel}“ auswählen
        <input type="file" multiple accept="audio/*,.mp3,.m4a,.wav,.mp4" onChange={(e) => { hochladen(e.target.files); e.target.value = ''; }} />
      </label>
      {eintraege.length > 0 && (
        <ul className="lr-hl-liste">
          {eintraege.map((e, i) => (
            <li key={i} className={e.status}>
              <span>{e.name}</span>
              <span>{e.status === 'fertig' ? '✓' : e.status === 'fehler' ? `✗ ${e.fehler}` : e.status === 'läuft' ? `${e.prozent} %` : '…'}</span>
              <div className="lr-hl-balken"><div style={{ width: `${e.prozent}%` }} /></div>
            </li>
          ))}
        </ul>
      )}
      {liste && (
        <section>
          <h2>Schon da</h2>
          {BUECHER.map((b) => (
            <div key={b.id}>
              <h3>{b.titel} ({liste[b.id]?.length ?? 0})</h3>
              <ul className="lr-hl-da">{(liste[b.id] ?? []).map((f) => <li key={f.name}>{f.name} · {mb(f.groesse)}</li>)}</ul>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
