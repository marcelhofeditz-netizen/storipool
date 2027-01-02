// Website-Chat auf selfpublishbot.de (/api/web/chat): reine Regeln, getestet in src/__tests__/web-chat.test.ts.
// Ohne Anmeldung nur Beraten und Erklären (nichts wird gespeichert); Bücher speichern erst nach Login.
// Der Verlauf liegt nur im Browser des Nutzers – der Server speichert nichts davon.
import { APP_SYSTEM, type ChatMessage } from './app-chat';

/** Werkzeuge ohne Anmeldung – speichern nichts */
export const WEB_ANON_WERKZEUGE = ['selfpublishbot_info'] as const;
export const WEB_ANON_MAX_NACHRICHTEN = 20;

export const WEB_LOGIN_HINWEIS = 'Dafür muss sich der Nutzer kurz anmelden (E-Mail-Code, kein Passwort). '
  + 'Sag ihm, dass er dafür unter deiner Antwort auf „Speichern und weiterschreiben“ tippen und sich anmelden kann – der bisherige Chat bleibt erhalten. '
  + 'Nach dem Anmelden legt er sein Buch mit einem Tipp auf „Buch anlegen und speichern“ an; versprich nicht, dass das von selbst passiert. '
  + 'Ohne Anmeldung kann man schon die Idee besprechen, Titel und Klappentext entwerfen – gespeichert wird erst im Konto.';

/** Am Handy lag Bernds Frage unter Sätzen zu Speichern, E-Mail-Code und Passwort (Produkt-Wache 01.01.2027). */
export const WEB_ERSTE_ANTWORT = 'Deine erste Antwort hat höchstens 60 Wörter: kurz auf das Erzählte eingehen, dann genau eine Frage zum Buch als letzter Satz. '
  + 'Nichts zu Speichern, Anmelden, E-Mail-Code oder Passwort, außer der Nutzer fragt danach oder will schon etwas sichern. '
  + 'Ab der zweiten Antwort sagst du einmal in einem kurzen Satz, dass noch nichts gespeichert wird und wie der Knopf heißt, danach erst wieder, wenn es gebraucht wird. '
  + 'Die Einzelheiten zum Anmelden erklärst du nur auf Nachfrage.';

/** Eine Gliederung als Tabelle mit fünf Spalten war am Handy vier Bildschirme hoch und nur seitlich lesbar (Bot-Wache 01.01.2027). */
export const WEB_GLIEDERUNG = 'Eine Gliederung schreibst du als nummerierte Liste: je Kapitel der Titel fett, dahinter höchstens ein kurzer Satz. '
  + 'Tabellen nur, wenn der Nutzer eine will, dann mit höchstens drei Spalten und Stichworten statt Sätzen, denn die meisten lesen am Handy. Nennt er selbst mehr Spalten, nimm seine, aber keine dazu.';

export function anonymWerkzeug(name: string): boolean {
  return (WEB_ANON_WERKZEUGE as readonly string[]).includes(name);
}

export function anonymSperre(name: string): string | null {
  return anonymWerkzeug(name) ? null : WEB_LOGIN_HINWEIS;
}

export function zaehleNutzerNachrichten(messages: ChatMessage[]): number {
  return messages.filter((m) => m.role === 'user' && m.content.some((b) => b.type === 'text' || b.type === 'image' || b.type === 'document' || b.type === 'datei')).length;
}

export function webSystem(angemeldet: boolean): string {
  return [
    APP_SYSTEM.replace('Du läufst in der Selfpublishbot-App auf dem Handy.', 'Du läufst als Chat auf der Website selfpublishbot.de (Browser, oft am Handy).'),
    'Die Website hat den Nutzer schon begrüßt – nicht noch einmal begrüßen.',
    angemeldet
      ? 'Der Nutzer ist angemeldet: Alle Werkzeuge stehen zur Verfügung. Zuerst selfpublishbot_meine_buecher aufrufen.'
      : `Der Nutzer ist NICHT angemeldet. Hilf bei Idee, Titel, Gliederung und Klappentext. ${WEB_ERSTE_ANTWORT} Um ein Buch anzulegen und Kapitel zu sichern: ${WEB_LOGIN_HINWEIS}`,
    WEB_GLIEDERUNG,
    'Der Website-Chat ist eine Beta.',
  ].join('\n');
}

/** Nur Anfragen von der eigenen Website (Cookie-Login → CSRF-Schutz). */
export function webOriginErlaubt(origin: string | null, own: string, dev = false): boolean {
  if (!origin || origin === 'null') return false;
  if (origin === own) return true;
  if (/^https:\/\/(www\.)?selfpublishbot\.(de|com)$/.test(origin)) return true;
  return dev && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);
}
