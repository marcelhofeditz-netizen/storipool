// KERN – Connector-Werkzeug <slug>_partnerbereich: Partner pflegen Profil und Preise aus Claude/ChatGPT;
// das Team (Admin) legt Partner an, lädt ein, liest Kostenvoranschläge und trägt Preise ein, schaltet frei.
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import type { ConnectorSession } from './session';
import { istAdmin } from './admin';
import { BOT, PARTNER_ARTEN } from './partner-config';
import { UEBERGABE_ARTEN } from './partner-config';
import { interesseMelden, manuskript, manuskripteFuer } from './verlage-dienst';
import { DATEI_ARTEN, profilCheckliste, type PreisPosition } from './partnerbereich';
import {
  anfragenListe, dateienListe, dateiInhalt, partnerAnlegen, partnerEinladen, partnerFreischalten, partnerFuerEmail,
  partnerListe, partnerMitRecht, partnerSelbstAnmelden, profilSpeichern, type PartnerProfil,
} from './partnerbereich-dienst';

type Antwort = { content: { type: 'text'; text: string }[]; isError?: boolean };
interface Hilfen { text: (v: unknown) => Antwort; fehler: (m: string) => Antwort; protokoll: (tool: string, ok: boolean, args: unknown) => Promise<void> }

const S = BOT.slug;
const kurz = (p: PartnerProfil) => ({ id: p.id, art: UEBERGABE_ARTEN[p.art]?.titel ?? p.art, name: p.name, firma: p.firma, email: p.email, aktiv: p.aktiv, eingeladen: Boolean(p.eingeladen_at) });

