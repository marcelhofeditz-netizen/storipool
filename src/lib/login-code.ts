// Login-Code per eigener Mail (Resend) statt der Supabase-Standardmail, die nur einen
// Bestätigungslink enthält und über Supabase-SMTP nur begrenzt zugestellt wird (04.12.2026, wie Finanzenbot).
// Der Code kommt aus auth.admin.generateLink (der Link wird nicht verschickt) und wird mit verifyOtp(type 'email') geprüft.
import { createHash } from 'crypto';
import { createServiceClient } from './supabase';
import { mailEingerichtet, mailSenden } from './mail';

export const SENDE_ABSTAND_MS = 60_000;
export const MAX_PRO_STUNDE = 5;

/** Absender: eigene Domain; solange selfpublishbot.de bei Resend nicht verifiziert ist, die Mutter-Domain. */
export const ABSENDER = [
  process.env.SELFPUBLISHBOT_LOGIN_FROM ?? 'Selfpublishbot <login@selfpublishbot.de>',
  'Selfpublishbot <login@offmarketpool.de>',
];

/** Reine Regel: darf an diese E-Mail jetzt ein Code gehen? */
export function darfSenden(versendet: Date[], jetzt = new Date()): boolean {
  const t = jetzt.getTime();
  const letzteStunde = versendet.filter((d) => t - d.getTime() < 3_600_000);
  if (letzteStunde.length >= MAX_PRO_STUNDE) return false;
  return !letzteStunde.some((d) => t - d.getTime() < SENDE_ABSTAND_MS);
}

export function codeMailText(code: string): { betreff: string; text: string } {
  return {
    betreff: `${code} ist dein Selfpublishbot-Code`,
    text: [
      'Hallo,',
      '',
      `dein Anmelde-Code für den Selfpublishbot: ${code}`,
      '',
      'Gib ihn im geöffneten Fenster ein. Der Code gilt eine Stunde und nur einmal.',
      'Du hast keinen Code angefordert? Dann ignoriere diese Mail einfach.',
      '',
      'Bernd, der Bücherwurm vom Selfpublishbot',
      'selfpublishbot.de',
    ].join('\n'),
  };
}

const hash = (email: string) => createHash('sha256').update(email.trim().toLowerCase()).digest('hex');

/**
 * Schickt einen Code per Resend. Ergebnis:
 * 'ok' gesendet · 'limit' zu oft · 'aus' Versand nicht eingerichtet/fehlgeschlagen (Aufrufer fällt auf Supabase zurück).
 */
export async function loginCodeSenden(email: string): Promise<'ok' | 'limit' | 'aus'> {
  if (!(await mailEingerichtet())) return 'aus';
  const db = createServiceClient();
  const h = hash(email);
  const { data: zuletzt } = await db
    .from('spb_login_codes')
    .select('gesendet_at')
    .eq('email_hash', h)
    .gte('gesendet_at', new Date(Date.now() - 3_600_000).toISOString());
  if (!darfSenden((zuletzt ?? []).map((r) => new Date(r.gesendet_at as string)))) return 'limit';

  // Neue Nutzer anlegen (Fehler „existiert schon“ ignorieren)
  const neu = await db.auth.admin.createUser({ email, email_confirm: true });
  if (neu.error && neu.error.status !== 422 && !/already|registered|exists/i.test(neu.error.message)) {
    console.error('[login-code] Nutzer nicht angelegt', { status: neu.error.status, code: neu.error.code });
    return 'aus';
  }
  const { data: link, error } = await db.auth.admin.generateLink({ type: 'magiclink', email });
  const code = link?.properties?.email_otp;
  if (error || !code) {
    console.error('[login-code] Code nicht erzeugt', { status: error?.status, code: error?.code });
    return 'aus';
  }
  const m = codeMailText(code);
  let gesendet = false;
  for (const von of ABSENDER) {
    try {
      await mailSenden({ an: [email], betreff: m.betreff, text: m.text, von });
      gesendet = true;
      break;
    } catch (e) {
      console.warn('[login-code] Versand mit Absender fehlgeschlagen', { von, message: (e as Error).message });
    }
  }
  if (!gesendet) return 'aus';
  await db.from('spb_login_codes').insert({ email_hash: h });
  return 'ok';
}
