'use client';
// Weg-Leiste (Marcel 14.12.2026, wie in der Bot-Vorlage): Ziel, Schritte mit Fortschritt, Preis genau am Schritt.
// Stand = Arten vom Server (/api/weg) + was nur in diesem Browser liegt (lokaleArten). Logik: src/lib/weg.ts.
import { useEffect, useMemo, useState } from 'react';
import { WEG_TEXTE, wegStand, type WegKonfig, type WegSchritt } from '@/lib/weg';

const tx = WEG_TEXTE.de;
const CSS = `
.wl{margin:8px 12px 10px;border:1px solid #E5E5EA;border-radius:16px;background:#fff;overflow:hidden;font-family:Inter,-apple-system,system-ui,sans-serif}
.wl-kopf{display:grid;grid-template-columns:1fr auto;gap:6px 12px;align-items:center;width:100%;padding:12px 14px;background:none;border:0;text-align:left;cursor:pointer;font:inherit;color:#1D1D1F}
.wl-ziel{font:600 15px/1.3 inherit}
.wl-ziel small{display:inline-block;margin-right:6px;padding:2px 8px;border-radius:999px;background:var(--wl-akzent);color:var(--wl-auf);font:700 11px/1.4 inherit;vertical-align:1px}
.wl-zeile{font:600 13px/1 inherit;color:#6E6E73;white-space:nowrap}
.wl-balken{grid-column:1/-1;height:4px;border-radius:4px;background:#F2F2F7;overflow:hidden}
.wl-balken i{display:block;height:100%;background:var(--wl-akzent);transition:width .3s}
.wl-schritte{display:flex;gap:8px;margin:0;padding:0 14px 12px;list-style:none;overflow-x:auto;scrollbar-width:none}
.wl-schritte li{flex:none}
.wl-schritte button{display:grid;grid-template-columns:auto 1fr;grid-template-rows:auto auto;column-gap:8px;align-items:center;min-width:150px;padding:9px 12px;border:1px solid #E5E5EA;border-radius:12px;background:#fff;color:#1D1D1F;text-align:left;cursor:pointer;font:inherit}
.wl-schritte button:hover,.wl-schritte button.hier{background:#F5F5F7}
.wl-schritte button.jetzt{border-color:var(--wl-akzent);box-shadow:0 0 0 1px var(--wl-akzent)}
.wl-nr{grid-row:1/3;display:grid;place-items:center;width:24px;height:24px;border-radius:50%;background:#F2F2F7;color:#6E6E73;font:700 12px/1 inherit}
.wl-schritte button.ok .wl-nr{background:var(--wl-akzent);color:var(--wl-auf)}
.wl-schritte button.jetzt .wl-nr{background:#1D1D1F;color:#fff}
.wl-t{font:600 14px/1.2 inherit}
.wl-preis{font:500 12px/1.3 inherit;color:#34A853}.wl-preis.kostet{color:#B26A00}
.wl-weiter{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;padding:0 14px 14px}
.wl-weiter p{margin:0;flex:1 1 240px;font-size:14px;color:#3A3A3C}
.wl-knopf{padding:10px 16px;border:0;border-radius:999px;background:var(--wl-akzent);color:var(--wl-auf);font:600 14px/1 inherit;cursor:pointer}
@media (prefers-color-scheme:dark){.wl,.wl-schritte button{background:#1c1c1e;border-color:#3a3a3c}.wl-kopf,.wl-t{color:#ececec}.wl-schritte button.hier,.wl-schritte button:hover{background:#2c2c2e}.wl-balken,.wl-nr{background:#2c2c2e}.wl-weiter p{color:#d1d1d6}.wl-preis{color:#5bd47a}.wl-preis.kostet{color:#f0b54a}}
`;

const hell = (hex: string) => { const m = /^#?([0-9a-f]{6})$/i.exec(hex); if (!m) return false; const n = parseInt(m[1], 16); return (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255 > 0.6; };

export default function WegLeiste({ lokaleArten = [], hier, gehe, akzent, schluessel }: {
  lokaleArten?: string[];
  /** aktueller Bereich (Tab) */
  hier?: string;
  /** Schritt öffnen: Tab wechseln bzw. Frage an den Chat */
  gehe: (s: WegSchritt) => void;
  akzent: string;
  /** localStorage-Präfix des Bots */
  schluessel: string;
}) {
  const [daten, setDaten] = useState<{ weg: WegKonfig; arten: string[] } | null>(null);
  const [zu, setZu] = useState(false);
  useEffect(() => {
    try { const g = localStorage.getItem(`${schluessel}-weg-zu`); setZu(g ? g === '1' : window.matchMedia('(max-width: 700px)').matches); } catch { /* egal */ }
    const laden = () => fetch('/api/weg', { credentials: 'same-origin', cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((j) => { if (j?.weg) setDaten(j); }).catch(() => undefined);
    void laden();
    const sichtbar = () => { if (document.visibilityState === 'visible') void laden(); };
    document.addEventListener('visibilitychange', sichtbar);
    window.addEventListener('focus', sichtbar);
    return () => { document.removeEventListener('visibilitychange', sichtbar); window.removeEventListener('focus', sichtbar); };
  }, [schluessel]);
  const stand = useMemo(() => (daten ? wegStand(daten.weg, [...daten.arten, ...lokaleArten]) : null), [daten, lokaleArten]);
  if (!stand) return null;
  const akt = stand.naechster !== null ? stand.schritte[stand.naechster] : null;
  const umschalten = () => { const z = !zu; setZu(z); try { localStorage.setItem(`${schluessel}-weg-zu`, z ? '1' : '0'); } catch { /* egal */ } };
  return (
    <section className="wl" aria-label={tx.label} style={{ ['--wl-akzent' as string]: akzent, ['--wl-auf' as string]: hell(akzent) ? '#1D1D1F' : '#fff' }}>
      <style>{CSS}</style>
      <button type="button" className="wl-kopf" onClick={umschalten} aria-expanded={!zu}>
        <span className="wl-ziel"><small>{tx.ziel}</small> {stand.ziel}</span>
        <span className="wl-zeile">{stand.zeile}</span>
        <span className="wl-balken" aria-hidden><i style={{ width: `${Math.round((stand.erledigt / stand.gesamt) * 100)}%` }} /></span>
      </button>
      {!zu && (
        <>
          <ol className="wl-schritte">
            {stand.schritte.map((s, i) => (
              <li key={s.id}>
                <button type="button" onClick={() => gehe(s)} title={s.text} className={`${s.erledigt ? 'ok' : ''} ${s.aktuell ? 'jetzt' : ''} ${s.tab && s.tab === hier ? 'hier' : ''}`}>
                  <span className="wl-nr" aria-hidden>{s.erledigt ? '✓' : i + 1}</span>
                  <span className="wl-t">{s.titel}</span>
                  <span className={`wl-preis ${s.kostenlos ? '' : 'kostet'}`}>{s.kostenlos ? tx.kostenlos : s.preis}</span>
                </button>
              </li>
            ))}
          </ol>
          {akt && (
            <div className="wl-weiter">
              <p>{akt.text}{akt.preis ? <> <b>{tx.abHier}: {akt.preis}.</b></> : ` ${tx.kostenlosSatz}`}</p>
              <button type="button" className="wl-knopf" onClick={() => gehe(akt)}>{tx.weiter}: {akt.titel}</button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
