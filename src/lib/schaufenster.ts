// Schaufenster der Web-App (Marcel 20.12.2026): /app?schaufenster=1 zeigt die echte Web-App ohne Login
// mit einem Beispielbuch („Lenas erstes Buch“ aus dem Demo-Manuskript). Rein und getestet – keine DB, keine KI.
// Lesende Aufrufe der App beantwortet der Browser aus diesen Daten (schaufenster-shim.ts), Schreiben ist gesperrt.
// Der Chat bleibt echt (anonymer Web-Chat, nur Beraten). Preise kommen aus pakete/preis.ts, nie erfunden.
import { DEMO } from './werkstatt/demo-text';
import { BUCH_WEG, buchArten } from './buch-weg';
import { LEKTORAT, PAKETE, SPRACHEN, lektoratCent, normseiten, paketCent, type Lektorat, type Paket } from './pakete/preis';
import { STIMMEN } from './pakete/stimmen';

export const SCHAUFENSTER_EMAIL = 'beispiel@selfpublishbot.de';
export const SCHAUFENSTER_HINWEIS = 'Im Schaufenster kannst du dich nur umsehen. Melde dich kostenlos an, dann schreibst du dein eigenes Buch.';
export const BUCH_ID = '00000000-0000-4000-8000-0000000000b1';

/** Ist das ein Schaufenster-Aufruf? Nur der feste Parameter, nie anderes aus der URL. */
export function istSchaufenster(param: string | string[] | undefined): boolean {
  return (Array.isArray(param) ? param[0] : param) === '1';
}

export interface DemoKapitel { nr: number; titel: string; absaetze: string[] }

