'use client';
import { useEffect, useState } from 'react';
import { uebergabeLesen, type Geschwister } from '@/lib/bot-familie';

/** Zeigt die übergebene Zusammenfassung; erst der Klick übernimmt sie in den Chat (sessionStorage, nie an den Server). */
export default function Weiter() {
  const [u, setU] = useState<{ von: Geschwister; text: string } | null | undefined>(undefined);
  useEffect(() => {
    setU(uebergabeLesen(location.hash));
    history.replaceState(null, '', '/weiter');
  }, []);
  const weiter = async () => {
    if (!u) return;
    const frage = `Ich komme vom ${u.von.name} (${u.von.figur}) und möchte hier weitermachen. Zusammenfassung von dort: ${u.text}`;
    // Gäste landen im Chat der Startseite (Frage steht im Feld, gesendet wird erst vom Nutzer) statt vor einer leeren Anmeldung
    const angemeldet = await fetch('/api/web/chat', { credentials: 'same-origin' }).then((r) => r.json()).then((j) => !!j.angemeldet).catch(() => false);
    if (!angemeldet) { location.href = `/#frage=${encodeURIComponent(frage)}`; return; }
    try { sessionStorage.setItem('selfpublishbot-frage', frage); } catch { /* ohne Speicher: einfach zur App */ }
    location.href = '/app#chat';
  };
  return (
    <main className="box">
      <div className="eyebrow">Übergabe</div>
      {u === undefined ? <p className="muted">Einen Moment …</p> : !u ? (
        <>
          <h1>Kein gültiger Übergabe-Link</h1>
          <p className="muted">Der Link ist unvollständig oder abgelaufen. Du kannst den Chat auch einfach so starten.</p>
          <div className="row"><a className="btn solid" href="/#chat">Zum Selfpublishbot</a></div>
        </>
      ) : (
        <>
          <h1>{u.von.figur} vom {u.von.name} hat dir das mitgegeben</h1>
          <div className="ok" style={{ whiteSpace: 'pre-wrap' }}>{u.text}</div>
          <p className="muted">Die Zusammenfassung steckt nur in deinem Link und wird nicht gespeichert. Mit dem Knopf geht sie als erste Nachricht in den Chat mit Bernd. Ohne Anmeldung steht sie dort im Eingabefeld, und du schickst sie selbst ab. {u.von.name} und der Selfpublishbot gehören beide zur Dr. Hofeditz Real Estate GmbH.</p>
          <div className="row">
            <button className="btn solid" onClick={weiter}>Mit Bernd weitermachen</button>
            <a className="btn" href="/">Verwerfen</a>
          </div>
        </>
      )}
    </main>
  );
}
