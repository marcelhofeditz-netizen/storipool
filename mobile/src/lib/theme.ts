// Selfpublishbot-CI: magische Bibliothek – Nachtblau/Schwarz, Bernstein-Gold (#F2B544), Pergament.
export const C = {
  schwarz: '#0B0A12',
  weiss: '#F4EBD8',
  grau: '#A79E8E',
  dunkel: '#15131F',
  linie: '#2A2636',
  gold: '#F2B544',
  fehler: '#FF8A8A',
};
export const SERIF = 'Georgia';
export const eyebrow = { fontSize: 11, letterSpacing: 2.4, textTransform: 'uppercase' as const, color: C.gold, fontWeight: '600' as const };
export const titel = { fontSize: 30, fontWeight: '600' as const, color: C.weiss, fontFamily: SERIF, letterSpacing: -0.3 };
