"""Code signing for Tranduil's binaries and installer.

Two backends:
- "test": a self-signed certificate kept as a file in the keys folder. It is never added to
  Windows' trust store, so verify() accepts it only when its exact thumbprint is pinned. For
  local builds and tests.
- "azure": Azure Trusted Signing through signtool's /dlib. Needs TRANDUIL_AZURE_METADATA (the
  metadata.json path) and TRANDUIL_AZURE_DLIB (Azure.CodeSigning.Dlib.dll). Used for releases
  once Tom has an account.
"""
from __future__ import annotations

import datetime
import json
import os
import subprocess
from pathlib import Path
from typing import Literal

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import ExtendedKeyUsageOID, NameOID

KEYS_DIR = Path(os.environ.get("USERPROFILE", "~")).expanduser() / ".tranduil-keys"
TEST_PFX = "test-codesign.pfx"
TEST_THUMB = "test-codesign.thumbprint"
TEST_PASSWORD = "tranduil-test"  # guards nothing: the certificate is trusted nowhere
TIMESTAMP_URL = "http://timestamp.acs.microsoft.com"


def signtool() -> Path:
    bins = Path(r"C:\Program Files (x86)\Windows Kits\10\bin")
    found = sorted(bins.glob("10.*/x64/signtool.exe"))
    if not found:
        raise FileNotFoundError("signtool.exe not found: install the Windows SDK")
    return found[-1]


def make_test_cert(keys_dir: Path = KEYS_DIR) -> Path:
    keys_dir.mkdir(parents=True, exist_ok=True)
    pfx = keys_dir / TEST_PFX
    if pfx.exists():
        raise FileExistsError(f"{pfx} already exists")
    key = rsa.generate_private_key(public_exponent=65537, key_size=3072)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Tranduil Test Signing (not trusted)")])
    now = datetime.datetime.now(datetime.timezone.utc)
    cert = (x509.CertificateBuilder()
            .subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(now - datetime.timedelta(days=1))
            .not_valid_after(now + datetime.timedelta(days=3650))
            .add_extension(x509.ExtendedKeyUsage([ExtendedKeyUsageOID.CODE_SIGNING]), critical=False)
            .add_extension(x509.KeyUsage(True, False, False, False, False, False, False, False, False), critical=True)
            .sign(key, hashes.SHA256()))
    pfx.write_bytes(pkcs12.serialize_key_and_certificates(
        b"tranduil-test", key, cert, None, serialization.BestAvailableEncryption(TEST_PASSWORD.encode())))
    (keys_dir / TEST_THUMB).write_text(cert.fingerprint(hashes.SHA1()).hex().upper() + "\n")
    return pfx


def test_thumbprint(keys_dir: Path = KEYS_DIR) -> str:
    return (keys_dir / TEST_THUMB).read_text().strip()


def sign(paths: list[Path], backend: Literal["test", "azure"], keys_dir: Path = KEYS_DIR) -> None:
    if not paths:
        return
    if backend == "test":
        args = ["/f", str(keys_dir / TEST_PFX), "/p", TEST_PASSWORD]
    elif backend == "azure":
        metadata = os.environ.get("TRANDUIL_AZURE_METADATA")
        dlib = os.environ.get("TRANDUIL_AZURE_DLIB")
        if not metadata or not dlib:
            raise RuntimeError("Azure Trusted Signing not configured: set TRANDUIL_AZURE_METADATA "
                               "and TRANDUIL_AZURE_DLIB")
        args = ["/tr", TIMESTAMP_URL, "/td", "SHA256", "/dlib", dlib, "/dmdf", metadata]
    else:
        raise ValueError(f"unknown signing backend {backend!r}")
    subprocess.run([str(signtool()), "sign", "/fd", "SHA256", *args, *map(str, paths)],
                   check=True, capture_output=True, text=True)


def _signature(path: Path) -> dict:
    ps = ("$s = Get-AuthenticodeSignature -LiteralPath $env:TRANDUIL_SIGFILE; "
          "@{status = [string]$s.Status; thumb = $s.SignerCertificate.Thumbprint; "
          "subject = $s.SignerCertificate.Subject} | ConvertTo-Json -Compress")
    out = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", ps],
                         capture_output=True, text=True, check=True,
                         env={**os.environ, "TRANDUIL_SIGFILE": str(path)})
    return json.loads(out.stdout)


def verify(path: Path, expect_thumbprint: str | None = None, expect_subject: str | None = None) -> bool:
    """True when the file's signature is intact and matches the pin.

    expect_subject (releases): the chain must reach a root Windows trusts and the signing
    certificate's subject must equal it exactly. Azure Trusted Signing renews its certificate about
    daily, so releases can't pin a thumbprint.
    expect_thumbprint (test builds): that exact certificate, even from an untrusted root.
    Neither: any signature that chains to a trusted root.
    """
    sig = _signature(path)
    if expect_subject is not None:
        return sig["status"] == "Valid" and sig.get("subject") == expect_subject
    if expect_thumbprint is not None and (sig.get("thumb") or "").upper() != expect_thumbprint.upper():
        return False
    if sig["status"] == "Valid":
        return True
    # An intact signature from an untrusted root reports UnknownError; a changed file reports
    # HashMismatch and an unsigned one NotSigned, so pinning only rescues the first.
    return expect_thumbprint is not None and sig["status"] == "UnknownError"
