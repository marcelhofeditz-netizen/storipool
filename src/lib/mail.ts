// Nur serverseitig: E-Mail-Versand über Resend (Region EU).
// Schlüssel: Env RESEND_API_KEY, sonst Supabase-Vault „selfpublishbot_resend_key“ (über spb_geheimnis, nur service_role).
import { createServiceClient } from './supabase';

let schluesselCache: string | null = null;
async function resendKey(): Promise<string | null> {
  if (process.env.RESEND_API_KEY) return process.env.RESEND_API_KEY;
  if (schluesselCache) return schluesselCache;
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) return null;
  const { data, error } = await createServiceClient().rpc('spb_geheimnis', { p_name: 'selfpublishbot_resend_key' });
  if (error || !data) return null;
  schluesselCache = data as string;
  return schluesselCache;
}

export async function mailEingerichtet(): Promise<boolean> {
  return Boolean(await resendKey());
}

export async function mailSenden(m: { an: string[]; betreff: string; text: string; von: string; antwortAn?: string; anhaenge?: { dateiname: string; inhalt: Uint8Array }[] }): Promise<string> {
  const key = await resendKey();
  if (!key) throw new Error('Versand nicht eingerichtet');
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from: m.von,
      to: m.an,
      ...(m.antwortAn ? { reply_to: m.antwortAn } : {}),
      subject: m.betreff,
      text: m.text,
      ...(m.anhaenge?.length ? { attachments: m.anhaenge.map((a) => ({ filename: a.dateiname, content: Buffer.from(a.inhalt).toString('base64') })) } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Versand fehlgeschlagen (${res.status})`);
  return ((await res.json()) as { id: string }).id;
}
