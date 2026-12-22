import type React from 'react';
import type { Anbieter } from '@/lib/anbieter';

const LOGO: Record<Anbieter, React.ReactNode> = {
  google: (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  ),
  apple: (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M16.37 12.78c.02 2.6 2.28 3.46 2.3 3.47-.02.06-.36 1.24-1.19 2.45-.72 1.05-1.46 2.09-2.64 2.11-1.15.02-1.52-.68-2.84-.68-1.32 0-1.73.66-2.82.7-1.13.04-2-1.13-2.72-2.18-1.48-2.14-2.61-6.04-1.09-8.68.75-1.31 2.1-2.14 3.56-2.16 1.11-.02 2.16.75 2.84.75.68 0 1.95-.93 3.29-.79.56.02 2.13.23 3.14 1.71-.08.05-1.87 1.1-1.85 3.3zM14.2 5.8c.6-.73 1-1.74.89-2.75-.86.03-1.91.58-2.53 1.3-.55.64-1.04 1.67-.91 2.66.96.07 1.95-.49 2.55-1.21z" />
    </svg>
  ),
};

/** „Weiter mit Google/Apple“ als Knöpfe eines Formulars – funktioniert ohne JavaScript. */
export function AnbieterKnoepfe({ anbieter, text }: { anbieter: Anbieter[]; text: (name: string) => string }) {
  return (
    <>
      {anbieter.map((a) => (
        <button key={a} className="btn" type="submit" name="anbieter" value={a} formAction="/auth/anbieter" formNoValidate
          style={{ display: 'flex', width: '100%', gap: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
          {LOGO[a]}{text(a === 'google' ? 'Google' : 'Apple')}
        </button>
      ))}
    </>
  );
}
