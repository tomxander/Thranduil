"""Tranduil's update releases on Zen: signed MARs, update.xml and SHA256SUMS for Tom's site.

The MAR key is made once, into %TRANDUIL_KEYS%\\mar (default ~\\.tranduil-keys\\mar) (never committed): a 4096-bit RSA
key and its certificate, held in an NSS key store that Mozilla's signmar signs with, as Zen's own
scripts/mar_sign.sh does. Only public_key.der leaves that folder: it goes into the repo
(branding/mar/tranduil-mar.der) and, through zapply, into the updater, which then refuses any MAR
not signed with our key.

Run:
  python scripts/zrelease.py key                       (once)
  python scripts/zrelease.py make VERSION BASE_URL DEST   (after zbuild.py package)
  python scripts/zrelease.py scoop VERSION ZIP_URL ZIP    (the Scoop manifest, once the zip is up)

It releases only the release build (obj-release, made by zbuild.py) and refuses a developer build:
an update must never turn an installed copy into one.
"""
from __future__ import annotations

import datetime
import hashlib
import json
import os
import subprocess
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

import workdir

from cryptography import x509
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import rsa
from cryptography.hazmat.primitives.serialization import pkcs12
from cryptography.x509.oid import NameOID

ROOT = Path(__file__).resolve().parents[1]
KEYS = workdir.KEYS / "mar"
OBJ = workdir.obj(release=True)  # zbuild.py's release build, never the dev objdir
BIN = OBJ / "dist" / "bin"  # signmar, certutil, pk12util and the NSS DLLs they need
MAR = OBJ / "dist" / "host" / "bin" / "mar.exe"
CHANNEL = "tranduil"
# Where the browser asks (application.ini's [AppUpdate] URL, after the host):
# /updates/browser/%BUILD_TARGET%/%CHANNEL%/update.xml
FEED_PATH = f"updates/browser/WINNT_x86_64-msvc-x64/{CHANNEL}/update.xml"
NICK = "tranduil-mar"
PASSWORD = ""  # the store sits in Tom's own profile folder; an empty password, as Zen's default
SECRET_MARKERS = (b"PRIVATE KEY", b"BEGIN RSA", b"BEGIN ENCRYPTED")


class SecretInRelease(RuntimeError):
    pass


class NotOfficial(RuntimeError):
    pass


def is_official(obj: Path) -> bool:
    """True for a build configured as Zen's release build (MOZILLA_OFFICIAL, from ZEN_RELEASE)."""
    conf = obj / "config" / "autoconf.mk"
    return conf.exists() and any(line.split() == ["MOZILLA_OFFICIAL", "=", "1"]
                                 for line in conf.read_text(encoding="utf-8", errors="replace").splitlines())


def tools_available() -> bool:
    return all((BIN / t).exists() for t in ("signmar.exe", "certutil.exe", "pk12util.exe")) and MAR.exists()


def _nss(tool: str, *args: str) -> subprocess.CompletedProcess:
    env = {**os.environ, "PATH": f"{BIN};{os.environ.get('PATH', '')}"}
    return subprocess.run([str(BIN / tool), *args], capture_output=True, text=True, cwd=BIN, env=env)


