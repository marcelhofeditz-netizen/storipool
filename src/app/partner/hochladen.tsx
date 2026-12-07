'use client';
import { useState } from 'react';
import { DATEI_ARTEN, DATEI_ART_LISTE, type DateiArt } from '@/lib/partnerbereich';

/** Upload direkt in den Speicher (signierter Link) – mehrere Dateien, auch vom Handy (Kamera/Fotos). */
export default function Hochladen({ id, akzent }: { id: string; akzent: string }) {
  const [art, setArt] = useState<DateiArt>('kostenvoranschlag');
  const [stand, setStand] = useState<string>('');
  const [laeuft, setLaeuft] = useState(false);

  async function hoch(dateien: FileList | null) {
    if (!dateien?.length) return;
    setLaeuft(true);
    let ok = 0;
    const fehler: string[] = [];
    for (const d of Array.from(dateien)) {
      setStand(`Lade ${d.name} …`);
      try {
        const post = (b: unknown) => fetch('/api/partner/dateien', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(b) })
          .then(async (r) => ({ ok: r.ok, b: (await r.json().catch(() => ({}))) as Record<string, string> }));
        const v = await post({ aktion: 'vorbereiten', id, name: d.name, groesse: d.size });
        if (!v.ok) { fehler.push(`${d.name}: ${v.b.error ?? 'nicht möglich'}`); continue; }
        const put = await fetch(v.b.url, { method: 'PUT', headers: { 'content-type': d.type || 'application/octet-stream', 'x-upsert': 'false' }, body: d });
        if (!put.ok) { fehler.push(`${d.name}: Upload abgebrochen`); continue; }
        const a = await post({ aktion: 'abschliessen', id, pfad: v.b.pfad, art });
        if (!a.ok) { fehler.push(`${d.name}: ${a.b.error ?? 'nicht gespeichert'}`); continue; }
        ok++;
      } catch { fehler.push(`${d.name}: Verbindung unterbrochen`); }
    }
    setLaeuft(false);
    setStand([ok ? `${ok} Datei${ok === 1 ? '' : 'en'} hochgeladen.` : '', ...fehler].filter(Boolean).join(' '));
    if (ok) setTimeout(() => window.location.reload(), 800);
  }

  return (
    <div style={{ display: 'grid', gap: 8 }}>
      <label style={{ fontSize: 14 }}>Was lädst du hoch?
        <select value={art} onChange={(e) => setArt(e.target.value as DateiArt)} style={{ display: 'block', width: '100%', marginTop: 4, padding: 10, borderRadius: 8, border: '1px solid #ccc', font: 'inherit' }}>
          {DATEI_ART_LISTE.map((a) => <option key={a} value={a}>{DATEI_ARTEN[a]}</option>)}
        </select>
      </label>
      <label style={{ display: 'block', padding: '14px 16px', borderRadius: 12, border: `2px dashed ${akzent}`, textAlign: 'center', cursor: laeuft ? 'wait' : 'pointer', background: '#fafafa' }}>
        {laeuft ? 'Wird hochgeladen …' : 'Dateien auswählen (PDF, Fotos, Word, Excel)'}
        <input type="file" multiple disabled={laeuft} accept=".pdf,.jpg,.jpeg,.png,.webp,.doc,.docx,.xls,.xlsx,.csv,.txt,image/*" onChange={(e) => hoch(e.target.files)} style={{ display: 'none' }} />
      </label>
      {stand && <p style={{ margin: 0, fontSize: 14 }}>{stand}</p>}
    </div>
  );
}
