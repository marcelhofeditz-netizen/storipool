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
  const weiter = () => {
    if (!u) return;
    try { sessionStorage.setItem('selfpublishbot-frage', `Ich komme vom ${u.von.name} (${u.von.figur}) und möchte hier weitermachen. Zusammenfassung von dort: ${u.text}`); } catch { /* ohne Speicher: einfach zur App */ }
    location.href = '/app#chat';
  };
  return (
    <main className="box">
      <div className="eyebrow">Übergabe</div>
      {u === undefined ? <p className="muted">Einen Moment …</p> : !u ? (
        <>
          <h1>Kein gültiger Übergabe-Link</h1>
          <p className="muted">Der Link ist unvollständig oder abgelaufen. Du kannst den Chat auch einfach so starten.</p>
          <div className="row"><a className="btn solid" href="/app">Zum Selfpublishbot</a></div>
        </>
      ) : (
        <>
          <h1>{u.von.figur} vom {u.von.name} hat dir das mitgegeben</h1>
          <div className="ok" style={{ whiteSpace: 'pre-wrap' }}>{u.text}</div>
          <p className="muted">Die Zusammenfassung steckt nur in deinem Link und wird nicht gespeichert. Mit dem Knopf geht sie als erste Nachricht in den Chat mit Bernd – vorher meldest du dich ggf. kostenlos an. {u.von.name} und der Selfpublishbot gehören beide zur Dr. Hofeditz Real Estate GmbH.</p>
          <div className="row">
            <button className="btn solid" onClick={weiter}>Mit Bernd weitermachen</button>
            <a className="btn" href="/">Verwerfen</a>
          </div>
        </>
      )}
    </main>
  );
}
