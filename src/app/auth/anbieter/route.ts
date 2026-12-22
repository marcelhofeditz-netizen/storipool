import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase';
import { requestOrigin } from '@/lib/http';
import { safeNext } from '@/lib/redirect';
import { ANBIETER_NEXT_COOKIE, aktiveAnbieter, istAnbieter } from '@/lib/anbieter';

/** Start „Weiter mit Google/Apple“: nur eigene Formulare und aktive Anbieter, Rücksprung nach /auth/callback. */
export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && new URL(origin).host !== new URL(req.url).host) return new NextResponse('Forbidden', { status: 403 });
  const form = await req.formData();
  const next = safeNext(String(form.get('next') ?? ''));
  const anbieter = String(form.get('anbieter') ?? '');
  const fehler = () => NextResponse.redirect(new URL(`/login?fehler=anbieter&next=${encodeURIComponent(next)}`, req.url), 303);
  if (!istAnbieter(anbieter) || !(await aktiveAnbieter()).includes(anbieter)) return fehler();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: anbieter,
    options: { redirectTo: `${requestOrigin(req)}/auth/callback`, skipBrowserRedirect: true, ...(anbieter === 'google' ? { queryParams: { prompt: 'select_account' } } : {}) },
  });
  if (error || !data?.url) {
    console.error('[login] Anbieter nicht gestartet', { anbieter, status: error?.status, code: error?.code });
    return fehler();
  }
  const store = await cookies();
  const opt = { httpOnly: true, secure: true, sameSite: 'lax' as const, maxAge: 900, path: '/' };
  store.set(ANBIETER_NEXT_COOKIE, next, opt);
  // Hinweis auf AGB und Datenschutz steht direkt an den Knöpfen – Fassung wird nach der Anmeldung gespeichert
  store.set('fb_login_zustimmung', '1', opt);
  return NextResponse.redirect(data.url, 303);
}
