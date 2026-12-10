"""The Ed25519 key that signs Tranduil's update feed.

The private key lives only in %USERPROFILE%\\.tranduil-keys and must be backed up somewhere safe:
without it, installed copies can't be updated (see docs/RELEASING.md). The public half is
embedded in tranduil_update.exe.

Run once: python scripts/keys.py new
"""
from __future__ import annotations

import sys
from pathlib import Path

from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from signer import KEYS_DIR

ROOT = Path(__file__).resolve().parents[1]
PRIV = KEYS_DIR / "update_priv.key"
PUB = ROOT / "updater" / "cmd" / "tranduil_update" / "update_pub.key"

_RAW = dict(encoding=serialization.Encoding.Raw)


def new_keypair(priv: Path = PRIV, pub: Path = PUB) -> None:
    if priv.exists():
        raise FileExistsError(f"{priv} already exists: replacing it would orphan every installed copy")
    key = Ed25519PrivateKey.generate()
    priv.parent.mkdir(parents=True, exist_ok=True)
    pub.parent.mkdir(parents=True, exist_ok=True)
    priv.write_bytes(key.private_bytes(format=serialization.PrivateFormat.Raw,
                                       encryption_algorithm=serialization.NoEncryption(), **_RAW))
    pub.write_bytes(key.public_key().public_bytes(format=serialization.PublicFormat.Raw, **_RAW))


def load_private(priv: Path = PRIV) -> Ed25519PrivateKey:
    return Ed25519PrivateKey.from_private_bytes(priv.read_bytes())


def main() -> int:
    if sys.argv[1:] != ["new"]:
        print("usage: python scripts/keys.py new")
        return 2
    new_keypair()
    print(f"private key: {PRIV} (back this up)\npublic key: {PUB}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
