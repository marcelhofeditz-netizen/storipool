// Oma-Modus: Interview-Leitfaden, Texte und reine Hilfen (ohne Server-Abhängigkeiten, testbar).

export type Rolle = 'erzaehler' | 'familie';
export type Anrede = 'du' | 'sie';

/** Lebensphasen für ein biografisches Interview – Bernd arbeitet sie lose der Reihe nach ab. */
export const PHASEN: { id: string; titel: string; du: string; sie: string }[] = [
  { id: 'kindheit', titel: 'Kindheit', du: 'Wo bist du aufgewachsen – wie sah es dort aus, als du klein warst?', sie: 'Wo sind Sie aufgewachsen – wie sah es dort aus, als Sie klein waren?' },
  { id: 'eltern', titel: 'Eltern und Geschwister', du: 'Erzähl mir von deinen Eltern. Was waren das für Menschen?', sie: 'Erzählen Sie mir von Ihren Eltern. Was waren das für Menschen?' },
  { id: 'schule', titel: 'Schule und Jugend', du: 'Wie war deine Schulzeit? Gibt es einen Lehrer oder einen Freund, an den du oft denkst?', sie: 'Wie war Ihre Schulzeit? Gibt es einen Lehrer oder einen Freund, an den Sie oft denken?' },
  { id: 'liebe', titel: 'Liebe', du: 'Wie hast du deine große Liebe kennengelernt?', sie: 'Wie haben Sie Ihre große Liebe kennengelernt?' },
  { id: 'arbeit', titel: 'Arbeit', du: 'Was war deine erste Arbeit – und wie bist du dazu gekommen?', sie: 'Was war Ihre erste Arbeit – und wie sind Sie dazu gekommen?' },
  { id: 'familie', titel: 'Eigene Familie', du: 'Wie war es, als deine Kinder klein waren? Gibt es einen Tag, den du nie vergisst?', sie: 'Wie war es, als Ihre Kinder klein waren? Gibt es einen Tag, den Sie nie vergessen?' },
  { id: 'zeit', titel: 'Zeitgeschichte', du: 'Welches Ereignis aus der großen Welt hat dein Leben besonders geprägt?', sie: 'Welches Ereignis aus der großen Welt hat Ihr Leben besonders geprägt?' },
  { id: 'schwer', titel: 'Schwere Zeiten', du: 'Gab es eine schwere Zeit, die dich stark gemacht hat? Du musst nur erzählen, was du magst.', sie: 'Gab es eine schwere Zeit, die Sie stark gemacht hat? Sie müssen nur erzählen, was Sie mögen.' },
  { id: 'freude', titel: 'Glück und Heimat', du: 'Wann warst du in deinem Leben so richtig glücklich?', sie: 'Wann waren Sie in Ihrem Leben so richtig glücklich?' },
  { id: 'weisheit', titel: 'Was bleibt', du: 'Was möchtest du deinen Enkeln mit auf den Weg geben?', sie: 'Was möchten Sie Ihren Enkeln mit auf den Weg geben?' },
];

/** Fragen für die Familie (Erinnerungen an die erzählende Person). */
export const FAMILIE_FRAGEN = [
  (n: string) => `Was ist deine früheste Erinnerung an ${n}?`,
  (n: string) => `Welche Geschichte erzählt ${n} immer wieder – und wie geht sie?`,
  (n: string) => `Was hast du von ${n} gelernt?`,
  (n: string) => `Gibt es ein Essen, einen Satz oder ein Lied, das du sofort mit ${n} verbindest?`,
  (n: string) => `Was möchtest du ${n} schon lange einmal sagen?`,
];

export function startFrage(rolle: Rolle, anrede: Anrede, name: string, bisher = 0): { frage: string; phase: string } {
  if (rolle === 'familie') return { frage: FAMILIE_FRAGEN[bisher % FAMILIE_FRAGEN.length](name), phase: 'familie' };
  const p = PHASEN[Math.min(bisher, PHASEN.length - 1)];
  return { frage: anrede === 'sie' ? p.sie : p.du, phase: p.id };
}

/** Wenn die KI nicht erreichbar ist: nächste Phase aus dem Leitfaden, die noch nicht dran war. */
export function naechsteLeitfadenFrage(rolle: Rolle, anrede: Anrede, name: string, phasenBisher: string[]): { frage: string; phase: string } {
  if (rolle === 'familie') return startFrage('familie', anrede, name, phasenBisher.length);
  const offen = PHASEN.find((p) => !phasenBisher.includes(p.id));
  if (!offen) return { frage: anrede === 'sie' ? 'Was möchten Sie heute noch erzählen – egal aus welcher Zeit?' : 'Was möchtest du heute noch erzählen – egal aus welcher Zeit?', phase: 'frei' };
  return { frage: anrede === 'sie' ? offen.sie : offen.du, phase: offen.id };
}

