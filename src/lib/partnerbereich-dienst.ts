// Nur serverseitig: Partnerbereich – Profil, Preise, Unterlagen, Anfragen; Admin: Partner anlegen, einladen, freischalten.
// Rechte: angemeldete E-Mail = Partner-E-Mail (eigenes Profil) oder Admin (alle). Reine Regeln in ./partnerbereich.ts.
import { randomUUID } from 'node:crypto';
import { createServiceClient } from './supabase';
import { mailSenden } from './mail';
import { adminListe, istAdmin } from './admin';
import { BOT } from './partner-config';
import { TEAM_FIRMA, UEBERGABE_ARTEN, type UebergabeArt } from './partner-config';
import {
  dateiPfad, dateiPruefen, DATEI_ARTEN, pfadGehoertPartner, preiseBereinigen, profilBereinigen,
  type DateiArt, type PreisPosition, type ProfilEingabe,
} from './partnerbereich';

export const PARTNER_BUCKET = 'spb-partner';
const SPALTEN = 'id, art, name, firma, email, erlaubnis, aktiv, telefon, website, region, beschreibung, leistungen, preise, eingeladen_at, profil_aktualisiert_at, created_at';

export interface PartnerProfil {
  id: string; art: UebergabeArt; name: string; firma: string | null; email: string; erlaubnis: string; aktiv: boolean;
  telefon: string | null; website: string | null; region: string | null; beschreibung: string | null;
  leistungen: string[]; preise: PreisPosition[]; eingeladen_at: string | null; profil_aktualisiert_at: string | null; created_at: string;
}
export interface PartnerDatei { id: string; art: DateiArt; name: string; pfad: string; groesse: number | null; created_at: string; url?: string }

/** Partner-Profile, die zur angemeldeten E-Mail gehören (ohne Team-Zeile). */
export async function partnerFuerEmail(email: string | null | undefined): Promise<PartnerProfil[]> {
  if (!email) return [];
  const { data } = await createServiceClient().from('spb_partner').select(SPALTEN)
    .ilike('email', email.trim()).neq('firma', TEAM_FIRMA).order('created_at');
  return (data ?? []) as PartnerProfil[];
}

/** Zugriff auf ein Profil: eigenes (E-Mail) oder als Admin jedes. Ohne id: das erste eigene. */
export async function partnerMitRecht(email: string | null | undefined, id?: string | null): Promise<PartnerProfil | null> {
  if (!email) return null;
  if (id && istAdmin(email)) {
    const { data } = await createServiceClient().from('spb_partner').select(SPALTEN).eq('id', id).neq('firma', TEAM_FIRMA).maybeSingle();
    return (data as PartnerProfil) ?? null;
  }
  const eigene = await partnerFuerEmail(email);
  return (id ? eigene.find((p) => p.id === id) : eigene[0]) ?? null;
}

export async function partnerListe(): Promise<PartnerProfil[]> {
  const { data } = await createServiceClient().from('spb_partner').select(SPALTEN).neq('firma', TEAM_FIRMA).order('created_at', { ascending: false }).limit(200);
  return (data ?? []) as PartnerProfil[];
}

export async function profilSpeichern(partnerId: string, eingabe: ProfilEingabe & { preise?: unknown }) {
  const { profil, fehler } = profilBereinigen(eingabe);
  if (fehler) return { ok: false as const, fehler };
  const upd: Record<string, unknown> = { ...profil, profil_aktualisiert_at: new Date().toISOString() };
  let hinweise: string[] = [];
  if (eingabe.preise !== undefined) {
    const p = preiseBereinigen(eingabe.preise);
    upd.preise = p.preise;
    hinweise = p.fehler;
  }
  if (upd.leistungen === null) delete upd.leistungen;
  const { error } = await createServiceClient().from('spb_partner').update(upd).eq('id', partnerId);
  if (error) return { ok: false as const, fehler: 'Speichern fehlgeschlagen.' };
  return { ok: true as const, hinweise };
}

export async function dateienListe(partnerId: string, mitLinks = true): Promise<PartnerDatei[]> {
  const db = createServiceClient();
  const { data } = await db.from('spb_partner_dateien').select('id, art, name, pfad, groesse, created_at').eq('partner_id', partnerId).order('created_at', { ascending: false }).limit(200);
  const liste = (data ?? []) as PartnerDatei[];
  if (!mitLinks || !liste.length) return liste;
  const { data: links } = await db.storage.from(PARTNER_BUCKET).createSignedUrls(liste.map((d) => d.pfad), 60 * 60);
  return liste.map((d, i) => ({ ...d, url: links?.[i]?.signedUrl ?? undefined }));
}

