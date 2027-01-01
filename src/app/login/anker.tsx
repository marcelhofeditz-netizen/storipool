'use client';
import { useEffect } from 'react';
import { nextMitAnker } from '@/lib/redirect';

/**
 * Links wie /app#konto: Der Teil hinter # kommt nie beim Server an und ging beim Anmelden verloren,
 * man landete im Chat. Hier wandert er in das Rücksprungziel der Formulare.
 */
export function AnkerBehalten() {
  useEffect(() => {
    document.querySelectorAll<HTMLInputElement>('form input[name="next"]').forEach((f) => { f.value = nextMitAnker(f.value, location.hash); });
  }, []);
  return null;
}
