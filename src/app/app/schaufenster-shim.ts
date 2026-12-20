'use client';
// Schaufenster: beantwortet die API-Aufrufe der Web-App im Browser aus den Beispieldaten (src/lib/schaufenster.ts).
// Wird einmal vor dem ersten Rendern der Kinder installiert, damit auch deren Effekte schon die Beispieldaten sehen.
import { schaufensterAntwort } from '@/lib/schaufenster';

let installiert = false;

export function schaufensterInstallieren(daten: Record<string, unknown>) {
  if (installiert || typeof window === 'undefined') return;
  installiert = true;
  const echt = window.fetch.bind(window);
  window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
    const methode = init?.method ?? (input instanceof Request ? input.method : 'GET');
    let pfad = url;
    try { const u = new URL(url, location.href); if (u.origin !== location.origin) return echt(input, init); pfad = u.pathname + u.search; } catch { return echt(input, init); }
    const a = schaufensterAntwort(daten, pfad, methode);
    if (!a) return echt(input, init);
    return new Response(JSON.stringify(a.body), { status: a.status, headers: { 'content-type': 'application/json; charset=utf-8' } });
  };
}
