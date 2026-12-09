import { describe, expect, it } from 'vitest';
import ExcelJS from 'exceljs';
import { DATEI_TYPEN, dateiAlsText, dateiTyp, dateienAufbereiten, zellText } from '../lib/datei-text';
import { anhaengeEntlasten, pruefeVerlauf, type ChatMessage } from '../lib/app-chat';

async function mieterliste(): Promise<string> {
  const wb = new ExcelJS.Workbook();
  const ws = wb.addWorksheet('Mieter');
  ws.addRow(['Objekt', 'Einheit', 'Mieter', 'Fläche m²', 'Kaltmiete', 'Mietbeginn']);
  ws.addRow(['Lindenstraße 4, 20095 Hamburg', 'WE 01', 'Müller', 64.5, 780, new Date(Date.UTC(2021, 2, 1))]);
  ws.addRow(['Lindenstraße 4, 20095 Hamburg', 'WE 02', 'Schmidt', 71, { formula: 'D3*11', result: 781 }, null]);
  return Buffer.from(await wb.xlsx.writeBuffer()).toString('base64');
}

describe('datei-text', () => {
  it('erkennt Typen über Endung und MIME', () => {
    expect(dateiTyp('Mieterliste.xlsx')).toBe(DATEI_TYPEN.xlsx);
    expect(dateiTyp('Brief.docx')).toBe(DATEI_TYPEN.docx);
    expect(dateiTyp('liste.csv')).toBe(DATEI_TYPEN.csv);
    expect(dateiTyp('alt.xls')).toBeNull();
    expect(dateiTyp('x', 'text/plain')).toBe(DATEI_TYPEN.txt);
  });

  it('macht Zellen lesbar', () => {
    expect(zellText(64.5)).toBe('64,5');
    expect(zellText(new Date(Date.UTC(2021, 2, 1)))).toBe('01.03.2021');
    expect(zellText({ formula: 'A1', result: 7 })).toBe('7');
    expect(zellText({ richText: [{ text: 'a' }, { text: 'b' }] })).toBe('ab');
    expect(zellText(null)).toBe('');
  });

  it('liest eine Excel-Mieterliste als Text', async () => {
    const t = await dateiAlsText({ type: 'datei', name: 'Mieterliste.xlsx', media_type: DATEI_TYPEN.xlsx, data: await mieterliste() });
    expect(t).toContain('Tabellenblatt „Mieter“ (3 Zeilen');
    expect(t).toContain('Lindenstraße 4, 20095 Hamburg;WE 01;Müller;64,5;780;01.03.2021');
    expect(t).toContain('WE 02;Schmidt;71;781');
  });

  it('nimmt Excel im Verlauf an und ersetzt es vor Claude durch Text', async () => {
    const v = pruefeVerlauf([{ role: 'user', content: [{ type: 'text', text: 'Leg die Objekte an' }, { type: 'datei', name: 'Mieterliste.xlsx', media_type: DATEI_TYPEN.xlsx, data: await mieterliste() }] }]);
    expect(v.ok).toBe(true);
    if (!v.ok) return;
    const a = await dateienAufbereiten(v.messages);
    expect(a[0].content[1]).toMatchObject({ type: 'text' });
    expect((a[0].content[1] as { text: string }).text.startsWith('Unterlage (Mieterliste.xlsx):')).toBe(true);
  });

  it('lehnt unbekannte Dateitypen ab und meldet kaputte Dateien freundlich', async () => {
    expect(pruefeVerlauf([{ role: 'user', content: [{ type: 'datei', name: 'x.exe', media_type: 'application/x-msdownload', data: 'AAAA' }] }]).ok).toBe(false);
    const a = await dateienAufbereiten([{ role: 'user', content: [{ type: 'datei', name: 'kaputt.xlsx', media_type: DATEI_TYPEN.xlsx, data: 'AAAA' }] }]);
    expect((a[0].content[0] as { text: string }).text).toContain('konnte nicht gelesen werden');
  });

  it('CSV kommt als Text durch', async () => {
    const data = Buffer.from('﻿Einheit;Miete\nWE 01;780', 'utf8').toString('base64');
    expect(await dateiAlsText({ type: 'datei', name: 'a.csv', media_type: DATEI_TYPEN.csv, data })).toBe('Einheit;Miete\nWE 01;780');
  });

  it('entlastet aufbereitete Unterlagen in älteren Nachrichten', () => {
    const lang = `Unterlage (a.xlsx):\n${'x'.repeat(400)}`;
    const v: ChatMessage[] = [
      { role: 'user', content: [{ type: 'text', text: 'eins' }, { type: 'text', text: lang }] },
      { role: 'assistant', content: [{ type: 'text', text: 'ok' }] },
      { role: 'user', content: [{ type: 'text', text: 'zwei' }] },
      { role: 'assistant', content: [{ type: 'text', text: 'ok' }] },
      { role: 'user', content: [{ type: 'text', text: 'drei' }] },
    ];
    const e = anhaengeEntlasten(v);
    expect((e[0].content[1] as { text: string }).text).toContain('bereits gelesen');
    expect(anhaengeEntlasten(v.slice(0, 3))[0].content[1]).toEqual({ type: 'text', text: lang });
  });
});
