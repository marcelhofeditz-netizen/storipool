// Nur serverseitig: Freigaben für Verlage (Autor) und Manuskript-Liste/Interesse (Verlag). Regeln in ./verlage.ts.
import { createServiceClient } from './supabase';
import { mailSenden } from './mail';
import { adminListe } from './admin';
import { eigenesBuch, kapitelLaden } from './buecher';
import { BOT, UEBERGABE_ARTEN } from './partner-config';
import type { PartnerProfil } from './partnerbereich-dienst';
import { exposePruefen, interesseNachrichtPruefen, leseprobeWaehlen, passtZumProgramm, VERLAGE_EINWILLIGUNG_VERSION } from './verlage';
import { woerterZahl } from './info';

const db = () => createServiceClient();

/** Autor gibt sein Buch für Verlage frei (oder aktualisiert Exposé/Leseprobe). Benachrichtigt passende freigeschaltete Verlage einmal. */
export async function freigeben(userId: string, buchId: string, o: { expose: string; leseprobe?: number[] }) {
  const buch = await eigenesBuch(db(), userId, buchId);
  const e = exposePruefen(o.expose);
  if (e.fehler) throw new Error(e.fehler);
  const kapitel = await kapitelLaden(db(), buchId);
  const l = leseprobeWaehlen(o.leseprobe, kapitel.map((k) => k.nr));
  if (l.fehler) throw new Error(l.fehler);
  const { data: alt } = await db().from('spb_verlagsfreigaben').select('id, aktiv').eq('buch_id', buchId).maybeSingle();
  const jetzt = new Date().toISOString();
  const { data, error } = await db().from('spb_verlagsfreigaben').upsert({
    buch_id: buchId, user_id: userId, expose: e.text, leseprobe: l.kapitel, einwilligung_version: VERLAGE_EINWILLIGUNG_VERSION,
    einwilligung_at: jetzt, aktiv: true, updated_at: jetzt,
  }, { onConflict: 'buch_id' }).select('id').single();
  if (error || !data) throw new Error('Freigabe nicht gespeichert');
  let benachrichtigt = 0;
  if (!alt?.aktiv) {
    const passende = (await aktiveVerlage()).filter((p) => passtZumProgramm(buch.genre, p.leistungen)).slice(0, 50);
    for (const p of passende) {
      await mailSenden({ von: BOT.mailVon, an: [p.email], betreff: `Neues Manuskript: „${buch.titel}“${buch.genre ? ` (${buch.genre})` : ''}`,
        text: [`Hallo ${p.name.split(' ')[0]},`, '', `im ${BOT.name} ist ein neues Manuskript freigegeben, das zu deinem Programm passen könnte:`, '',
          `„${buch.titel}“ von ${buch.autor}${buch.genre ? ` · ${buch.genre}` : ''}`, '', e.text.slice(0, 500) + (e.text.length > 500 ? ' …' : ''), '',
          `Exposé und Leseprobe: ${BOT.origin}/partner/manuskript/${data.id}`, '', `${BOT.name} ist ein Angebot der ${BOT.betreiber}.`].join('\n'),
      }).then(() => { benachrichtigt++; }).catch(() => null);
    }
  }
  return { freigegeben: true, freigabe_id: data.id as string, leseprobe: l.kapitel, verlage_benachrichtigt: benachrichtigt };
}

export async function zurueckziehen(userId: string, buchId: string) {
  await eigenesBuch(db(), userId, buchId);
  const { data } = await db().from('spb_verlagsfreigaben').update({ aktiv: false, updated_at: new Date().toISOString() }).eq('buch_id', buchId).eq('user_id', userId).select('id');
  return { zurueckgezogen: Boolean(data?.length) };
}

export async function standAutor(userId: string, buchId: string) {
  await eigenesBuch(db(), userId, buchId);
  const { data: f } = await db().from('spb_verlagsfreigaben').select('id, aktiv, leseprobe, expose, updated_at').eq('buch_id', buchId).eq('user_id', userId).maybeSingle();
  const verlage = await aktiveVerlage();
  if (!f) return { freigegeben: false, freigeschaltete_verlage: verlage.length };
  const { data: i } = await db().from('spb_verlagsinteressen').select('nachricht, created_at, partner:spb_partner(name, firma, art, website)').eq('freigabe_id', f.id).order('created_at', { ascending: false });
  return {
    freigegeben: f.aktiv, leseprobe: f.leseprobe, expose: f.expose, freigeschaltete_verlage: verlage.length,
    interesse: (i ?? []).map((x) => {
      const p = x.partner as unknown as { name: string; firma: string | null; art: keyof typeof UEBERGABE_ARTEN; website: string | null } | null;
      return { von: p ? `${p.firma ?? p.name} (${UEBERGABE_ARTEN[p.art]?.titel ?? p.art})` : 'Verlag', website: p?.website ?? null, nachricht: x.nachricht, am: x.created_at };
    }),
  };
}

async function aktiveVerlage(): Promise<PartnerProfil[]> {
  const { data } = await db().from('spb_partner').select('id, art, name, firma, email, erlaubnis, aktiv, telefon, website, region, beschreibung, leistungen, preise, eingeladen_at, profil_aktualisiert_at, created_at').eq('aktiv', true);
  return (data ?? []) as PartnerProfil[];
}

