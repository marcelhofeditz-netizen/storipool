// Einmalige iOS-Signierung für EAS: Distributionszertifikat + App-Store-Profil über die
// App-Store-Connect-API erzeugen und bei Expo (EAS) hinterlegen. Läuft nur in GitHub Actions
// mit den Secrets ASC_API_KEY_P8, ASC_KEY_ID, ASC_ISSUER_ID und EXPO_TOKEN – nichts davon wird ausgegeben.
import { createPrivateKey, randomBytes, sign } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const BUNDLE = 'de.selfpublishbot.app';
const TEAM = '5JB9W8XC9P';
const TEAM_NAME = 'Dr. Hofeditz Real Estate GmbH';
const PROJEKT = '@elsterbot/selfpublishbot';
const { ASC_API_KEY_P8, ASC_KEY_ID, ASC_ISSUER_ID, EXPO_TOKEN } = process.env;
if (!ASC_API_KEY_P8 || !ASC_KEY_ID || !ASC_ISSUER_ID || !EXPO_TOKEN) throw new Error('Secrets fehlen.');

const b64u = (b) => Buffer.from(b).toString('base64url');
function ascToken() {
  const kopf = b64u(JSON.stringify({ alg: 'ES256', kid: ASC_KEY_ID, typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const body = b64u(JSON.stringify({ iss: ASC_ISSUER_ID, iat: now, exp: now + 1100, aud: 'appstoreconnect-v1' }));
  const sig = sign('sha256', Buffer.from(`${kopf}.${body}`), { key: createPrivateKey(ASC_API_KEY_P8), dsaEncoding: 'ieee-p1363' });
  return `${kopf}.${body}.${b64u(sig)}`;
}
async function asc(pfad, methode = 'GET', daten) {
  const r = await fetch(`https://api.appstoreconnect.apple.com${pfad}`, {
    method: methode, headers: { authorization: `Bearer ${ascToken()}`, 'content-type': 'application/json' },
    body: daten ? JSON.stringify(daten) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`ASC ${methode} ${pfad.split('?')[0]}: ${r.status} ${JSON.stringify(j.errors?.map((e) => e.detail ?? e.title))}`);
  return j;
}
async function expo(query, variables = {}) {
  const r = await fetch('https://api.expo.dev/graphql', {
    method: 'POST', headers: { authorization: `Bearer ${EXPO_TOKEN}`, 'content-type': 'application/json' },
    body: JSON.stringify({ query, variables }),
  });
  const j = await r.json();
  if (j.errors?.length) throw new Error(`Expo: ${j.errors.map((e) => e.message).join('; ')}`);
  return j.data;
}

// 1) Expo: Projekt, Konto, Team, App-Kennung
const { app: { byFullName: app } } = await expo(`query($n:String!){ app { byFullName(fullName:$n){ id ownerAccount { id name } } } }`, { n: PROJEKT });
const konto = app.ownerAccount;
let team = (await expo(`query($a:String!,$t:String!){ account { byName(accountName:$a){ appleTeams(appleTeamIdentifier:$t){ id } } } }`, { a: konto.name, t: TEAM })).account.byName.appleTeams[0];
if (!team) team = (await expo(`mutation($i:AppleTeamInput!,$a:ID!){ appleTeam { createAppleTeam(appleTeamInput:$i, accountId:$a){ id } } }`, { i: { appleTeamIdentifier: TEAM, appleTeamName: TEAM_NAME }, a: konto.id })).appleTeam.createAppleTeam;
let kennung = (await expo(`query($a:String!,$b:String!){ account { byName(accountName:$a){ appleAppIdentifiers(bundleIdentifier:$b){ id } } } }`, { a: konto.name, b: BUNDLE })).account.byName.appleAppIdentifiers[0];
if (!kennung) kennung = (await expo(`mutation($i:AppleAppIdentifierInput!,$a:ID!){ appleAppIdentifier { createAppleAppIdentifier(appleAppIdentifierInput:$i, accountId:$a){ id } } }`, { i: { bundleIdentifier: BUNDLE, appleTeamId: team.id }, a: konto.id })).appleAppIdentifier.createAppleAppIdentifier;
console.log('Expo: Projekt, Team und App-Kennung bereit.');

// 2) Distributionszertifikat: vorhandenes aus dem Expo-Konto wiederverwenden (Apple erlaubt je Team nur wenige), sonst neu
let cert = null, dist = null;
try {
  const appleCerts = (await asc('/v1/certificates?filter[certificateType]=DISTRIBUTION,IOS_DISTRIBUTION&limit=50')).data;
  const gueltig = new Set(appleCerts.filter((c) => new Date(c.attributes.expirationDate) > new Date()).map((c) => c.id));
  const q = await expo(`query($a:String!){ account { byName(accountName:$a){ appleDistributionCertificatesPaginated(first:50){ edges { node { id developerPortalIdentifier validityNotAfter appleTeam { appleTeamIdentifier } } } } } } }`, { a: konto.name });
  const treffer = q.account.byName.appleDistributionCertificatesPaginated.edges.map((e) => e.node)
    .find((n) => n.appleTeam?.appleTeamIdentifier === TEAM && gueltig.has(n.developerPortalIdentifier) && new Date(n.validityNotAfter) > new Date());
  if (treffer) { cert = { id: treffer.developerPortalIdentifier }; dist = { id: treffer.id }; console.log(`Vorhandenes Distributionszertifikat ${cert.id} wird genutzt.`); }
} catch (e) { console.log('Kein wiederverwendbares Zertifikat gefunden:', e.message); }
if (!cert) {
  const dir = mkdtempSync(join(tmpdir(), 'ios-'));
  const key = join(dir, 'key.pem'), csr = join(dir, 'csr.pem'), der = join(dir, 'cert.cer'), pem = join(dir, 'cert.pem'), p12 = join(dir, 'cert.p12');
  execFileSync('openssl', ['req', '-new', '-newkey', 'rsa:2048', '-nodes', '-keyout', key, '-out', csr, '-subj', `/CN=${TEAM_NAME}/O=${TEAM_NAME}/C=DE`], { stdio: 'ignore' });
  const csrInhalt = readFileSync(csr, 'utf8');
  cert = (await asc('/v1/certificates', 'POST', { data: { type: 'certificates', attributes: { certificateType: 'DISTRIBUTION', csrContent: csrInhalt } } })).data;
  writeFileSync(der, Buffer.from(cert.attributes.certificateContent, 'base64'));
  execFileSync('openssl', ['x509', '-inform', 'DER', '-in', der, '-out', pem]);
  const passwort = randomBytes(18).toString('base64url');
  execFileSync('openssl', ['pkcs12', '-export', '-inkey', key, '-in', pem, '-out', p12, '-passout', `pass:${passwort}`,
    '-certpbe', 'PBE-SHA1-3DES', '-keypbe', 'PBE-SHA1-3DES', '-macalg', 'sha1']);
  console.log(`Apple: Distributionszertifikat ${cert.id} erstellt (gültig bis ${cert.attributes.expirationDate}).`);
  dist = (await expo(`mutation($i:AppleDistributionCertificateInput!,$a:ID!){ appleDistributionCertificate { createAppleDistributionCertificate(appleDistributionCertificateInput:$i, accountId:$a){ id } } }`, {
    i: { certP12: readFileSync(p12).toString('base64'), certPassword: passwort, certPrivateSigningKey: readFileSync(key, 'utf8'), developerPortalIdentifier: cert.id, appleTeamId: team.id }, a: konto.id,
  })).appleDistributionCertificate.createAppleDistributionCertificate;
  console.log('Expo: Zertifikat hinterlegt.');
}

// 3) Apple: App-Store-Profil für die App
let bundle = (await asc(`/v1/bundleIds?filter[identifier]=${BUNDLE}&limit=5`)).data.find((b) => b.attributes.identifier === BUNDLE);
if (!bundle) {
  // App-ID bei Apple selbst registrieren (spart den Schritt im Developer-Portal)
  bundle = (await asc('/v1/bundleIds', 'POST', { data: { type: 'bundleIds', attributes: { identifier: BUNDLE, name: 'Selfpublishbot', platform: 'IOS' } } })).data;
  console.log('Apple: App-ID registriert.');
}
const profil = (await asc('/v1/profiles', 'POST', { data: { type: 'profiles', attributes: { name: `Selfpublishbot App Store ${new Date().toISOString().slice(0, 10)}`, profileType: 'IOS_APP_STORE' },
  relationships: { bundleId: { data: { type: 'bundleIds', id: bundle.id } }, certificates: { data: [{ type: 'certificates', id: cert.id }] } } } })).data;
const prof = (await expo(`mutation($i:AppleProvisioningProfileInput!,$a:ID!,$k:ID!){ appleProvisioningProfile { createAppleProvisioningProfile(appleProvisioningProfileInput:$i, accountId:$a, appleAppIdentifierId:$k){ id } } }`, {
  i: { appleProvisioningProfile: profil.attributes.profileContent, developerPortalIdentifier: profil.id }, a: konto.id, k: kennung.id,
})).appleProvisioningProfile.createAppleProvisioningProfile;
console.log(`Apple: Profil ${profil.id} erstellt und bei Expo hinterlegt.`);

// 4) Expo: App-Zugangsdaten verknüpfen
const appCred = (await expo(`mutation($i:IosAppCredentialsInput!,$p:ID!,$k:ID!){ iosAppCredentials { createIosAppCredentials(iosAppCredentialsInput:$i, appId:$p, appleAppIdentifierId:$k){ id } } }`, {
  i: { appleTeamId: team.id }, p: app.id, k: kennung.id,
})).iosAppCredentials.createIosAppCredentials;
await expo(`mutation($i:IosAppBuildCredentialsInput!,$c:ID!){ iosAppBuildCredentials { createIosAppBuildCredentials(iosAppBuildCredentialsInput:$i, iosAppCredentialsId:$c){ id } } }`, {
  i: { iosDistributionType: 'APP_STORE', distributionCertificateId: dist.id, provisioningProfileId: prof.id }, c: appCred.id,
});
console.log('Fertig: iOS-Signierung für de.selfpublishbot.app ist bei Expo eingerichtet.');
