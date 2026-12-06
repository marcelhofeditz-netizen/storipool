// Autorenwerkstatt in der App – dieselben Endpunkte wie die Web-App (/api/werkstatt, Bearer-Token).
import * as FS from 'expo-file-system/legacy';
import { call } from './api';
import { ORIGIN } from './config';

export type Status = 'offen' | 'begonnen' | 'diktiert' | 'lektoriert' | 'freigegeben' | 'archiviert';
export interface WBuch { id: string; titel: string; genre: string | null; verlagsmodus: boolean; updated_at: string }
export interface Uebersicht {
  buch: { id: string; titel: string; genre: string | null; verlagsmodus: boolean };
  gesamt: { abschnitte: number; woerter: number; status: Record<string, number>; offene_fragen: number; diktat_minuten: number };
  kapitel: { nr: number; titel: string | null; abschnitte: number; freigegeben: number }[];
  weiterarbeiten: { abschnitt_id: string; kapitel_nr: number; pos: number; status: string; anfang: string } | null;
}
export interface Fassung { id: string; art: string; text: string; basis_id: string | null; aufnahme_id: string | null; stufe: number | null; created_at: string }
export interface Abschnitt { id: string; buch_id: string; kapitel_nr: number; kapitel_titel: string | null; pos: number; status: Status; original: string; offene_fragen: number; woerter: number }
export interface Befund { art: string; schwere: 'hinweis' | 'warnung' | 'blockiert'; text: string }
export interface Lektorat { fassung_id: string; text: string; aenderungen: { art: string; vorher: string; nachher: string; grund: string }[]; nicht_belegt: string[]; fragen: string[]; ki_vorschlaege: string[] }
export interface Absatz { absatz: number; anfang: string; herkunft: string }
export interface Pruefung { befunde: Befund[]; blockiert: boolean; herkunft?: { kategorie: string }; absaetze?: Absatz[] }
export const HERKUNFT: Record<string, string> = { diktiert: 'Selbst eingesprochen', selbst_geschrieben: 'Selbst geschrieben', aus_eigenen_worten_redigiert: 'Aus eigenen Worten redigiert', aus_original: 'Aus dem Manuskript', nicht_belegt: 'Nicht belegt' };

export const STATUS: Record<string, string> = { offen: 'Offen', begonnen: 'Begonnen', diktiert: 'Diktiert', lektoriert: 'Lektoriert', freigegeben: 'Freigegeben' };
export const ART: Record<string, string> = { rohtranskript: 'Diktat', korrigiertes_transkript: 'Korrigiertes Diktat', geschrieben: 'Selbst geschrieben', lektorat: 'Lektorat', ki_vorschlag: 'KI-Vorschlag', autorenfassung: 'Meine Fassung', freigabe: 'Freigabe' };
export const MENSCH = ['rohtranskript', 'korrigiertes_transkript', 'geschrieben'];
export const STUFEN = ['', 'Transkription', 'Minimal', 'Redaktionell', 'Kreativ'];

const post = <T,>(body: unknown) => call<T>('/api/werkstatt', { method: 'POST', body: JSON.stringify(body) });

export const werkstattBuecher = () => call<{ buecher: WBuch[] }>('/api/werkstatt');
export const uebersicht = (buch: string) => call<Uebersicht>(`/api/werkstatt?buch=${buch}`);
export const kapitelListe = (buch: string, kapitel: number) => call<{ abschnitte: { id: string; pos: number; status: string }[] }>(`/api/werkstatt/liste?buch=${buch}&kapitel=${kapitel}`);
export const naechster = (buch: string, nach: string) => call<{ id: string | null }>(`/api/werkstatt/liste?buch=${buch}&nach=${nach}`);
export const abschnitt = (id: string) => call<{ abschnitt: Abschnitt; fassungen: Fassung[] }>(`/api/werkstatt?abschnitt=${id}`);
export const textSpeichern = (abschnitt_id: string, art: 'geschrieben' | 'korrigiertes_transkript' | 'autorenfassung', text: string, basis_id?: string) =>
  post<{ fassung_id: string }>({ aktion: 'text', abschnitt_id, art, text, basis_id });
export const lektorat = (abschnitt_id: string, stufe: number, basis_id?: string) => post<Lektorat>({ aktion: 'lektorat', abschnitt_id, stufe, basis_id });
export const interview = (abschnitt_id: string, verlauf: { frage: string; antwort: string }[]) => post<{ frage: string }>({ aktion: 'interview', abschnitt_id, verlauf });
export const pruefen = (abschnitt_id: string, fassung_id: string) => post<Pruefung>({ aktion: 'pruefen', abschnitt_id, fassung_id });
export const freigeben = (abschnitt_id: string, fassung_id: string) =>
  post<Pruefung & { freigegeben: boolean; hinweis?: string }>({ aktion: 'freigeben', abschnitt_id, fassung_id, bestaetigt: true });

/** Aufnahme hochladen (privater Speicher, signierte URL) und transkribieren lassen. */
export async function aufnahmeHochladen(abschnitt_id: string, uri: string, dauer_s: number): Promise<{ transkript: string | null; hinweis?: string }> {
  const mime = 'audio/mp4';
  const s = await post<{ pfad: string; upload_url: string }>({ aktion: 'aufnahme_start', abschnitt_id, mime });
  const up = await FS.uploadAsync(s.upload_url, uri, {
    httpMethod: 'PUT', uploadType: FS.FileSystemUploadType.BINARY_CONTENT, headers: { 'content-type': mime, 'x-upsert': 'false' },
  });
  if (up.status < 200 || up.status >= 300) throw new Error('Upload fehlgeschlagen – die Aufnahme liegt noch auf dem Gerät, bitte erneut senden.');
  return post({ aktion: 'aufnahme_fertig', abschnitt_id, pfad: s.pfad, mime, dauer_s: Math.round(dauer_s) });
}

/** Bernds Stimme: Text in Teilen an /api/speak, MP3 in den Cache. Liefert Datei-URIs. */
export function saetzeTeilen(text: string): string[] {
  return (text.match(/[^.!?…]+[.!?…]*["“”]?\s*/g) ?? [text]).reduce<string[]>((acc, s) => {
    const l = acc[acc.length - 1];
    if (l && (l + s).length < 1100) acc[acc.length - 1] = l + s; else acc.push(s);
    return acc;
  }, []);
}
export async function sprachdatei(text: string, nr: number): Promise<string> {
  const r = await fetch(`${ORIGIN}/api/speak`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
  if (!r.ok) throw new Error('Vorlesen gerade nicht möglich.');
  const { audio } = (await r.json()) as { audio: string };
  const ziel = `${FS.cacheDirectory}vorlesen-${Date.now()}-${nr}.mp3`;
  await FS.writeAsStringAsync(ziel, audio, { encoding: FS.EncodingType.Base64 });
  return ziel;
}
