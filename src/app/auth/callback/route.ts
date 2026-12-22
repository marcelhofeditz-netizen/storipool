import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import { createClient } from '@/lib/supabase';
import { requestOrigin } from '@/lib/http';
import { safeNext } from '@/lib/redirect';
import { nachLogin } from '@/lib/verbinden-dienst';
import { zustimmungSpeichern } from '@/lib/zustimmung';
import { ANBIETER_NEXT_COOKIE } from '@/lib/anbieter';

export const dynamic = 'force-dynamic';

/** Rückkehr von Google/Apple bzw. aus dem E-Mail-Link: Code gegen Sitzung tauschen (PKCE von Supabase Auth). */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const origin = requestOrigin(req);
  const store = await cookies();
  const gemerkt = store.get(ANBIETER_NEXT_COOKIE)?.value;
  const next = safeNext(url.searchParams.get('next') ?? gemerkt);
  store.delete(ANBIETER_NEXT_COOKIE);
  const code = url.searchParams.get('code');
  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      if (store.get('fb_login_zustimmung')?.value === '1') {
        store.delete('fb_login_zustimmung');
        if (data.user) await zustimmungSpeichern(data.user.id, next);
      }
      return NextResponse.redirect(`${origin}${await nachLogin(next)}`);
    }
    console.warn('[login] Rücksprung abgelehnt', { status: error.status, code: error.code });
  }
  return NextResponse.redirect(`${origin}/login?fehler=${gemerkt ? 'anbieter' : 'senden'}&next=${encodeURIComponent(next)}`);
}
