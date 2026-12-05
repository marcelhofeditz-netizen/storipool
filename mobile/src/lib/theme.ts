// Selfpublishbot-CI (Dez. 2026): maximal clean – Weiß, Schwarz, viel Luft, wenig Text (wie die Leserunde).
// Die Namen sind historisch: `schwarz` ist der Hintergrund, `weiss` die Schrift, `gold` der Akzent (jetzt Schwarz).
export const C = {
  schwarz: '#FFFFFF',
  weiss: '#0A0A0A',
  grau: '#6B6B6B',
  dunkel: '#F4F4F4',
  linie: '#E5E5E5',
  gold: '#0A0A0A',
  fehler: '#C62828',
};
export const SERIF = undefined as unknown as string; // Systemschrift (Helvetica/Roboto) statt Serif
export const eyebrow = { fontSize: 11, letterSpacing: 3, textTransform: 'uppercase' as const, color: C.grau, fontWeight: '600' as const };
export const titel = { fontSize: 32, fontWeight: '800' as const, color: C.weiss, letterSpacing: -0.5 };