def make_key(keys: Path = KEYS) -> Path:
    """Makes the MAR key, its certificate (public_key.der) and the NSS store signmar uses."""
    if (keys / "private_key.pem").exists() or (keys / "nss").exists():
        raise FileExistsError(f"{keys} already holds a MAR key")
    (keys / "nss").mkdir(parents=True)
    key = rsa.generate_private_key(public_exponent=65537, key_size=4096)
    name = x509.Name([x509.NameAttribute(NameOID.COMMON_NAME, "Tranduil MAR Signing")])
    cert = (x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key())
            .serial_number(x509.random_serial_number())
            .not_valid_before(datetime.datetime(2000, 1, 1, tzinfo=datetime.timezone.utc))
            .not_valid_after(datetime.datetime(9999, 12, 31, 23, 59, 59, tzinfo=datetime.timezone.utc))
            .sign(key, hashes.SHA384()))
    (keys / "private_key.pem").write_bytes(key.private_bytes(
        serialization.Encoding.PEM, serialization.PrivateFormat.PKCS8, serialization.NoEncryption()))
    (keys / "public_key.der").write_bytes(cert.public_bytes(serialization.Encoding.DER))
    p12 = keys / "key.p12"
    p12.write_bytes(pkcs12.serialize_key_and_certificates(
        NICK.encode(), key, cert, None, serialization.NoEncryption()))
    store = f"sql:{keys / 'nss'}"
    for step in (("certutil.exe", "-N", "-d", store, "--empty-password"),
                 ("pk12util.exe", "-i", str(p12), "-d", store, "-W", PASSWORD, "-K", PASSWORD)):
        r = _nss(*step)
        if r.returncode != 0:
            raise RuntimeError(f"{step[0]} failed: {r.stderr or r.stdout}")
    p12.unlink()
    return keys


def create_mar(payload: Path, out: Path, version: str) -> None:
    files = sorted(p.relative_to(payload).as_posix() for p in payload.rglob("*") if p.is_file())
    r = subprocess.run([str(MAR), "-H", CHANNEL, "-V", version, "-C", str(payload), "-c", str(out), *files],
                       capture_output=True, text=True)
    if r.returncode != 0:
        raise RuntimeError(f"mar failed: {r.stderr or r.stdout}")


def sign_mar(unsigned: Path, signed: Path, keys: Path = KEYS) -> None:
    unsigned, signed, keys = unsigned.resolve(), signed.resolve(), keys.resolve()  # signmar runs in BIN
    r = _nss("signmar.exe", "-d", f"sql:{keys / 'nss'}", "-n", NICK, "-s", str(unsigned), str(signed))
    if r.returncode != 0:
        raise RuntimeError(f"signmar failed: {r.stderr or r.stdout}")


def verify_mar(mar: Path, public_der: Path) -> bool:
    mar, public_der = mar.resolve(), public_der.resolve()  # signmar runs in BIN
    return _nss("signmar.exe", "-D", str(public_der), "-v", str(mar)).returncode == 0


def update_xml(mar: Path, version: str, app_version: str, build_id: str, base_url: str) -> str:
    data = mar.read_bytes()
    updates = ET.Element("updates")
    update = ET.SubElement(updates, "update", type="minor", displayVersion=version, appVersion=app_version,
                           buildID=build_id)
    ET.SubElement(update, "patch", type="complete", URL=f"{base_url.rstrip('/')}/{mar.name}",
                  hashFunction="sha512", hashValue=hashlib.sha512(data).hexdigest(), size=str(len(data)))
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + ET.tostring(updates, encoding="unicode") + "\n"


def write_sha256sums(folder: Path) -> None:
    lines = [f"{hashlib.sha256(p.read_bytes()).hexdigest()}  {p.name}"
             for p in sorted(folder.iterdir()) if p.is_file() and p.name != "SHA256SUMS"]
    (folder / "SHA256SUMS").write_text("\n".join(lines) + "\n", encoding="ascii", newline="\n")


def assert_no_secrets(folder: Path) -> None:
    for p in folder.rglob("*"):
        if p.is_file() and (p.suffix.lower() in (".pem", ".p12", ".pfx", ".key", ".db")
                            or any(m in p.read_bytes()[:1 << 20] for m in SECRET_MARKERS)):
            raise SecretInRelease(f"{p} looks like key material: not publishing")


STAGING = OBJ / "dist" / "tranduil"
REPO_CERT = ROOT / "branding" / "mar" / "tranduil-mar.der"


def build_id(staging: Path = STAGING) -> str:
    for line in (staging / "application.ini").read_text(encoding="utf-8").splitlines():
        if line.startswith("BuildID="):
            return line.split("=", 1)[1].strip()
    raise ValueError("no BuildID in application.ini")


