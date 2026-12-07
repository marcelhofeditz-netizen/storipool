import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cookieNutzer } from '@/lib/web-nutzer';
import { istAdmin } from '@/lib/admin';
import { BOT, PARTNER_ARTEN } from '@/lib/partner-config';
import { dateienListe, partnerFuerEmail, partnerListe, partnerMitRecht } from '@/lib/partnerbereich-dienst';
import { DATEI_ARTEN, preiseAlsText, profilCheckliste } from '@/lib/partnerbereich';
import { UEBERGABE_ARTEN } from '@/lib/partner-config';
import Hochladen from './hochladen';
import { manuskripteFuer } from '@/lib/verlage-dienst';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: `Partnerbereich · ${BOT.name}`, robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const eins = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const MELDUNG: Record<string, string> = {
  willkommen: 'Willkommen! Dein Partnerprofil ist angelegt. Lade jetzt deine Unterlagen hoch – wir prüfen deinen Nachweis und schalten dich frei.', profil: 'Gespeichert.', geloescht: 'Datei gelöscht.', angelegt: 'Partner angelegt.', vorhanden: 'Partner gab es schon.',
  eingeladen: 'Einladung verschickt.', freischalten: 'Freigeschaltet – bekommt jetzt Anfragen.', sperren: 'Gesperrt – bekommt keine Anfragen mehr.',
};

const st = {
  box: { maxWidth: 760, margin: '0 auto', padding: '20px 16px 48px', fontFamily: 'Inter, system-ui, sans-serif', color: '#111', lineHeight: 1.5 } as const,
  karte: { border: '1px solid #e6e6e6', borderRadius: 14, padding: 16, margin: '14px 0' } as const,
  feld: { display: 'block', width: '100%', marginTop: 4, padding: 10, borderRadius: 8, border: '1px solid #ccc', font: 'inherit', boxSizing: 'border-box' } as const,
  label: { display: 'block', fontSize: 14, marginBottom: 10 } as const,
  knopf: { padding: '10px 18px', borderRadius: 999, border: 0, background: '#111', color: '#fff', font: 'inherit', cursor: 'pointer' } as const,
  klein: { fontSize: 13, color: '#666' } as const,
};

