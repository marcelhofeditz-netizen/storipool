#!/usr/bin/env python3
"""Google Play: Store-Eintrag wie im App Store halten und neue Versionen in die Produktion geben.

Regel (Marcel 24.11.2026): App-Releases immer für beide Stores, Android direkt in die Produktion,
Änderungen am App-Store-Eintrag immer auch im Play Store.

Env:
  PLAY_KEY          Pfad zur Dienstkonto-JSON (Standard /tmp/play.json)
  PLAY_PACKAGE      Paketname, z. B. de.offmarketpool.app
  APP_VERSION       Version der App (Marketing-Version wie im App Store)
  STORE_QUELLE      optional: Store-Texte – Pfad zu einer JSON (ios.json) oder einem fastlane-metadata-Ordner
  NUR_NEUE_VERSION  1 = nur in die Produktion, wenn APP_VERSION dort noch nicht läuft (Builds bei jedem Push)
Aufruf: python3 play-release.py [alles|eintrag|release]
"""
import json, os, sys, time
import urllib.request, urllib.error
import jwt  # pyjwt

PAKET = os.environ['PLAY_PACKAGE']
API = f'https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{PAKET}'
SPRACHEN = {'de': 'de-DE', 'en': 'en-US', 'es': 'es-ES', 'fr': 'fr-FR', 'it': 'it-IT'}
TOK = None


def token():
    k = json.load(open(os.environ.get('PLAY_KEY', '/tmp/play.json')))
    jetzt = int(time.time())
    a = jwt.encode({'iss': k['client_email'], 'scope': 'https://www.googleapis.com/auth/androidpublisher',
                    'aud': k['token_uri'], 'iat': jetzt, 'exp': jetzt + 3000}, k['private_key'], algorithm='RS256')
    body = f'grant_type=urn%3Aietf%3Aparams%3Aoauth%3Agrant-type%3Ajwt-bearer&assertion={a}'.encode()
    r = urllib.request.urlopen(urllib.request.Request(k['token_uri'], data=body, method='POST',
                               headers={'Content-Type': 'application/x-www-form-urlencoded'}))
    return json.load(r)['access_token']


def call(methode, pfad, daten=None, ok404=False):
    req = urllib.request.Request(API + pfad, method=methode,
                                 data=json.dumps(daten).encode() if daten is not None else None,
                                 headers={'Authorization': f'Bearer {TOK}', 'Content-Type': 'application/json'})
    try:
        t = urllib.request.urlopen(req).read()
        return json.loads(t) if t else {}
    except urllib.error.HTTPError as e:
        if ok404 and e.code == 404:
            return None
        print(f'::error title=Google Play {methode} {pfad}::{e.code} {e.read().decode()[:1500]}')
        sys.exit(1)


def kuerzen(t, n):
    t = (t or '').strip()
    return t if len(t) <= n else t[: n - 1].rstrip() + '…'


def texte():
    """{'de-DE': {name, kurz, lang, neu}, …} aus ios.json (flach oder je Sprache) bzw. fastlane-metadata."""
    q = os.environ.get('STORE_QUELLE', '').strip()
    if not q or not os.path.exists(q):
        return {}
    aus = {}
    if os.path.isdir(q):
        lies = lambda d, f: open(os.path.join(q, d, f)).read().strip() if os.path.exists(os.path.join(q, d, f)) else ''
        for d in sorted(os.listdir(q)):
            if os.path.isdir(os.path.join(q, d)) and lies(d, 'description.txt'):
                aus[d] = {'name': lies(d, 'name.txt'), 'kurz': lies(d, 'promotional_text.txt') or lies(d, 'subtitle.txt'),
                          'lang': lies(d, 'description.txt'), 'neu': lies(d, 'release_notes.txt')}
        return aus
    s = json.load(open(q))
    def eintrag(t, name):
        return {'name': t.get('name') or name, 'kurz': t.get('werbetext') or t.get('untertitel') or t.get('subtitle'),
                'lang': t.get('beschreibung') or t.get('description'), 'neu': t.get('neu') or t.get('release_notes')}
    for k, sp in SPRACHEN.items():
        if isinstance(s.get(k), dict):
            aus[sp] = eintrag(s[k], s.get('name'))
    if not aus and s.get('beschreibung'):
        aus['de-DE'] = eintrag(s, s.get('name'))
    return {sp: t for sp, t in aus.items() if t['lang']}


def main():
    global TOK
    was = sys.argv[1] if len(sys.argv) > 1 else 'alles'
    version = os.environ.get('APP_VERSION', '').strip()
    tx = texte()
    TOK = token()
    edit = call('POST', '/edits', {})['id']
    notiz = []

    if was in ('eintrag', 'alles') and tx:
        vorhanden = {l['language'] for l in (call('GET', f'/edits/{edit}/listings') or {}).get('listings', [])}
        for sp, t in tx.items():
            if vorhanden and sp not in vorhanden:
                continue  # nur Sprachen pflegen, die es im Play-Eintrag schon gibt
            call('PUT', f'/edits/{edit}/listings/{sp}', {'language': sp, 'title': kuerzen(t['name'], 30),
                 'shortDescription': kuerzen(t['kurz'], 80), 'fullDescription': kuerzen(t['lang'], 4000)})
            notiz.append(f'Eintrag {sp}')

    if was in ('release', 'alles'):
        tracks = call('GET', f'/edits/{edit}/tracks').get('tracks', [])
        codes = [int(c) for t in tracks for r in t.get('releases', []) for c in r.get('versionCodes', [])]
        codes += [int(b['versionCode']) for b in call('GET', f'/edits/{edit}/bundles').get('bundles', [])]
        if not codes:
            print('::error title=Google Play::keine hochgeladene Version gefunden'); sys.exit(1)
        vc = max(codes)
        prod = next((t for t in tracks if t['track'] == 'production'), {})
        prod_codes = {int(c) for r in prod.get('releases', []) for c in r.get('versionCodes', [])}
        prod_namen = [r.get('name', '') for r in prod.get('releases', [])]
        if vc in prod_codes:
            notiz.append(f'Build {vc} ist bereits in Produktion')
        elif os.environ.get('NUR_NEUE_VERSION') == '1' and version and any(n.split(' ')[0] == version for n in prod_namen):
            notiz.append(f'Version {version} läuft schon in Produktion – Build {vc} bleibt im internen Test')
        else:
            rel = {'name': f'{version or vc} ({vc})', 'versionCodes': [str(vc)], 'status': 'completed'}
            hinweise = [{'language': sp, 'text': kuerzen(t['neu'], 500)} for sp, t in tx.items() if t.get('neu')]
            if hinweise:
                rel['releaseNotes'] = hinweise
            call('PUT', f'/edits/{edit}/tracks/production', {'track': 'production', 'releases': [rel]})
            notiz.append(f'{rel["name"]} → Produktion')

    call('POST', f'/edits/{edit}:commit')
    print('::notice title=Google Play::' + ('; '.join(notiz) or 'nichts geändert') + ' – übernommen')


if __name__ == '__main__':
    main()