def make(version: str, base_url: str, dest: Path, keys: Path = KEYS, cert: Path = REPO_CERT) -> Path:
    """The release folder for VERSION: the signed full MAR, its feed at FEED_PATH, SHA256SUMS."""
    if not is_official(OBJ):
        raise NotOfficial(f"{OBJ} isn't an official release build: run `python scripts/zbuild.py build` first")
    dest.mkdir(parents=True, exist_ok=True)
    unsigned = workdir.WORK / "tmp" / f"tranduil-{version}.unsigned.mar"
    (workdir.WORK / "zen-mar.env").write_text(
        f'OUT_MAR="{unsigned.as_posix().replace("E:/", "/e/")}"\nVERSION="{version}"\n', encoding="ascii", newline="\n")
    with open(workdir.WORK / "zen-mar.log", "w", encoding="utf-8") as log:
        rc = subprocess.run(["cmd", "/c", str(workdir.WORK / "zen-mar.cmd")], stdout=log, stderr=subprocess.STDOUT,
                            env={**os.environ, "TRANDUIL_RELEASE": "1"}).returncode
    if rc != 0 or not unsigned.exists():
        raise RuntimeError(f"make_full_update.sh failed: see {workdir.WORK / 'zen-mar.log'}")
    mar = dest / f"tranduil-{version}.complete.mar"
    sign_mar(unsigned, mar, keys)
    unsigned.unlink()
    if not verify_mar(mar, cert):
        mar.unlink()
        raise RuntimeError(f"the signed MAR doesn't verify against {cert}")
    feed = dest / FEED_PATH
    feed.parent.mkdir(parents=True, exist_ok=True)
    feed.write_text(update_xml(mar, version, version, build_id(STAGING), base_url), encoding="utf-8")
    write_sha256sums(dest)
    assert_no_secrets(dest)
    return dest


def scoop_manifest(version: str, url: str, zip_path: Path) -> dict:
    """Scoop's manifest for a release's portable zip (the bucket in bucket/). Scoop updates this
    copy, so Tranduil's own updater is turned off in it with Firefox's policies file."""
    if not url.startswith("https://"):
        raise ValueError("the zip's address must be https")
    digest = hashlib.sha256(Path(zip_path).read_bytes()).hexdigest()
    policies = '{\"policies\":{\"DisableAppUpdate\":true}}'
    return {
        "version": version,
        "description": "A quiet, private web browser for Windows.",
        "homepage": "https://github.com/tomxander/Thranduil",
        "license": "MIT",
        "url": url,
        "hash": digest,
        "extract_dir": "tranduil",
        "bin": "tranduil.exe",
        "shortcuts": [["tranduil.exe", "Tranduil"]],
        "post_install": [
            "New-Item -ItemType Directory -Force \"$dir\\distribution\" | Out-Null",
            f"Set-Content -Encoding ascii \"$dir\\distribution\\policies.json\" '{policies}'",
        ],
        "notes": "Scoop updates Tranduil here: run `scoop update tranduil`.",
    }


def write_scoop(version: str, url: str, zip_path: Path, bucket: Path = ROOT / "bucket") -> Path:
    out = bucket / "tranduil.json"
    out.write_text(json.dumps(scoop_manifest(version, url, zip_path), indent=4) + "\n", encoding="utf-8")
    return out


def main(argv: list[str]) -> int:
    if argv[:1] == ["make"] and len(argv) == 4:
        out = make(argv[1], argv[2], Path(argv[3]))
        print(f"release for {argv[1]} in {out}")
        return 0
    if argv[:1] == ["scoop"] and len(argv) == 4:
        out = write_scoop(argv[1], argv[2], Path(argv[3]))
        print(f"Scoop manifest for {argv[1]} in {out}")
        return 0
    if argv[:1] == ["key"]:
        keys = make_key()
        print(f"MAR key made in {keys}; public certificate: {keys / 'public_key.der'}")
        return 0
    print(__doc__)
    return 2


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