/** Teilt das Demo-Manuskript in Kapitel und Absätze. */
export function demoKapitel(text = DEMO): DemoKapitel[] {
  const out: DemoKapitel[] = [];
  for (const block of text.split(/^# /m).map((b) => b.trim()).filter(Boolean)) {
    const [kopf, ...rest] = block.split('\n');
    const m = /^Kapitel\s+(\d+):\s*(.+)$/.exec(kopf.trim());
    if (!m) continue;
    out.push({ nr: Number(m[1]), titel: m[2].trim(), absaetze: rest.join('\n').split(/\n\s*\n/).map((a) => a.trim()).filter(Boolean) });
  }
  return out;
}

const woerter = (t: string) => t.split(/\s+/).filter(Boolean).length;
const euro = (c: number) => `${(c / 100).toFixed(2).replace('.', ',')} €`;
const abschnittId = (k: number, p: number) => `00000000-0000-4000-8000-0000000${String(k).padStart(2, '0')}${String(p).padStart(3, '0')}`;

/** Stand je Abschnitt im Beispiel: Kapitel 1 freigegeben, Kapitel 2 in Arbeit, Kapitel 3 offen. */
export function demoStatus(kapitelNr: number, pos: number): string {
  if (kapitelNr === 1) return 'freigegeben';
  if (kapitelNr === 2) return ['freigegeben', 'lektoriert', 'diktiert'][pos] ?? 'begonnen';
  return 'offen';
}

/** Alle GET-Antworten des Schaufensters, Schlüssel = Pfad mit Suchteil wie ihn die App abruft. */
export function schaufensterDaten(o: { paketeAktiv: boolean; transkription?: boolean; jetzt?: Date }): Record<string, unknown> {
  const jetzt = (o.jetzt ?? new Date()).toISOString();
  const kap = demoKapitel();
  const alle = kap.flatMap((k) => k.absaetze);
  const zeichen = alle.join('\n\n').length;
  const seiten = normseiten(zeichen);
  const buch = { id: BUCH_ID, titel: 'Lenas erstes Buch', autor: 'Lena (Beispiel)', genre: 'erinnerungen', status: 'entwurf', siegel: 'selbst_erzaehlt', diktat_quote: 0.82, updated_at: jetzt, werkstatt: true, verlagsmodus: true };
  const abschnitte = kap.flatMap((k) => k.absaetze.map((a, p) => ({ id: abschnittId(k.nr, p), buch_id: BUCH_ID, kapitel_nr: k.nr, kapitel_titel: `Kapitel ${k.nr}: ${k.titel}`, pos: p, status: demoStatus(k.nr, p), original: a, offene_fragen: 0, woerter: woerter(a) })));
  const statusZahl: Record<string, number> = {};
  for (const a of abschnitte) statusZahl[a.status] = (statusZahl[a.status] ?? 0) + 1;
  const weiter = abschnitte.find((a) => a.status !== 'freigegeben') ?? null;

  const d: Record<string, unknown> = {
    '/api/web/buecher': { buecher: [buch] },
    [`/api/web/buecher?id=${BUCH_ID}`]: { kapitel: kap.map((k) => ({ nr: k.nr, titel: k.titel, woerter: woerter(k.absaetze.join(' ')) })), woerter_gesamt: woerter(alle.join(' ')), rohtexte: alle.length, siegel_name: 'Selbst erzählt' },
    [`/api/web/pakete?buch=${BUCH_ID}`]: {
      aktiv: o.paketeAktiv, normseiten: seiten,
      pakete: (Object.keys(PAKETE) as Paket[]).map((p) => { const pr = paketCent(p, []); return { produkt: p, name: PAKETE[p].name, beschreibung: PAKETE[p].beschreibung, preis: pr ? euro(pr.cent) : null, angerechnet: null, gebucht: false }; }),
      sprachen: SPRACHEN, stimmen: STIMMEN,
      lektorat: (Object.keys(LEKTORAT) as Lektorat[]).map((l) => ({ produkt: l, name: LEKTORAT[l].name, beschreibung: LEKTORAT[l].beschreibung, je_seite: euro(LEKTORAT[l].cent_je_seite), preis: euro(lektoratCent(l, seiten)) })),
      ki_lektorat: 'Sprachlektorat in 4 Stufen mit KI ist in der Werkstatt kostenlos.',
      bestellt: [],
    },
    [`/api/web/launch?buch=${BUCH_ID}`]: { kit: null },
    [`/api/web/erzaehlen?buch=${BUCH_ID}`]: { einladungen: [], antworten: 0, offen_fuer_kapitel: 0, woerter: 0, erzaehlungen: [] },
    '/api/web/konto': { email: SCHAUFENSTER_EMAIL, connector: { url: 'https://www.selfpublishbot.de/mcp', verbunden: [] } },
    '/api/weg': { weg: BUCH_WEG, arten: buchArten({ buch: true, kapitel: true, eingereicht: false, paket: false }) },
    '/api/werkstatt': { buecher: [{ id: BUCH_ID, titel: buch.titel, autor: buch.autor, genre: buch.genre, verlagsmodus: true, updated_at: jetzt }] },
    [`/api/werkstatt?buch=${BUCH_ID}`]: {
      buch: { id: BUCH_ID, titel: buch.titel, genre: buch.genre, verlagsmodus: true },
      gesamt: { abschnitte: abschnitte.length, woerter: woerter(alle.join(' ')), status: statusZahl, offene_fragen: 0, diktat_minuten: 0 },
      kapitel: kap.map((k) => ({ nr: k.nr, titel: k.titel, abschnitte: k.absaetze.length, freigegeben: abschnitte.filter((a) => a.kapitel_nr === k.nr && a.status === 'freigegeben').length })),
      weiterarbeiten: weiter ? { abschnitt_id: weiter.id, kapitel_nr: weiter.kapitel_nr, pos: weiter.pos, status: weiter.status, anfang: weiter.original.slice(0, 80) } : null,
      kosten: { gesamt_cent: 0 },
    },
    '/api/werkstatt?profil=1': { stil: '', anrede: '', begriffe: [], tabu: [], notizen: '' },
    '/api/chats': { sync: false, chats: [] },
  };
  for (const k of kap) d[`/api/werkstatt/liste?buch=${BUCH_ID}&kapitel=${k.nr}`] = { abschnitte: abschnitte.filter((a) => a.kapitel_nr === k.nr).map((a) => ({ id: a.id, kapitel_nr: a.kapitel_nr, pos: a.pos, status: a.status })) };
  abschnitte.forEach((a, i) => {
    d[`/api/werkstatt?abschnitt=${a.id}`] = { abschnitt: a, fassungen: [], transkription: o.transkription === true };
    d[`/api/werkstatt/liste?buch=${BUCH_ID}&nach=${a.id}`] = { id: abschnitte[i + 1]?.id ?? null };
  });
  return d;
}

/** Schreibende Aufrufe, die im Schaufenster erlaubt bleiben: der echte anonyme Chat und Daumen hoch/runter. */
export const SCHAUFENSTER_SCHREIBEN_ERLAUBT = ['/api/web/chat', '/api/feedback'];

/** Antwort des Schaufensters für einen Aufruf der App – oder null, wenn er normal ans Netz gehen darf. */
export function schaufensterAntwort(daten: Record<string, unknown>, pfadMitSuche: string, methode: string): { status: number; body: unknown } | null {
  const u = new URL(pfadMitSuche, 'https://x.invalid');
  if (!u.pathname.startsWith('/api/')) return null;
  const m = methode.toUpperCase();
  if (m !== 'GET' && m !== 'HEAD') {
    if (SCHAUFENSTER_SCHREIBEN_ERLAUBT.includes(u.pathname)) return null;
    return { status: 403, body: { error: SCHAUFENSTER_HINWEIS, schaufenster: true } };
  }
  if (u.pathname === '/api/web/chat' || u.pathname.startsWith('/api/hoerbuch/stimmprobe')) return null;
  const schluessel = u.pathname + u.search;
  if (schluessel in daten) return { status: 200, body: daten[schluessel] };
  return { status: 403, body: { error: SCHAUFENSTER_HINWEIS, schaufenster: true } };
}
