'use client';

import { useEffect } from 'react';
import { zaehlbareAdresse, zaehlbarerVerweis } from '@/lib/zaehlung';

/**
 * Cookieloser Besucherzähler (Vibe League) mit denselben Zählregeln wie dessen `t.js`:
 * gezählt wird erst, wenn jemand die Seite wirklich sieht (1,5 s sichtbar oder eine Eingabe).
 * Eigener Code statt `t.js`, weil das Skript bei jedem Seitenwechsel die volle Adresse schickt –
 * auf Seiten mit persönlichem Link geht hier nichts raus (Marcel 30.12.2026).
 */
const ENDPUNKT = 'https://zcfptixwloqdrlchnpvp.supabase.co/functions/v1/hit';

type Fenster = Window & { __vlT?: number; vlEvent?: (name: string) => void };

function senden(daten: Record<string, string>) {
  const text = JSON.stringify(daten);
  try {
    if (navigator.sendBeacon?.(ENDPUNKT, new Blob([text], { type: 'text/plain' }))) return;
  } catch { /* fetch versucht es */ }
  try {
    void fetch(ENDPUNKT, { method: 'POST', body: text, keepalive: true, mode: 'no-cors', headers: { 'content-type': 'text/plain' } }).catch(() => {});
  } catch { /* Zählung ist nie wichtiger als die Seite */ }
}

function starten() {
  const w = window as Fenster;
  if (w.__vlT) return;
  w.__vlT = 1;
  if (navigator.webdriver || /^(localhost|127\.|192\.168\.)/.test(location.hostname)) return;

  w.vlEvent = (name) => {
    const u = zaehlbareAdresse(location.href);
    if (u) senden({ u, e: String(name || '') });
  };

  let mensch = false;
  let zuletzt = '';
  let verweis = zaehlbarerVerweis(document.referrer);
  let uhr: ReturnType<typeof setTimeout> | null = null;
  const warten: Record<string, string>[] = [];

  const leeren = () => {
    mensch = true;
    while (warten.length) senden(warten.shift()!);
  };
  const gesehen = () => {
    if (mensch) return;
    if (document.visibilityState !== 'visible') {
      if (uhr) clearTimeout(uhr);
      uhr = null;
    } else if (!uhr) uhr = setTimeout(leeren, 1500);
  };
  const zaehlen = () => {
    const hier = location.href.split('#')[0];
    if (hier === zuletzt) return;
    zuletzt = hier;
    const u = zaehlbareAdresse(hier);
    const r = verweis;
    verweis = '';
    if (!u) return;
    if (mensch) senden({ u, r }); else warten.push({ u, r });
  };

  for (const art of ['pointerdown', 'keydown', 'scroll', 'touchstart']) addEventListener(art, leeren, { once: true, passive: true });
  document.addEventListener('visibilitychange', gesehen);
  for (const art of ['pushState', 'replaceState'] as const) {
    const vorher = history[art];
    history[art] = function (this: History, ...args: Parameters<History['pushState']>) {
      vorher.apply(this, args);
      setTimeout(zaehlen, 0);
    };
  }
  addEventListener('popstate', () => setTimeout(zaehlen, 0));
  zaehlen();
  gesehen();
}

export default function BesucherZaehlung() {
  useEffect(starten, []);
  return null;
}
