import { cookies } from 'next/headers';
import { createServiceClient } from '@/lib/supabase';
import { cookieNutzer } from '@/lib/web-nutzer';
import { loginAbschliessen, loginAktiv } from '@/lib/instagram';
import { SELFPUBLISHBOT_ORIGIN } from '@/lib/info';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const state = jar.get('spb_ig_state')?.value;
  jar.delete('spb_ig_state');
  const u = await cookieNutzer();
  const code = url.searchParams.get('code');
  if (!loginAktiv() || !u || !code || !state || url.searchParams.get('state') !== state) return Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/app?instagram=fehler`, 303);
  try {
    await loginAbschliessen(createServiceClient(), u.id, code, `${SELFPUBLISHBOT_ORIGIN}/api/instagram/zurueck`);
    return Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/app?instagram=verbunden`, 303);
  } catch { return Response.redirect(`${SELFPUBLISHBOT_ORIGIN}/app?instagram=fehler`, 303); }
}