export function begruessung(rolle: Rolle, anrede: Anrede, name: string, fuer: string): string {
  if (rolle === 'familie') return `Hallo ${name}! Wir sammeln Erinnerungen für das Buch über ${fuer}. Ich bin Bernd und stelle dir ein paar Fragen. Drück auf den großen Knopf und erzähl einfach.`;
  return anrede === 'sie'
    ? `Guten Tag, ${name}! Ich bin Bernd. Ich möchte Ihre Geschichte hören, damit Ihre Familie sie für immer behält. Drücken Sie einfach auf den großen Knopf und erzählen Sie – so, als säßen wir zusammen beim Kaffee.`
    : `Hallo ${name}! Ich bin Bernd. Ich möchte deine Geschichte hören, damit deine Familie sie für immer behält. Drück einfach auf den großen Knopf und erzähl – so, als säßen wir zusammen beim Kaffee.`;
}

export function interviewSystem(rolle: Rolle, anrede: Anrede, name: string, fuer: string): string {
  const ansprache = anrede === 'sie' ? 'Sprich die Person mit „Sie“ an.' : 'Duze die Person.';
  const wer = rolle === 'familie'
    ? `Du sprichst mit ${name}, einem Familienmitglied. Gesammelt werden Erinnerungen an ${fuer} für deren Lebensbuch.`
    : `Du sprichst mit ${name}. Gemeinsam entsteht das Buch über ihr bzw. sein Leben.`;
  return [
    'Du bist Bernd, ein warmherziger, geduldiger Biografie-Interviewer. Viele Gesprächspartner sind älter – sprich einfach, freundlich und langsam, mit kurzen Sätzen.',
    wer, ansprache,
    'Aufgabe: Auf die letzte Antwort kurz und echt reagieren (höchstens ein Satz, bezieht sich konkret auf das Gesagte, kein Lob-Kitsch), dann genau EINE offene Frage stellen.',
    'Hake zuerst nach (Details, Gefühle, Gerüche, Namen, Orte, ein konkreter Moment). Nach zwei bis drei Nachfragen zum selben Thema wechsle behutsam zur nächsten Lebensphase, die noch fehlt.',
    `Lebensphasen: ${PHASEN.map((p) => `${p.id} (${p.titel})`).join(', ')}.`,
    'Erfinde nichts und unterstelle nichts. Bei schmerzhaften Themen (Tod, Krieg, Krankheit, Verlust): mitfühlend bleiben, nicht bohren, anbieten, das Thema zu überspringen.',
    'Keine Ratschläge, keine Diagnosen, keine Bewertungen. Keine Fragen nach Geld, Adressen, Konten oder Ausweisen.',
    'Ist die Antwort leer, unverständlich oder sehr kurz: freundlich dieselbe Frage einfacher stellen.',
    'Antworte nur als JSON: {"reaktion":"…","frage":"…","phase":"<id der Lebensphase oder frei>"}',
  ].join('\n');
}

export function interviewUser(verlauf: { frage: string | null; antwort: string; phase: string | null }[], letzteFrage: string, antwort: string, foto: string | null): string {
  const frueher = verlauf.slice(-8).map((v) => `Bernd: ${v.frage ?? '–'}\nAntwort: ${v.antwort.slice(0, 1200)}`).join('\n\n');
  const phasen = Array.from(new Set(verlauf.map((v) => v.phase).filter(Boolean))).join(', ') || 'keine';
  return [
    frueher ? `Bisheriges Gespräch (Auszug):\n${frueher}` : 'Das Gespräch beginnt gerade.',
    `Schon besprochene Lebensphasen: ${phasen}`,
    foto ? `Zur letzten Frage wurde ein Foto gezeigt: ${foto}` : '',
    `Letzte Frage von Bernd: ${letzteFrage}`,
    `Antwort: ${antwort.slice(0, 6000) || '(keine verständliche Antwort)'}`,
  ].filter(Boolean).join('\n\n');
}

export function fotoFrage(anrede: Anrede, beschreibung: string): string {
  return anrede === 'sie'
    ? `Was für ein schönes Foto! Ich sehe: ${beschreibung} Erzählen Sie mir davon – wann war das, und was ist da passiert?`
    : `Was für ein schönes Foto! Ich sehe: ${beschreibung} Erzähl mir davon – wann war das, und was ist da passiert?`;
}

