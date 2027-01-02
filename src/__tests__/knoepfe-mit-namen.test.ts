import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { linksAusText } from '@/lib/app-chat';

// Bot-Wache 02.01.2027: Links im Chat hießen nur „Öffnen“, und ein Punkt am Satzende machte sie kaputt.
const lies = (p: string) => readFileSync(p, 'utf8');
const js = lies('public/assets/web-chat.js');
const stueck = (von: string, bis: string) => { const a = js.indexOf(von); const e = js.indexOf(bis, a); expect(a).toBeGreaterThan(0); expect(e).toBeGreaterThan(a); return js.slice(a, e); };
const linkName = new Function('location', `${stueck('  var LINK_NAMEN = [', '  // Anhänge: die der letzten')}; return linkName;`)({ origin: 'https://www.selfpublishbot.de' }) as (u: string) => string | null;
const inline = new Function(`${stueck('  function esc(s)', '  // Zahlen in Tabellen')}; return inline;`)() as (t: string) => string;
const B = 'https://www.selfpublishbot.de';

describe('Links im Chat', () => {
  it('Satzzeichen hinter der Adresse gehören nicht zum Link', () => {
    expect(linksAusText(`Schau auf ${B}/geschenk. Oder **${B}/preise**, dann weiter.`)).toEqual([`${B}/geschenk`, `${B}/preise`]);
    expect(inline(`Schau auf ${B}/geschenk.`)).toContain(`href="${B}/geschenk"`);
    expect(inline(`Schau auf ${B}/geschenk.`)).toMatch(/<\/a>\.$/);
    expect(inline(`**${B}/preise**`)).toBe(`<strong><a href="${B}/preise" target="_blank" rel="noopener">${B}/preise</a></strong>`);
    expect(inline('https://wa.me/?text=Hallo%20Oma&x=1 los')).toContain('href="https://wa.me/?text=Hallo%20Oma&amp;x=1"');
    expect(inline(`[Gutschein](${B}/geschenk)`)).toContain('>Gutschein</a>');
  });
  it('jeder Knopf sagt, wohin er führt', () => {
    expect(linkName(`${B}/geschenk`)).toBe('Gutschein ansehen');
    expect(linkName(`${B}/preise`)).toBe('Preise ansehen');
    expect(linkName(`${B}/login?next=/app`)).toBe('Anmelden');
    expect(linkName(`${B}/erzaehlen/abc`)).toBe('Erzähl-Link ansehen');
    expect(linkName(`${B}/app#buecher`)).toBe('Meine Bücher');
    expect(linkName('https://checkout.stripe.com/c/pay/x')).toBe('Bezahlen');
    expect(linkName('https://wa.me/?text=x')).toBe('Per WhatsApp schicken');
  });
  it('ohne Namen kein Knopf, fremde Seiten bekommen keinen von unseren Namen', () => {
    expect(linkName('https://www.dnb.de/preise')).toBeNull();
    expect(linkName(`${B}/irgendwas`)).toBeNull();
    expect(js).not.toContain("return 'Öffnen'");
  });
});

describe('Seiten sagen, was heute geht', () => {
  it('Connector: Adresse lässt sich kopieren, der Weg ohne KI-Konto führt in den Chat', () => {
    const c = lies('public/connector.html');
    expect(c).toContain('id="adresse-kopieren"');
    expect(c).toContain('href="/#chat"');
    expect(c).not.toContain('entsteht nicht auf dieser Website');
  });
  it('kündigt nichts an, was es schon gibt', () => {
    expect(lies('public/tools/chat-zu-buch.html')).not.toMatch(/Connector \(bald\)|Bald verbindest/);
    expect(lies('public/preise.html')).not.toContain('Alpha-Start');
  });
});
