"""Builds the folder that goes on Tom's website for one Tranduil release.

out/
  Tranduil_<version>_installer_x64.exe
  stable.json        {"version", "url", "sha256", "size"}: what tranduil_update.exe reads
  stable.json.sig    raw Ed25519 signature of stable.json's exact bytes
  SHA256SUMS
  LICENSES/          Chromium's credits and the licences Tranduil ships under
"""
from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PublicKey

import keys
import signer
import version as versions


def make(installer: Path, version: str, base_url: str, out: Path, priv_key: Path,
         expect_thumbprint: str | None = None, licences: dict[str, Path] | None = None,
         expect_subject: str | None = None, pub_key: Path = keys.PUB) -> Path:
    """licences maps the name each file gets in LICENSES/ to its source, so that several projects'
    files called LICENSE don't overwrite each other. pub_key is the key the updater embeds; the
    feed's signature must verify against it."""
    versions.as_tuple(version)  # raises on a malformed version
    if not signer.verify(installer, expect_thumbprint=expect_thumbprint, expect_subject=expect_subject):
        raise ValueError(f"{installer} is not signed (or not by the expected certificate)")

    out.mkdir(parents=True, exist_ok=True)
    name = f"Tranduil_{version}_installer_x64.exe"
    shutil.copyfile(installer, out / name)
    data = (out / name).read_bytes()

    manifest = {"version": version, "url": f"{base_url.rstrip('/')}/{name}",
                "sha256": hashlib.sha256(data).hexdigest(), "size": len(data)}
    body = json.dumps(manifest, separators=(",", ":")).encode()
    (out / "stable.json").write_bytes(body)
    sig = keys.load_private(priv_key).sign(body)
    try:
        Ed25519PublicKey.from_public_bytes(pub_key.read_bytes()).verify(sig, body)
    except (ValueError, InvalidSignature) as exc:
        raise ValueError(f"the signing key doesn't match the key embedded in the updater ({pub_key})") from exc
    (out / "stable.json.sig").write_bytes(sig)

    if licences:
        (out / "LICENSES").mkdir(exist_ok=True)
        for dest_name, src in licences.items():
            shutil.copyfile(src, out / "LICENSES" / dest_name)

    sums = [f"{hashlib.sha256((out / n).read_bytes()).hexdigest()}  {n}"
            for n in (name, "stable.json", "stable.json.sig")]
    (out / "SHA256SUMS").write_text("\n".join(sums) + "\n", newline="\n")
    return out