/** Schritt 1 des Uploads: signierten Upload-Link erzeugen (Datei geht direkt vom Browser in den Speicher, kein 4,5-MB-Limit). */
export async function uploadVorbereiten(partnerId: string, name: string, groesse: number) {
  const p = dateiPruefen(name, groesse);
  if (!p.ok) return { ok: false as const, fehler: p.fehler };
  const pfad = dateiPfad(partnerId, randomUUID().slice(0, 8), p.name);
  const { data, error } = await createServiceClient().storage.from(PARTNER_BUCKET).createSignedUploadUrl(pfad);
  if (error || !data) return { ok: false as const, fehler: 'Upload gerade nicht möglich.' };
  return { ok: true as const, pfad, token: data.token, url: data.signedUrl };
}

/** Schritt 2: Upload bestätigen – Datei muss im Speicher liegen, dann Eintrag + Info ans Team. */
export async function uploadAbschliessen(p: PartnerProfil, pfad: string, art: DateiArt, vonAdmin: boolean) {
  if (!pfadGehoertPartner(pfad, p.id)) return { ok: false as const, fehler: 'Ungültiger Pfad.' };
  const db = createServiceClient();
  const [ordner, datei] = pfad.split('/');
  const { data: liegt } = await db.storage.from(PARTNER_BUCKET).list(ordner, { search: datei, limit: 1 });
  const obj = liegt?.find((o) => o.name === datei);
  if (!obj) return { ok: false as const, fehler: 'Datei ist nicht angekommen – bitte noch einmal hochladen.' };
  const name = datei.replace(/^[a-f0-9]{8}-/, '');
  const groesse = Number((obj.metadata as { size?: number } | null)?.size ?? 0) || null;
  const { error } = await db.from('spb_partner_dateien').insert({ partner_id: p.id, art, name, pfad, groesse });
  if (error) return { ok: false as const, fehler: 'Speichern fehlgeschlagen.' };
  if (!vonAdmin) {
    await mailSenden({ von: BOT.mailVon,
      an: adminListe().slice(0, 1), betreff: `${BOT.name}: ${p.name} hat ${DATEI_ARTEN[art]} hochgeladen`,
      text: [`${p.name}${p.firma ? ` (${p.firma})` : ''} hat im Partnerbereich hochgeladen:`, '', `${DATEI_ARTEN[art]}: ${name}`, '',
        `Ansehen: ${BOT.origin}/partner?id=${p.id}`, '', art === 'kostenvoranschlag' || art === 'preisliste'
          ? `Preise übernehmen: im Claude-Chat „${BOT.slug}_partnerbereich“ mit aktion datei_lesen und preise_setzen.` : ''].join('\n'),
    }).catch(() => null);
  }
  return { ok: true as const, name };
}

export async function dateiLoeschen(partnerId: string, dateiId: string) {
  const db = createServiceClient();
  const { data } = await db.from('spb_partner_dateien').select('pfad').eq('id', dateiId).eq('partner_id', partnerId).maybeSingle();
  if (!data) return false;
  await db.storage.from(PARTNER_BUCKET).remove([data.pfad as string]);
  await db.from('spb_partner_dateien').delete().eq('id', dateiId);
  return true;
}

/** Datei als base64 (für Claude: Kostenvoranschlag lesen und Preise übernehmen). Nur PDF und Bilder, max. 10 MB. */
export async function dateiInhalt(partnerId: string, dateiId: string) {
  const db = createServiceClient();
  const { data } = await db.from('spb_partner_dateien').select('name, pfad, art').eq('id', dateiId).eq('partner_id', partnerId).maybeSingle();
  if (!data) return null;
  const { data: blob } = await db.storage.from(PARTNER_BUCKET).download(data.pfad as string);
  if (!blob) return null;
  const buf = Buffer.from(await blob.arrayBuffer());
  return { name: data.name as string, art: data.art as string, mime: blob.type || 'application/octet-stream', groesse: buf.length, base64: buf.length <= 10 * 1024 * 1024 ? buf.toString('base64') : null };
}

/** Anfragen von Autorinnen und Autoren – folgt (Bücher mit Einwilligung des Autors vorschlagen). */
export async function anfragenListe(_partnerId: string): Promise<{ id: string; kunde: string; status: string; wartet: boolean; zusammenfassung: string; am: string; link: string }[]> {
  return [];
}

// ——— Admin ———

