import { randomBytes } from 'crypto';
import { cookies } from 'next/headers';
import { cookieNutzer } from '@/lib/web-nutzer';
import { loginAktiv, loginUrl } from '@/lib/instagram';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** Anmeldung mit Instagram (Weg 2, erst nach Meta-Freigabe aktiv) – nur für angemeldete Nutzer der Web-App */
export async function GET() {
  if (!loginAktiv()) return Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/app?instagram=bald`, 303);
  const u = await cookieNutzer();
  if (!u) return Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/app?instagram=anmelden`, 303);
  const state = randomBytes(16).toString('hex');
  (await cookies()).set('spb_ig_state', state, { httpOnly: true, secure: true, sameSite: 'lax', maxAge: 600, path: '/api/instagram' });
  return Response.redirect(loginUrl(`${SELFPUBLISHBOT_ORIGIN}/api/instagram/zurueck`, state), 303);
}