/** Partnerbereich: Profil, Preise, Unterlagen und Anfragen eines Profis. Admin sieht alle Partner und kann anlegen/freischalten. */
export default async function Partnerbereich({ searchParams }: { searchParams: Promise<SP> }) {
  const n = await cookieNutzer();
  if (!n) redirect('/login?next=/partner');
  const sp = await searchParams;
  const admin = istAdmin(n.email);
  const id = eins(sp.id) ?? null;
  const p = await partnerMitRecht(n.email, id);
  const meldung = eins(sp.ok) ? MELDUNG[eins(sp.ok)!] : null;
  const kopf = (
    <>
      <p style={{ ...st.klein, margin: 0 }}>{BOT.name} · Partnerbereich</p>
      {meldung && <p style={{ background: '#e8fbf1', padding: 10, borderRadius: 8 }}>{meldung}</p>}
      {eins(sp.hinweis) && <p style={{ background: '#fff7e0', padding: 10, borderRadius: 8 }}>{eins(sp.hinweis)}</p>}
      {eins(sp.fehler) && <p style={{ background: '#fdecea', padding: 10, borderRadius: 8 }}>{eins(sp.fehler)}</p>}
    </>
  );

  if (!p) {
    if (admin) {
      const alle = await partnerListe();
      return (
        <main style={st.box}>
          {kopf}
          <h1 style={{ fontSize: 26, margin: '4px 0 12px' }}>Partner</h1>
          <div style={st.karte}>
            {alle.length === 0 && <p>Noch keine Partner.</p>}
            {alle.map((a) => (
              <p key={a.id} style={{ margin: '6px 0' }}>
                <a href={`/partner?id=${a.id}`} style={{ color: '#111', fontWeight: 600 }}>{a.name}</a>{a.firma ? ` · ${a.firma}` : ''} · {UEBERGABE_ARTEN[a.art]?.titel ?? a.art}{' '}
                <span style={{ ...st.klein, color: a.aktiv ? '#0a7a3e' : '#a15c00' }}>{a.aktiv ? 'aktiv' : a.eingeladen_at ? 'eingeladen' : 'angelegt'}</span>
              </p>
            ))}
          </div>
          <form method="post" action="/api/partner/admin" style={st.karte}>
            <h2 style={{ fontSize: 18, marginTop: 0 }}>Partner anlegen</h2>
            <input type="hidden" name="aktion" value="anlegen" />
            <label style={st.label}>Art<select name="art" style={st.feld}>{PARTNER_ARTEN.map((a) => <option key={a} value={a}>{UEBERGABE_ARTEN[a].titel}</option>)}</select></label>
            <label style={st.label}>Name<input name="name" required style={st.feld} /></label>
            <label style={st.label}>Firma<input name="firma" style={st.feld} /></label>
            <label style={st.label}>E-Mail (Login)<input name="email" type="email" required style={st.feld} /></label>
            <label style={st.label}>Telefon<input name="telefon" style={st.feld} /></label>
            <label style={{ ...st.label, display: 'flex', gap: 8, alignItems: 'center' }}><input type="checkbox" name="einladen" value="ja" defaultChecked /> Einladung per Mail schicken</label>
            <button style={st.knopf}>Anlegen</button>
          </form>
        </main>
      );
    }
    return (
      <main style={st.box}>
        {kopf}
        <h1 style={{ fontSize: 26, margin: '4px 0 6px' }}>Partner werden</h1>
        <p>Verlage und Literaturagenturen: Beschreib dein Programm und was du suchst. Wir zeigen dir passende Bücher und Manuskripte aus dem {BOT.name} – nur mit Einwilligung der Autorinnen und Autoren. Die Rechte bleiben beim Autor, Verträge schließt ihr direkt miteinander.</p>
        <form method="post" action="/api/partner/anmelden" style={st.karte}>
          <label style={st.label}>Was bietest du an?<select name="art" style={st.feld}>{PARTNER_ARTEN.map((a) => <option key={a} value={a}>{UEBERGABE_ARTEN[a].titel}</option>)}</select></label>
          <label style={st.label}>Dein Name<input name="name" required style={st.feld} /></label>
          <label style={st.label}>Firma<input name="firma" style={st.feld} /></label>
          <label style={st.label}>Telefon<input name="telefon" style={st.feld} /></label>
          <label style={st.label}>Erlaubnis / Nachweis ({Object.values(BOT.partnerArten)[0].erlaubnis})<input name="erlaubnis" placeholder="z. B. Registernummer, Kammer, Eintragung" style={st.feld} /></label>
          <p style={st.klein}>Anmelden mit {n.email}. Den Nachweis lädst du im nächsten Schritt hoch. Freigeschaltet wirst du erst nach unserer Prüfung.</p>
          <label style={{ ...st.label, display: 'flex', gap: 8, alignItems: 'flex-start' }}><input type="checkbox" name="bestaetigt" value="ja" required /> Meine Angaben stimmen. Ich bin einverstanden, dass {BOT.name} mein Profil speichert und mir Anfragen weiterleitet.</label>
          <button style={st.knopf}>Partner werden</button>
        </form>
        <p style={st.klein}>Andere E-Mail-Adresse? <a href="/auth/logout">Abmelden</a> und neu anmelden.</p>
      </main>
    );
  }

  const [dateien, eigene, manuskripte] = await Promise.all([dateienListe(p.id), partnerFuerEmail(n.email), p.aktiv || admin ? manuskripteFuer(p) : Promise.resolve([])]);
  const check = profilCheckliste(p, dateien);
  const fertig = check.filter((c) => c.erledigt).length;
  return (
    <main style={st.box}>
      {kopf}
      {admin && <p style={st.klein}><a href="/partner">← alle Partner</a></p>}
      <h1 style={{ fontSize: 26, margin: '4px 0 2px' }}>{p.firma || p.name}</h1>
      <p style={{ margin: 0 }}>{UEBERGABE_ARTEN[p.art]?.titel ?? p.art} · <span style={{ color: p.aktiv ? '#0a7a3e' : '#a15c00', fontWeight: 600 }}>{p.aktiv ? 'freigeschaltet – du bekommst Anfragen' : 'noch nicht freigeschaltet'}</span></p>
      {eigene.length > 1 && <p style={st.klein}>Weitere Profile: {eigene.filter((e) => e.id !== p.id).map((e) => <a key={e.id} href={`/partner?id=${e.id}`} style={{ marginRight: 8 }}>{UEBERGABE_ARTEN[e.art]?.titel ?? e.art}</a>)}</p>}

      <section style={st.karte}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>Dein Profil: {fertig} von {check.length}</h2>
        {check.map((c) => <p key={c.punkt} style={{ margin: '4px 0' }}>{c.erledigt ? '✓' : '○'} {c.punkt}</p>)}
        {!p.aktiv && <p style={st.klein}>Sobald dein Nachweis geprüft ist, schalten wir dich frei. Unterlagen kannst du auch einfach per Mail schicken.</p>}
      </section>

      <section style={st.karte}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>Unterlagen hochladen</h2>
        <p style={st.klein}>Verlagsvorschau, Programm, Logo oder Nachweis – wir tragen dein Profil daraus ein, du musst nichts abtippen.</p>
        <Hochladen id={p.id} akzent={BOT.akzent} />
        {dateien.length > 0 && (
          <div style={{ marginTop: 12 }}>
            {dateien.map((d) => (
              <form key={d.id} method="post" action="/api/partner/dateien" style={{ display: 'flex', gap: 8, alignItems: 'center', margin: '6px 0', fontSize: 14 }}>
                <input type="hidden" name="aktion" value="loeschen" /><input type="hidden" name="id" value={p.id} /><input type="hidden" name="datei_id" value={d.id} />
                <span style={{ flex: 1 }}>{d.url ? <a href={d.url} target="_blank" rel="noreferrer">{d.name}</a> : d.name} <span style={st.klein}>· {DATEI_ARTEN[d.art] ?? d.art}</span></span>
                <button style={{ ...st.knopf, background: '#eee', color: '#111', padding: '4px 10px', fontSize: 13 }}>Löschen</button>
              </form>
            ))}
          </div>
        )}
      </section>

      <form method="post" action="/api/partner/profil" style={st.karte}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>Profil</h2>
        <input type="hidden" name="id" value={p.id} />
        <label style={st.label}>Ansprechpartner<input name="name" defaultValue={p.name} required style={st.feld} /></label>
        <label style={st.label}>Firma<input name="firma" defaultValue={p.firma ?? ''} style={st.feld} /></label>
        <label style={st.label}>Telefon<input name="telefon" defaultValue={p.telefon ?? ''} style={st.feld} /></label>
        <label style={st.label}>Website<input name="website" defaultValue={p.website ?? ''} placeholder="www.deine-firma.de" style={st.feld} /></label>
        <label style={st.label}>Einsatzgebiet<input name="region" defaultValue={p.region ?? ''} placeholder="z. B. deutschsprachig, DACH" style={st.feld} /></label>
        <label style={st.label}>Genres und Programm (mit Komma getrennt)<input name="leistungen" defaultValue={p.leistungen.join(', ')} placeholder="z. B. Biografie, Krimi, Ratgeber, Sachbuch Wirtschaft" style={st.feld} /></label>
        <label style={st.label}>Was du suchst und wie man einreicht (Exposé, Leseprobe, Umfang)<textarea name="beschreibung" defaultValue={p.beschreibung ?? ''} rows={4} style={st.feld} /></label>
        <label style={st.label}>Konditionen (optional) – eine Zeile je Position: Bezeichnung; Einheit; Betrag; Bereich
          <textarea name="preise_text" defaultValue={preiseAlsText(p.preise)} rows={8} placeholder={'Lektorat; Normseite; 6\nKorrektorat; Normseite; 3'} style={{ ...st.feld, fontFamily: 'ui-monospace, monospace', fontSize: 13 }} />
        </label>
        <button style={st.knopf}>Speichern</button>
      </form>

      <section style={st.karte}>
        <h2 style={{ fontSize: 18, marginTop: 0 }}>Manuskripte für dich</h2>
        {!p.aktiv && !admin ? <p style={st.klein}>Sobald du freigeschaltet bist, siehst du hier Bücher, deren Autorinnen und Autoren sie für Verlage freigegeben haben – passend zu deinen Genres. Neue Manuskripte bekommst du zusätzlich per Mail.</p>
          : manuskripte.length === 0 ? <p style={st.klein}>Gerade kein freigegebenes Manuskript, das zu deinen Genres passt. Neue bekommst du per Mail.</p>
          : manuskripte.map((m) => (
            <p key={m.id} style={{ margin: '10px 0' }}>
              <a href={`/partner/manuskript/${m.id}`} style={{ color: '#111', fontWeight: 600 }}>„{m.titel}“</a> <span style={st.klein}>· {m.autor}{m.genre ? ` · ${m.genre}` : ''}{m.interesse_gemeldet ? ' · Interesse gemeldet' : ''}</span><br />
              <span style={{ fontSize: 14 }}>{m.kurz}{m.kurz.length >= 280 ? ' …' : ''}</span>
            </p>
          ))}
      </section>

      {admin && (
        <section style={{ ...st.karte, background: '#fafafa' }}>
          <h2 style={{ fontSize: 18, marginTop: 0 }}>Admin</h2>
          <p style={st.klein}>Login: {p.email} · Erlaubnis: {p.erlaubnis}{p.eingeladen_at ? ` · eingeladen ${new Date(p.eingeladen_at).toLocaleDateString('de-DE')}` : ''}</p>
          <form method="post" action="/api/partner/admin" style={{ display: 'grid', gap: 8 }}>
            <input type="hidden" name="id" value={p.id} />
            <label style={st.label}>Geprüfte Erlaubnis (beim Freischalten)<input name="erlaubnis" defaultValue={p.erlaubnis} style={st.feld} /></label>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              <button name="aktion" value={p.aktiv ? 'sperren' : 'freischalten'} style={st.knopf}>{p.aktiv ? 'Sperren' : 'Freischalten'}</button>
              <button name="aktion" value="einladen" style={{ ...st.knopf, background: '#eee', color: '#111' }}>{p.eingeladen_at ? 'Einladung erneut senden' : 'Einladung senden'}</button>
            </div>
          </form>
        </section>
      )}
      <p style={{ ...st.klein, marginTop: 24 }}>{BOT.name} ist ein Angebot der {BOT.betreiber.split(',')[0]}, Hamburg. Deine Unterlagen liegen privat auf Servern in Frankfurt und sind nur für dich und das Team sichtbar.</p>
    </main>
  );
}