/** Für den Verlag: aktive Freigaben, die zum Programm passen (Admin: alle). */
export async function manuskripteFuer(p: PartnerProfil | null, alle = false) {
  const { data } = await db().from('spb_verlagsfreigaben').select('id, expose, updated_at, buch:spb_buecher(id, titel, autor, genre, siegel, status)').eq('aktiv', true).order('updated_at', { ascending: false }).limit(200);
  const { data: meine } = p ? await db().from('spb_verlagsinteressen').select('freigabe_id').eq('partner_id', p.id) : { data: [] };
  const gemeldet = new Set((meine ?? []).map((m) => m.freigabe_id as string));
  return (data ?? []).map((f) => ({ f, b: f.buch as unknown as { id: string; titel: string; autor: string; genre: string | null; siegel: string | null; status: string } | null }))
    .filter(({ b }) => b && b.status !== 'gesperrt' && (alle || passtZumProgramm(b.genre, p?.leistungen)))
    .map(({ f, b }) => ({ id: f.id as string, titel: b!.titel, autor: b!.autor, genre: b!.genre, siegel: b!.siegel, kurz: String(f.expose).slice(0, 280), am: f.updated_at as string, interesse_gemeldet: gemeldet.has(f.id as string) }));
}

export async function manuskript(freigabeId: string) {
  if (!/^[0-9a-f-]{36}$/i.test(freigabeId)) return null;
  const { data: f } = await db().from('spb_verlagsfreigaben').select('id, buch_id, expose, leseprobe, aktiv, buch:spb_buecher(titel, autor, genre, siegel, status)').eq('id', freigabeId).maybeSingle();
  if (!f || !f.aktiv) return null;
  const b = f.buch as unknown as { titel: string; autor: string; genre: string | null; siegel: string | null; status: string };
  if (!b || b.status === 'gesperrt') return null;
  const kapitel = await kapitelLaden(db(), f.buch_id as string);
  const probe = kapitel.filter((k) => (f.leseprobe as number[]).includes(k.nr));
  return { id: f.id as string, ...b, expose: f.expose as string, woerter_gesamt: kapitel.reduce((s, k) => s + woerterZahl(k.text), 0), kapitel_anzahl: kapitel.length, leseprobe: probe.map((k) => ({ nr: k.nr, titel: k.titel, text: k.text })) };
}

/** Verlag meldet Interesse: Mail an den Autor (Kontakt des Verlags), Kopie ans Team. Autor-E-Mail sieht der Verlag nie. */
export async function interesseMelden(p: PartnerProfil, freigabeId: string, nachricht: string) {
  if (!p.aktiv) return { ok: false as const, fehler: 'Erst nach Freischaltung möglich.' };
  const n = interesseNachrichtPruefen(nachricht);
  if (n.fehler) return { ok: false as const, fehler: n.fehler };
  const { data: f } = await db().from('spb_verlagsfreigaben').select('id, user_id, aktiv, buch:spb_buecher(titel, autor)').eq('id', freigabeId).maybeSingle();
  if (!f?.aktiv) return { ok: false as const, fehler: 'Das Manuskript ist nicht mehr freigegeben.' };
  const { error } = await db().from('spb_verlagsinteressen').insert({ freigabe_id: f.id, partner_id: p.id, nachricht: n.text });
  if (error) return { ok: false as const, fehler: error.code === '23505' ? 'Du hast für dieses Manuskript schon Interesse gemeldet.' : 'Nicht gespeichert.' };
  const { data: u } = await db().auth.admin.getUserById(f.user_id as string);
  const b = f.buch as unknown as { titel: string; autor: string };
  const absender = p.firma ? `${p.firma} (${p.name})` : p.name;
  if (u?.user?.email) {
    await mailSenden({ von: BOT.mailVon, an: [u.user.email], antwortAn: p.email, betreff: `${absender} interessiert sich für „${b.titel}“`,
      text: [`Hallo ${b.autor.split(' ')[0]},`, '', `${absender} – ${UEBERGABE_ARTEN[p.art]?.titel ?? p.art}${p.website ? `, ${p.website}` : ''} – hat Exposé und Leseprobe von „${b.titel}“ gelesen und schreibt dir:`, '',
        n.text, '', `Wenn du magst, antworte einfach auf diese Mail – sie geht direkt an ${absender}. Deine Adresse sieht der Verlag erst, wenn du antwortest.`,
        'Die Rechte an deinem Buch bleiben bei dir. Bevor du etwas unterschreibst, lass dir den Vertrag in Ruhe erklären (z. B. vom Verband deutscher Schriftsteller oder einer Anwältin für Urheberrecht).', '',
        'Viele Grüße', BOT.name, '', `${BOT.name} ist ein Angebot der ${BOT.betreiber}.`].join('\n'),
    }).catch(() => null);
  }
  await mailSenden({ von: BOT.mailVon, an: adminListe().slice(0, 1), betreff: `${BOT.name}: Interesse von ${absender} an „${b.titel}“`, text: n.text }).catch(() => null);
  return { ok: true as const };
}
