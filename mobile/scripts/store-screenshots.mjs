// Nur die iPhone-Screenshots (mobile/store/ios-1..4.png) in App Store Connect ersetzen – Texte bleiben unverändert.
// Läuft in GitHub Actions mit ASC_API_KEY_P8, ASC_KEY_ID, ASC_ISSUER_ID. App-ID aus mobile/eas.json.
// Ziel ist die bearbeitbare Version (in Vorbereitung bzw. abgelehnt); gibt es keine, legt das Skript sie mit der
// Version aus mobile/app.json an. Nichts Geheimes wird ausgegeben.
import { createHash, createPrivateKey, sign } from 'node:crypto';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const MOBILE = new URL('..', import.meta.url).pathname;
const APP = JSON.parse(readFileSync(join(MOBILE, 'eas.json'), 'utf8')).submit?.production?.ios?.ascAppId;
const VERSION = JSON.parse(readFileSync(join(MOBILE, 'app.json'), 'utf8')).expo?.version;
const { ASC_API_KEY_P8, ASC_KEY_ID, ASC_ISSUER_ID } = process.env;
if (!ASC_API_KEY_P8 || !ASC_KEY_ID || !ASC_ISSUER_ID) throw new Error('Secrets fehlen.');
if (!APP) throw new Error('ascAppId fehlt in mobile/eas.json.');
const BILDER = [1, 2, 3, 4].map((n) => `ios-${n}.png`).filter((f) => existsSync(join(MOBILE, 'store', f)));
if (!BILDER.length) throw new Error('Keine Screenshots mobile/store/ios-*.png.');

const b64u = (b) => Buffer.from(b).toString('base64url');
function token() {
  const kopf = b64u(JSON.stringify({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64u(JSON.stringify({ iss: ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }));
  const sig = sign('sha256', Buffer.from(`${kopf}.${body}`), { key: createPrivateKey(ASC_API_KEY_P8), dsaEncoding: 'ieee-p1363' });
  return `${kopf}.${body}.${b64u(sig)}`;
}
async function asc(pfad, methode = 'GET', daten) {
  const r = await fetch(`https://api.appstoreconnect.apple.com${pfad}`, {
    method: methode, headers: { authorization: `Bearer ${token()}`, 'content-type': 'application/json' },
    body: daten ? JSON.stringify(daten) : undefined,
  });
  if (r.status === 204) return {};
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`ASC ${methode} ${pfad.split('?')[0]}: ${r.status} ${JSON.stringify(j.errors?.map((e) => e.detail ?? e.title))}`);
  return j;
}

const OFFEN = ['PREPARE_FOR_SUBMISSION', 'DEVELOPER_REJECTED', 'REJECTED', 'METADATA_REJECTED'];
const versionen = (await asc(`/v1/apps/${APP}/appStoreVersions?filter[platform]=IOS&limit=10`)).data;
let version = versionen.find((v) => OFFEN.includes(v.attributes.appStoreState ?? v.attributes.appVersionState));
if (!version) {
  if (!VERSION) throw new Error('Keine bearbeitbare Version und keine Version in mobile/app.json.');
  if (versionen.some((v) => v.attributes.versionString === VERSION)) throw new Error(`Version ${VERSION} ist schon eingereicht bzw. live – Screenshots kommen mit der nächsten Version.`);
  version = (await asc('/v1/appStoreVersions', 'POST', { data: { type: 'appStoreVersions', attributes: { platform: 'IOS', versionString: VERSION }, relationships: { app: { data: { type: 'apps', id: APP } } } } })).data;
  console.log(`Neue Version ${VERSION} angelegt.`);
}
const locs = (await asc(`/v1/appStoreVersions/${version.id}/appStoreVersionLocalizations`)).data;
if (!locs.length) throw new Error('Keine Lokalisierung an der Version.');
for (const loc of locs) {
  const sets = (await asc(`/v1/appStoreVersionLocalizations/${loc.id}/appScreenshotSets`)).data;
  let set = sets.find((s) => s.attributes.screenshotDisplayType === 'APP_IPHONE_67');
  if (!set) set = (await asc('/v1/appScreenshotSets', 'POST', { data: { type: 'appScreenshotSets', attributes: { screenshotDisplayType: 'APP_IPHONE_67' }, relationships: { appStoreVersionLocalization: { data: { type: 'appStoreVersionLocalizations', id: loc.id } } } } })).data;
  for (const alt of (await asc(`/v1/appScreenshotSets/${set.id}/appScreenshots`)).data) await asc(`/v1/appScreenshots/${alt.id}`, 'DELETE');
  for (const name of BILDER) {
    const pfad = join(MOBILE, 'store', name);
    const inhalt = readFileSync(pfad);
    const shot = (await asc('/v1/appScreenshots', 'POST', { data: { type: 'appScreenshots', attributes: { fileName: name, fileSize: statSync(pfad).size }, relationships: { appScreenshotSet: { data: { type: 'appScreenshotSets', id: set.id } } } } })).data;
    for (const op of shot.attributes.uploadOperations) {
      const r = await fetch(op.url, { method: op.method, headers: Object.fromEntries(op.requestHeaders.map((h) => [h.name, h.value])), body: inhalt.subarray(op.offset, op.offset + op.length) });
      if (!r.ok) throw new Error(`Upload ${name}: ${r.status}`);
    }
    await asc(`/v1/appScreenshots/${shot.id}`, 'PATCH', { data: { type: 'appScreenshots', id: shot.id, attributes: { uploaded: true, sourceFileChecksum: createHash('md5').update(inhalt).digest('hex') } } });
  }
  console.log(`✔ ${loc.attributes.locale}: ${BILDER.length} Screenshots`);
}
