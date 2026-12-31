import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Seite nicht gefunden · Selfpublishbot', robots: { index: false } };

/** Vertippte oder alte Adresse: auf Deutsch und mit Weg zurück (Bot-Wache 31.12.2026). */
export default function NichtGefunden() {
  return (
    <>
      <h1>Diese Seite gibt es nicht.</h1>
      <p>Vielleicht ist der Link alt oder vertippt. Hier geht es weiter:</p>
      <div className="row"><a className="btn solid" href="/#chat">Mit Bernd schreiben</a></div>
      <p><a href="/app">Meine Bücher</a> · <a href="/#tools">Kostenlose Werkzeuge</a> · <a href="/connector">Claude &amp; ChatGPT</a></p>
    </>
  );
}
