import { describe, expect, it } from 'vitest';
import { MAX_BUDGET_MS, MAX_SEK_JE_AUFRUF, MAX_SEK_JE_TAG, MAX_VERSUCHE, ausschnittErlaubt, budgetMs, schaetzungStattSuche } from '@/lib/leserunde/bremse';

describe('Kostenbremse Leserunde-Abgleich', () => {
  it('nach zwei Versuchen gilt die Schätzung', () => {
    expect(MAX_VERSUCHE).toBe(2);
    expect(schaetzungStattSuche(undefined)).toBe(false);
    expect(schaetzungStattSuche(1)).toBe(false);
    expect(schaetzungStattSuche(2)).toBe(true);
    expect(schaetzungStattSuche(5)).toBe(true);
  });

  it('Aufrufbudget in Sekunden Audio und Zeit', () => {
    expect(ausschnittErlaubt({ bisher: 0, dauer: 300, maxSek: 600, vergangenMs: 0, budgetMs: 180_000 })).toBe(true);
    expect(ausschnittErlaubt({ bisher: 420, dauer: 300, maxSek: 600, vergangenMs: 0, budgetMs: 180_000 })).toBe(false);
    expect(ausschnittErlaubt({ bisher: 0, dauer: 120, maxSek: 600, vergangenMs: 181_000, budgetMs: 180_000 })).toBe(false);
  });

  it('Zeitbudget bleibt deutlich unter dem Funktionslimit', () => {
    expect(budgetMs('230')).toBe(200_000);
    expect(budgetMs(null)).toBe(180_000);
    expect(budgetMs('abc')).toBe(180_000);
    expect(MAX_BUDGET_MS).toBeLessThanOrEqual(200_000);
  });

  it('Tagesbudget kostet höchstens rund 0,36 $ am Tag', () => {
    expect((MAX_SEK_JE_TAG / 60) * 0.006).toBeLessThanOrEqual(0.4);
    expect(MAX_SEK_JE_AUFRUF).toBeLessThanOrEqual(MAX_SEK_JE_TAG);
  });
});
