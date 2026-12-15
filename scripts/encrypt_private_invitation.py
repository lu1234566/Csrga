"""Run only on a private machine, outside the Git checkout; outputs are new files."""
import argparse
import base64
import gzip
import json
import os
from pathlib import Path
from cryptography.hazmat.primitives.ciphers.aead import AESGCM

def exclusive(path, data):
    with os.fdopen(os.open(path, os.O_WRONLY | os.O_CREAT | os.O_EXCL, 0o600), "wb") as dst:
        dst.write(data)

def main():
    p=argparse.ArgumentParser()
    p.add_argument("base",type=Path)
    p.add_argument("--cipher",type=Path,required=True)
    p.add_argument("--key",type=Path,required=True)
    args=p.parse_args()
    raw=args.base.read_bytes()
    if len(raw)>15_000_000 or json.loads(raw).get("format")!="mentoria360-local-v2":
        raise ValueError("Base inválida.")
    if args.cipher.exists() or args.key.exists():
        raise FileExistsError("Escolha duas saídas novas.")
    key=AESGCM.generate_key(256)
    nonce=os.urandom(12)
    compressed=gzip.compress(raw,mtime=0)
    encrypted=AESGCM(key).encrypt(nonce,compressed,b"mentoria360-link-v1")
    assert gzip.decompress(AESGCM(key).decrypt(nonce,encrypted,b"mentoria360-link-v1"))==raw
    exclusive(args.cipher,nonce+encrypted)
    exclusive(args.key,base64.urlsafe_b64encode(key).rstrip(b"="))
    print("Cifra autenticada validada; chave e arquivo preservados separadamente.")
if __name__=="__main__":main()
