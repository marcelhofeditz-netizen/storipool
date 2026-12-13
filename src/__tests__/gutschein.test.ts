import { describe, expect, it } from 'vitest';
import { gutscheinPdf, neuerCode, sauber } from '../lib/gutschein';

describe('Gutschein', () => {
  it('Code hat das Format SPB-XXXX-XXXX ohne verwechselbare Zeichen', () => {
    for (let i = 0; i < 50; i++) expect(neuerCode()).toMatch(/^SPB-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
  });
  it('sauber entfernt Emojis und kürzt', () => {
    expect(sauber('Für Oma 🎄 „Hilde“', 100)).toBe('Für Oma  „Hilde“');
    expect(sauber('x'.repeat(500), 10)).toHaveLength(10);
    expect(sauber(undefined, 10)).toBe('');
  });
  it('PDF wird erzeugt', async () => {
    const pdf = await gutscheinPdf({ paket: 'komplett', wert_cent: 19900, fuer: 'Opa', von: null, nachricht: null, code: 'SPB-AAAA-BBBB', created_at: '' });
    expect(Buffer.from(pdf.slice(0, 4)).toString()).toBe('%PDF');
  });
});