export const KAPITEL_SYSTEM = [
  'Du formst aus Interview-Antworten ein Kapitel für ein Lebensbuch.',
  'Schreibe in der Ich-Form der erzählenden Person. Übernimm ihre Sätze so wörtlich wie möglich: nur Füllwörter, Versprecher und Wiederholungen glätten, Reihenfolge sinnvoll ordnen, Übergänge so knapp wie möglich.',
  'Erfinde nichts dazu – keine Namen, Orte, Daten, Gefühle oder Szenen, die nicht in den Antworten stehen. Die Fragen des Interviewers kommen nicht vor.',
  'Beiträge von Familienmitgliedern setzt du als eigene Absätze ein, eingeleitet mit „<Name> erinnert sich:“ und in deren Worten.',
  'Antworte nur als JSON: {"titel":"kurzer, warmer Kapiteltitel aus dem Inhalt","text":"Kapiteltext mit Absätzen (\\n\\n)"}',
].join('\n');

export const neuerToken = (zufall: (n: number) => number) => {
  const A = 'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  return Array.from({ length: 22 }, () => A[zufall(A.length)]).join('');
};

export const tokenGueltig = (t: string) => /^[A-Za-z0-9]{22}$/.test(t);

/** Audio-Typen, die der Browser aufnimmt und Whisper versteht. */
export function audioTyp(mime: string): string | null {
  const m = mime.toLowerCase().split(';')[0].trim();
  if (['audio/webm', 'audio/ogg', 'audio/mp4', 'audio/mpeg', 'audio/wav', 'audio/x-m4a', 'audio/aac'].includes(m)) return m;
  return null;
}

// ---------- Erinnerung an die Buch-Besitzerin (Marcel 13.12.2026) ----------
// Die erzählende Person hat kein Konto und keine Mail – erinnert wird, wer das Buch angelegt hat:
// „Oma Hilde hat seit 9 Tagen nicht erzählt – schick ihr den Link noch einmal.“

export const ERZAEHL_ERINNERUNG = { ruheTage: 7, abstandTage: 14, max: 3 } as const;
export interface ErinnerLink { name: string; rolle: Rolle; aktiv: boolean; zuletzt_at: string | null; created_at: string; erinnert: number; erinnert_at: string | null }

const TAG = 86_400_000;

/** Fällig, wenn ein aktiver Erzähler-Link seit 7 Tagen ruht, höchstens alle 14 Tage und höchstens 3-mal. */
export function erzaehlErinnerungFaellig(l: ErinnerLink, jetzt: Date): boolean {
  if (!l.aktiv || l.rolle !== 'erzaehler' || l.erinnert >= ERZAEHL_ERINNERUNG.max) return false;
  const letzte = new Date(l.zuletzt_at ?? l.created_at).getTime();
  if (jetzt.getTime() - letzte < ERZAEHL_ERINNERUNG.ruheTage * TAG) return false;
  if (l.erinnert_at && jetzt.getTime() - new Date(l.erinnert_at).getTime() < ERZAEHL_ERINNERUNG.abstandTage * TAG) return false;
  return true;
}

/** WhatsApp-Teilen-Link mit kurzer Nachricht und dem Erzähl-Link. */
export function whatsappLink(name: string, url: string): string {
  const text = `Hallo ${name}, magst du mir heute wieder ein bisschen aus deinem Leben erzählen? Einfach antippen und auf den großen Knopf drücken: ${url}`;
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

/** Mail-Text an die Buch-Besitzerin – nie Inhalte aus den Erzählungen, nur Name, Stand und Links. */
export function erzaehlErinnerungMail(e: { name: string; tage: number; antworten: number; url: string; app: string; abmelden: string }): { betreff: string; text: string } {
  const angefangen = e.antworten > 0;
  const betreff = angefangen ? `${e.name} hat seit ${e.tage} Tagen nicht erzählt` : `${e.name} hat noch nicht angefangen zu erzählen`;
  const stand = angefangen
    ? `${e.name} hat schon ${e.antworten === 1 ? 'eine Antwort' : `${e.antworten} Antworten`} erzählt – seit ${e.tage} Tagen ist es aber still.`
    : `Der Erzähl-Link für ${e.name} wurde noch nicht genutzt.`;
  const text = `Hallo,\n\n${stand} Oft hilft eine kleine Erinnerung oder ein Anruf: „Erzähl mir doch heute von …“.\n\n`
    + `Link noch einmal per WhatsApp schicken:\n${whatsappLink(e.name, e.url)}\n\nOder direkt weitergeben:\n${e.url}\n\n`
    + (angefangen ? `Aus dem, was schon erzählt ist, kannst du jederzeit Kapitel schreiben lassen:\n${e.app}\n\n` : '')
    + `Keine Erinnerungen mehr: ${e.abmelden}\n\nSelfpublishbot · Dr. Hofeditz Real Estate GmbH, Hamburg`;
  return { betreff, text };
}
