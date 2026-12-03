#!/usr/bin/env python3
"""Google-Play-Dienstkonto-Schlüssel, verschlüsselt im Repo (.github/play/play.enc).

ECIES (ECDH P-256 + HKDF-SHA256 + AES-256-GCM) gegen den öffentlichen Schlüssel des
App-Store-Connect-API-Schlüssels (Secret mit der .p8, hier als Env ASC_P8). Entschlüsseln
kann nur ein CI-Lauf, der dieses Secret hat. Dienstkonto: elsterbot-play-upload@… (Rechte
auf das ganze Play-Entwicklerkonto, eingerichtet 24.11.2026).

  python3 play-key.py pub              → öffentlicher Schlüssel (Base64-PEM) zum Verschlüsseln
  PLAY_PUB=… python3 play-key.py encrypt in.json   → play.enc (lokal)
  python3 play-key.py decrypt OUT      → JSON-Schlüssel nach OUT (CI)
"""
import base64, json, os, re, sys, textwrap
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.hkdf import HKDF

ENC = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'play.enc')
INFO = b'elsterbot-play-key-v1'


def _kdf(shared):
    return HKDF(algorithm=hashes.SHA256(), length=32, salt=None, info=INFO).derive(shared)


def privat():
    t = os.environ.get('ASC_P8', '').replace('\\n', '\n').replace('\r', '')
    if 'BEGIN' not in t:
        try:
            t = base64.b64decode(re.sub(r'\s', '', t)).decode()
        except Exception:
            pass
    m = re.search(r'-----BEGIN ([A-Z ]+)-----(.*?)-----END', t, re.S)
    kind, body = (m.group(1), m.group(2)) if m else ('PRIVATE KEY', t)
    body = re.sub(r'[^A-Za-z0-9+/=]', '', body)
    pem = f'-----BEGIN {kind}-----\n' + '\n'.join(textwrap.wrap(body, 64)) + f'\n-----END {kind}-----\n'
    return serialization.load_pem_private_key(pem.encode(), password=None)


def main():
    mode = sys.argv[1]
    if mode == 'pub':
        pem = privat().public_key().public_bytes(serialization.Encoding.PEM, serialization.PublicFormat.SubjectPublicKeyInfo)
        print(base64.b64encode(pem).decode())
    elif mode == 'encrypt':
        pub = serialization.load_pem_public_key(base64.b64decode(os.environ['PLAY_PUB']))
        daten = open(sys.argv[2], 'rb').read()
        json.loads(daten)
        eph = ec.generate_private_key(ec.SECP256R1())
        key = _kdf(eph.exchange(ec.ECDH(), pub))
        nonce = os.urandom(12)
        ct = AESGCM(key).encrypt(nonce, daten, INFO)
        eph_pub = eph.public_key().public_bytes(serialization.Encoding.X962, serialization.PublicFormat.UncompressedPoint)
        out = sys.argv[3] if len(sys.argv) > 3 else ENC
        open(out, 'w').write(json.dumps({'v': 1, 'eph': base64.b64encode(eph_pub).decode(),
                                         'nonce': base64.b64encode(nonce).decode(), 'ct': base64.b64encode(ct).decode()}))
        print('geschrieben:', out)
    elif mode == 'decrypt':
        if not os.path.exists(ENC):
            print('kein play.enc'); sys.exit(2)
        e = json.load(open(ENC))
        eph = ec.EllipticCurvePublicKey.from_encoded_point(ec.SECP256R1(), base64.b64decode(e['eph']))
        key = _kdf(privat().exchange(ec.ECDH(), eph))
        daten = AESGCM(key).decrypt(base64.b64decode(e['nonce']), base64.b64decode(e['ct']), INFO)
        fd = os.open(sys.argv[2], os.O_WRONLY | os.O_CREAT | os.O_TRUNC, 0o600)
        os.write(fd, daten); os.close(fd)
        print('client_email=' + json.loads(daten).get('client_email', '?'))


if __name__ == '__main__':
    main()
