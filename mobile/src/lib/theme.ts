// Selfpublishbot-CI (Dez. 2026): maximal clean – Weiß, Schwarz, viel Luft, wenig Text (wie die Leserunde).
// Design 12/2026: weiß, flach, Akzent = Augenfarbe der Figur (#E05BD0). Namen bleiben (schwarz = Hintergrund, weiss = Text), Werte sind hell.
export const C = {
  schwarz: '#FFFFFF',
  weiss: '#1D1D1F',
  grau: '#6E6E73',
  dunkel: '#F5F5F7',
  linie: '#E5E5EA',
  gruen: '#E05BD0',
  gold: '#1D1D1F',
  fehler: '#D70015',
};
export const SERIF = undefined as unknown as string; // Systemschrift (Helvetica/Roboto) statt Serif
// Keine Uppercase-Überschriften mehr (Design 12/2026)
export const eyebrow = { fontSize: 13, letterSpacing: 0, color: C.grau, fontWeight: '600' as const };
export const titel = { fontSize: 32, fontWeight: '800' as const, color: C.weiss, letterSpacing: -0.5 };