export async function partnerAnlegen(o: { art: UebergabeArt; name: string; firma?: string; email: string; erlaubnis?: string; telefon?: string; region?: string }) {
  const email = o.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(email)) return { ok: false as const, fehler: 'E-Mail ungültig.' };
  const db = createServiceClient();
  const { data: da } = await db.from('spb_partner').select('id').ilike('email', email).eq('art', o.art).maybeSingle();
  if (da) return { ok: true as const, id: da.id as string, neu: false };
  const { data, error } = await db.from('spb_partner').insert({
    art: o.art, name: o.name.trim().slice(0, 120), firma: o.firma?.trim().slice(0, 160) || null, email,
    erlaubnis: o.erlaubnis?.trim().slice(0, 200) || `${UEBERGABE_ARTEN[o.art].erlaubnis} (noch nicht geprüft)`,
    telefon: o.telefon?.trim().slice(0, 40) || null, region: o.region?.trim().slice(0, 200) || null, aktiv: false,
  }).select('id').single();
  if (error || !data) return { ok: false as const, fehler: 'Anlegen fehlgeschlagen.' };
  return { ok: true as const, id: data.id as string, neu: true };
}

/** Einladung mit Link zum Partnerbereich. Login per Code an genau diese E-Mail – kein Passwort. */
export async function partnerEinladen(p: PartnerProfil, persoenlich?: string) {
  const link = `${BOT.origin}/partner`;
  await mailSenden({ von: BOT.mailVon,
    an: [p.email, ...adminListe().slice(0, 1)], betreff: `Dein Partnerbereich im ${BOT.name}`,
    text: [`Hallo ${p.name.split(' ')[0]},`, '', persoenlich?.trim() || `schön, dass du als Partner beim ${BOT.name} dabei bist.`, '',
      `In deinem Partnerbereich hinterlegst du Programm, Genres und was du suchst, deine Einreichungsbedingungen und lädst Verlagsvorschau, Logo und Nachweis hoch – auch direkt vom Handy:`,
      link, '',
      `Anmelden mit dieser E-Mail-Adresse (${p.email}) – du bekommst einen Code, kein Passwort nötig.`,
      'Du kannst uns die Unterlagen auch einfach per Mail schicken, dann tragen wir sie ein.', '',
      `Sobald dein Nachweis geprüft ist, schalten wir dich frei. Dann zeigen wir dir passende Manuskripte – nur mit Einwilligung der Autorinnen und Autoren.`, '',
      'Beste Grüße', 'Dr. Marcel Hofeditz', '', `${BOT.name} ist ein Angebot der ${BOT.betreiber}.`].join('\n'),
  });
  await createServiceClient().from('spb_partner').update({ eingeladen_at: new Date().toISOString() }).eq('id', p.id);
}

export async function partnerFreischalten(id: string, aktiv: boolean, erlaubnis?: string) {
  const upd: Record<string, unknown> = { aktiv };
  if (erlaubnis) upd.erlaubnis = erlaubnis.trim().slice(0, 200);
  const { error } = await createServiceClient().from('spb_partner').update(upd).eq('id', id).neq('firma', TEAM_FIRMA);
  return !error;
}

/** Selbst anmelden („Partner werden“): legt ein inaktives Profil auf die angemeldete E-Mail an und informiert das Team.
 *  Anfragen gibt es erst nach Prüfung der Erlaubnis und Freischaltung. */
export async function partnerSelbstAnmelden(email: string, o: { art: UebergabeArt; name: string; firma?: string; telefon?: string; erlaubnis?: string }) {
  if (!o.name?.trim()) return { ok: false as const, fehler: 'Name fehlt.' };
  const r = await partnerAnlegen({ art: o.art, name: o.name, firma: o.firma, email, telefon: o.telefon,
    erlaubnis: o.erlaubnis?.trim() ? `${o.erlaubnis.trim().slice(0, 160)} (Angabe, noch nicht geprüft)` : undefined });
  if (!r.ok) return r;
  if (r.neu) {
    await mailSenden({ von: BOT.mailVon,
      an: adminListe().slice(0, 1), betreff: `${BOT.name}: Neue Partner-Anmeldung – ${o.name}`,
      text: [`${o.name}${o.firma ? ` (${o.firma})` : ''} <${email}> hat sich als ${UEBERGABE_ARTEN[o.art]?.titel ?? o.art} angemeldet.`,
        o.erlaubnis ? `Angabe zur Erlaubnis: ${o.erlaubnis}` : '', '', `Prüfen und freischalten: ${BOT.origin}/partner?id=${r.id}`].join('\n'),
    }).catch(() => null);
  }
  return r;
}