export function partnerbereichRegistrieren(server: McpServer, s: ConnectorSession, h: Hilfen) {
  const admin = istAdmin(s.email);
  const name = `${S}_partnerbereich`;
  server.registerTool(name, {
    title: `${BOT.name}: Partnerbereich`,
    description: `Nur für Verlage und Literaturagenturen (Partner)${admin ? ' und das Team' : ''}: eigenes Profil, Preise, Unterlagen und Anfragen. Aktionen: anmelden (Partner werden: art, name, firma?, telefon?, erlaubnis? – legt ein Profil auf die eigene E-Mail an, freigeschaltet erst nach Prüfung; vorher Angaben zeigen und bestaetigt: true), stand (Profil, Checkliste, Unterlagen, Anfragen), profil_setzen (name, firma, telefon, website, region, beschreibung, leistungen), preise_setzen (preise: Liste {position, einheit, preis_netto, bereich?, quelle?}; modus ersetzen oder ergaenzen – Preise nur aus Unterlagen oder Angaben des Partners übernehmen, nie schätzen), datei_lesen (datei_id: Unterlage lesen, um das Profil zu füllen), manuskripte (freigegebene Bücher passend zum Programm – nur freigeschaltet), manuskript_lesen (freigabe_id: Exposé + Leseprobe, vertraulich), interesse (freigabe_id, nachricht: geht per Mail an den Autor, er antwortet direkt).${admin ? ' Team: liste, anlegen (art, name, email, firma?, telefon?, einladen?), einladen (persoenlich?: eigener Satz), freischalten (erlaubnis: geprüfter Nachweis), sperren – jeweils mit partner_id.' : ''} Hochladen im Browser: ${BOT.origin}/partner.`,
    inputSchema: {
      aktion: z.enum(['anmelden', 'stand', 'profil_setzen', 'preise_setzen', 'datei_lesen', 'manuskripte', 'manuskript_lesen', 'interesse', 'liste', 'anlegen', 'einladen', 'freischalten', 'sperren']),
      partner_id: z.string().uuid().optional(),
      name: z.string().max(120).optional(), firma: z.string().max(160).optional(), email: z.string().max(200).optional(),
      telefon: z.string().max(40).optional(), website: z.string().max(200).optional(), region: z.string().max(200).optional(),
      beschreibung: z.string().max(2000).optional(), leistungen: z.array(z.string().max(80)).max(40).optional(),
      art: z.enum(PARTNER_ARTEN).optional(),
      preise: z.array(z.object({ position: z.string().max(160), einheit: z.string().max(30), preis_netto: z.union([z.number(), z.string()]), bereich: z.string().max(80).optional(), quelle: z.string().max(120).optional() })).max(300).optional(),
      modus: z.enum(['ersetzen', 'ergaenzen']).optional(),
      datei_id: z.string().uuid().optional(), freigabe_id: z.string().uuid().optional(), nachricht: z.string().max(1500).optional(),
      einladen: z.boolean().optional(), bestaetigt: z.boolean().optional(), persoenlich: z.string().max(600).optional(), erlaubnis: z.string().max(200).optional(),
    },
    annotations: { title: `${BOT.name}: Partnerbereich`, readOnlyHint: false, destructiveHint: false, openWorldHint: true },
  }, async (a) => {
    try {
      const nurAdmin = ['liste', 'anlegen', 'einladen', 'freischalten', 'sperren'].includes(a.aktion);
      if (nurAdmin && !admin) return h.fehler('Nur für das Team.');
      if (a.aktion === 'liste') { await h.protokoll(name, true, { aktion: 'liste' }); return h.text({ partner: (await partnerListe()).map(kurz) }); }
      if (a.aktion === 'anlegen') {
        if (!a.name || !a.email) return h.fehler('name und email nötig.');
        const r = await partnerAnlegen({ art: a.art ?? PARTNER_ARTEN[0], name: a.name, email: a.email, firma: a.firma, telefon: a.telefon, region: a.region });
        if (!r.ok) return h.fehler(r.fehler);
        const p = await partnerMitRecht(s.email, r.id);
        if (a.einladen && p) await partnerEinladen(p, a.persoenlich);
        await h.protokoll(name, true, { aktion: 'anlegen' });
        return h.text({ angelegt: r.neu, vorhanden: !r.neu, partner_id: r.id, eingeladen: Boolean(a.einladen), link: `${BOT.origin}/partner?id=${r.id}` });
      }
      if (a.aktion === 'anmelden') {
        if (!a.bestaetigt) return h.fehler('Erst die Angaben zeigen und bestätigen lassen (bestaetigt: true).');
        if (!a.name) return h.fehler('name fehlt.');
        const r = await partnerSelbstAnmelden(String(s.email), { art: a.art ?? PARTNER_ARTEN[0], name: a.name, firma: a.firma, telefon: a.telefon, erlaubnis: a.erlaubnis });
        await h.protokoll(name, r.ok, { aktion: 'anmelden' });
        return r.ok ? h.text({ angemeldet: true, partner_id: r.id, neu: r.neu, hinweis: `Profil angelegt. Nachweis und Unterlagen hochladen: ${BOT.origin}/partner – freigeschaltet wird nach Prüfung durch das Team.` }) : h.fehler(r.fehler);
      }
      const p = await partnerMitRecht(s.email, a.partner_id ?? null);
      if (!p) {
        if (admin && !a.partner_id) return h.text({ hinweis: 'Als Team: partner_id angeben oder aktion liste.', partner: (await partnerListe()).map(kurz) });
        return h.text({ partner: false, hinweis: `Zu deiner Anmeldung gibt es noch kein Partnerprofil. Partner werden: aktion anmelden oder im Browser ${BOT.origin}/partner.` });
      }
      if (a.aktion === 'einladen') { await partnerEinladen(p, a.persoenlich); await h.protokoll(name, true, { aktion: 'einladen' }); return h.text({ eingeladen: true, an: p.email }); }
      if (a.aktion === 'freischalten' || a.aktion === 'sperren') {
        if (a.aktion === 'freischalten' && !a.erlaubnis) return h.fehler(`Freischalten nur mit geprüftem Nachweis (erlaubnis, z. B. „${UEBERGABE_ARTEN[p.art]?.erlaubnis ?? 'Erlaubnis'} – geprüft am …“).`);
        const ok = await partnerFreischalten(p.id, a.aktion === 'freischalten', a.erlaubnis);
        await h.protokoll(name, ok, { aktion: a.aktion });
        return h.text({ aktiv: a.aktion === 'freischalten', ok });
      }
      if (a.aktion === 'profil_setzen') {
        const r = await profilSpeichern(p.id, { name: a.name, firma: a.firma, telefon: a.telefon, website: a.website, region: a.region, beschreibung: a.beschreibung, leistungen: a.leistungen });
        await h.protokoll(name, r.ok, { aktion: 'profil_setzen' });
        return r.ok ? h.text({ gespeichert: true }) : h.fehler(r.fehler);
      }
      if (a.aktion === 'preise_setzen') {
        if (!a.preise?.length) return h.fehler('preise fehlen.');
        const neu = a.modus === 'ergaenzen' ? [...p.preise, ...a.preise] : a.preise;
        const r = await profilSpeichern(p.id, { preise: neu as PreisPosition[] });
        await h.protokoll(name, r.ok, { aktion: 'preise_setzen', anzahl: a.preise.length });
        return r.ok ? h.text({ gespeichert: true, positionen: neu.length - r.hinweise.length, hinweise: r.hinweise }) : h.fehler(r.fehler);
      }
      if (a.aktion === 'manuskripte' || a.aktion === 'manuskript_lesen' || a.aktion === 'interesse') {
        if (!p.aktiv && !admin) return h.text({ hinweis: 'Manuskripte siehst du nach der Freischaltung.' });
        if (a.aktion === 'manuskripte') { await h.protokoll(name, true, { aktion: 'manuskripte' }); return h.text({ manuskripte: await manuskripteFuer(p) }); }
        if (!a.freigabe_id) return h.fehler('freigabe_id fehlt (aus aktion manuskripte).');
        if (a.aktion === 'manuskript_lesen') { const m = await manuskript(a.freigabe_id); await h.protokoll(name, Boolean(m), { aktion: 'manuskript_lesen' }); return m ? h.text({ ...m, hinweis: 'Vertraulich – nur für diesen Verlag freigegeben.' }) : h.fehler('Nicht (mehr) freigegeben.'); }
        const r = await interesseMelden(p, a.freigabe_id, a.nachricht ?? '');
        await h.protokoll(name, r.ok, { aktion: 'interesse' });
        return r.ok ? h.text({ gesendet: true, hinweis: 'Der Autor bekommt die Nachricht per Mail und antwortet direkt, wenn er möchte.' }) : h.fehler(r.fehler);
      }
      if (a.aktion === 'datei_lesen') {
        if (!a.datei_id) return h.fehler('datei_id fehlt (aus aktion stand).');
        const d = await dateiInhalt(p.id, a.datei_id);
        if (!d) return h.fehler('Datei nicht gefunden.');
        await h.protokoll(name, true, { aktion: 'datei_lesen' });
        const info = { type: 'text' as const, text: JSON.stringify({ name: d.name, art: d.art, mime: d.mime, groesse: d.groesse, hinweis: 'Preise daraus nur übernehmen, wenn sie dort stehen; danach aktion preise_setzen mit quelle = Dateiname.' }) };
        if (!d.base64) return h.text({ name: d.name, hinweis: 'Datei größer als 10 MB – bitte im Browser öffnen.', link: `${BOT.origin}/partner?id=${p.id}` });
        if (d.mime.startsWith('image/')) return { content: [info, { type: 'image' as const, data: d.base64, mimeType: d.mime }] } as never;
        return { content: [info, { type: 'resource' as const, resource: { uri: `${BOT.origin}/partner/datei/${a.datei_id}`, mimeType: d.mime, blob: d.base64 } }] } as never;
      }
      // stand
      const [dateien, anfragen] = await Promise.all([dateienListe(p.id, false), anfragenListe(p.id)]);
      const eigene = admin ? [] : await partnerFuerEmail(s.email);
      await h.protokoll(name, true, { aktion: 'stand' });
      return h.text({
        partner: { ...kurz(p), telefon: p.telefon, website: p.website, region: p.region, beschreibung: p.beschreibung, leistungen: p.leistungen, erlaubnis: p.erlaubnis },
        checkliste: profilCheckliste(p, dateien), preise: p.preise,
        unterlagen: dateien.map((d) => ({ datei_id: d.id, art: DATEI_ARTEN[d.art] ?? d.art, name: d.name, am: d.created_at })),
        anfragen: anfragen.map((x) => ({ kunde: x.kunde, status: x.status, wartet: x.wartet, am: x.am, zusammenfassung: x.zusammenfassung })),
        weitere_profile: eigene.filter((e) => e.id !== p.id).map(kurz),
        browser: `${BOT.origin}/partner${admin ? `?id=${p.id}` : ''}`,
      });
    } catch (e) { return h.fehler(`Gerade nicht möglich: ${e instanceof Error ? e.message : 'Fehler'}`); }
  });
}
