import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { cookies, headers } from 'next/headers';
import { createClient } from '@/lib/supabase';
import { safeNext } from '@/lib/redirect';
import { aktiveAnbieter, anbieterFuer } from '@/lib/anbieter';
import { AnbieterKnoepfe } from './anbieter-knoepfe';
import { AnkerBehalten } from './anker';

export const dynamic = 'force-dynamic';
export const metadata: Metadata = { title: 'Anmelden · Selfpublishbot', robots: { index: false, follow: false } };

type SP = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? null;

/** Wartende E-Mail zwischen Schritt 1 und 2 – im Cookie, nie in der URL (gesetzt in ./aktion) */
const PENDING = 'fb_login_email';

const FEHLER: Record<string, string> = {
  email: 'Bitte eine gültige E-Mail-Adresse eingeben.',
  senden: 'Der Code konnte gerade nicht verschickt werden. Bitte in einer Minute noch einmal.',
  limit: 'Zu viele Versuche in kurzer Zeit. Bitte ein paar Minuten warten und dann noch einmal.',
  code: 'Der Code stimmt nicht oder ist abgelaufen. Bitte noch einmal eingeben oder einen neuen anfordern.',
  abgelaufen: 'Die Anmeldung ist abgelaufen. Bitte die E-Mail-Adresse noch einmal eingeben.',
  anbieter: 'Das hat gerade nicht geklappt. Gib einfach deine E-Mail ein – der Code kommt sofort.',
};

/** Anmeldung mit Einmal-Code aus der E-Mail – bleibt im selben Fenster (wichtig für Claude/ChatGPT am Handy). */
export default async function LoginPage({ searchParams }: { searchParams: Promise<SP> }) {
  const sp = await searchParams;
  const next = safeNext(one(sp.next) ?? '/app');
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (user) redirect(next);
  const pending = (await cookies()).get(PENDING)?.value ?? null;
  const fehler = one(sp.fehler);
  const anbieter = anbieterFuer(await aktiveAnbieter(), (await headers()).get('user-agent'));
  const paket = next === '/app?bereich=buecher';
  const gast = one(sp.gast) === '1' && (next === '/app' || paket);
  const codeStep = one(sp.schritt) === 'code' && !!pending;

  return (
    <>
      <AnkerBehalten />
      <div className="eyebrow">Anmelden</div>
      {codeStep ? (
        <>
          <h1>Code eingeben</h1>
          <p>Wir haben dir einen Code an <strong>{pending}</strong> geschickt. Gib ihn hier ein – dieses Fenster offen lassen.</p>
          <form action="/login/aktion" method="post">
            <input type="hidden" name="schritt" value="pruefen" />
            <input type="hidden" name="next" value={next} />
            <input className="code" type="text" name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]*" maxLength={8} required placeholder="12345678" autoFocus />
            {fehler ? <p className="muted">{FEHLER[fehler] ?? FEHLER.code}</p> : null}
            <button className="btn solid" type="submit">Anmelden</button>
          </form>
          <form action="/login/aktion" method="post" style={{ marginTop: 18 }}>
            <input type="hidden" name="schritt" value="neu" />
            <input type="hidden" name="next" value={next} />
            <button className="btn" type="submit">Andere E-Mail / neuen Code</button>
          </form>
          <p className="muted" style={{ marginTop: 22 }}>Keine Mail? Bitte auch im Spam-Ordner nachsehen.</p>
        </>
      ) : (
        <>
          <h1>Mit deiner E-Mail anmelden</h1>
          <p>Wir schicken dir einen Code – kein Passwort nötig.</p>
          {paket ? <p>Ein Paket gehört immer zu einem Buch. Nach der Anmeldung legst du deins unter „Meine Bücher“ an oder wählst es dort aus und buchst dann.</p> : null}
          {/* Nur die E-Mail (Marcel 22.12.2026) – keine weiteren Pflichtfelder oder Haken ohne sein Ok */}
          <form action="/login/aktion" method="post">
            <input type="hidden" name="schritt" value="senden" />
            <input type="hidden" name="next" value={next} />
            <input type="email" name="email" required placeholder="du@beispiel.de" aria-label="E-Mail-Adresse" autoComplete="email" inputMode="email" defaultValue={pending ?? undefined} />
            {fehler ? <p className="muted" role="alert">{FEHLER[fehler] ?? FEHLER.senden}</p> : null}
            <button className="btn solid" type="submit" style={{ width: '100%' }}>Code schicken</button>
            {anbieter.length ? (
              <>
                <p className="muted" style={{ textAlign: 'center', margin: '14px 0 12px' }}>oder</p>
                <AnbieterKnoepfe anbieter={anbieter} text={(n) => `Weiter mit ${n}`} />
              </>
            ) : null}
          </form>
          {gast ? <p style={{ marginTop: 18 }}><a href="/#chat">{paket ? 'Noch kein Buch? Erst ohne Anmeldung mit Bernd anfangen' : 'Erst ohne Anmeldung mit Bernd reden'}</a></p> : null}
          <p className="muted" style={{ fontSize: 12, marginTop: 18 }}>Mit der Anmeldung akzeptierst du die <a href="/agb" target="_blank" rel="noopener">AGB</a>. Infos zu deinen Daten: <a href="/datenschutz" target="_blank" rel="noopener">Datenschutzerklärung</a>. Wir schicken dir gelegentlich Tipps und Erinnerungen zum Selfpublishbot. Du kannst jederzeit widersprechen, es entstehen nur die üblichen Übermittlungskosten.</p>
        </>
      )}
    </>
  );
}
