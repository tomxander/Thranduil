"""Builds, packages and signs Tranduil on Zen, on this PC.

Stages, each a script run in MozillaBuild's shell (E:\\tw\\*.sh; see docs/build-notes.md):
  layer    zapply.py and zbrand.py on E:\\tw\\zen
  build    import Zen's patches and ours, then `mach build`
  package  `mach package`: the zip and the NSIS installer in dist\\
  sign     sign the shipped binaries that aren't signed yet where the build keeps them
           (dist\\bin), package again so the installer carries them, then sign the installer

Run: python scripts/zbuild.py sign   (or layer, build, package)
"""
from __future__ import annotations

import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path
from typing import Callable

import signer

OBJ = Path(r"E:\tw\zen\engine\obj-x86_64-pc-windows-msvc")
DIST = OBJ / "dist"
STAGING = DIST / "tranduil"
BIN = DIST / "bin"
SHELL_SCRIPTS = Path(r"E:\tw")


@dataclass(frozen=True)
class SigningPlan:
    sign: list[Path]  # in dist\bin, so the next package copies the signed file
    made_by_packaging: list[Path]  # relative paths: made while packaging, can't be signed first


def shipped_binaries(staging: Path) -> list[Path]:
    return sorted(p for p in staging.rglob("*") if p.is_file() and p.suffix.lower() in (".exe", ".dll"))


def signing_plan(staging: Path, bin_dir: Path, is_signed: Callable[[Path], bool]) -> SigningPlan:
    sign, made = [], []
    for shipped in shipped_binaries(staging):
        rel = shipped.relative_to(staging)
        built = bin_dir / rel
        if not built.exists():
            made.append(rel)
        elif not is_signed(built):  # Microsoft's runtime DLLs come signed: leave them be
            sign.append(built)
    return SigningPlan(sign, made)


def installer(dist: Path) -> Path:
    """The installer for the version just packaged (dist/package_name.txt names it)."""
    named = dist / "package_name.txt"
    if named.exists():
        base = named.read_text(encoding="utf-8").strip().removesuffix(".zip")
        current = dist / f"{base}.installer.exe"
        if current.exists():
            return current
    found = sorted(dist.glob("tranduil-*.installer.exe"))
    if len(found) != 1:
        raise FileNotFoundError(f"expected one installer in {dist}, found {len(found)}")
    return found[0]


def has_signature(path: Path) -> bool:
    ps = f"(Get-AuthenticodeSignature -LiteralPath '{path}').SignerCertificate -ne $null"
    r = subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, text=True)
    return r.stdout.strip() == "True"


def run_stage(script: str) -> None:
    """Runs E:\\tw\\<script>.cmd (MozillaBuild's shell, the env on E:), output in <script>.log."""
    log = SHELL_SCRIPTS / f"{script}.log"
    with log.open("w", encoding="utf-8") as out:
        rc = subprocess.run(["cmd", "/c", str(SHELL_SCRIPTS / f"{script}.cmd")], stdout=out,
                            stderr=subprocess.STDOUT).returncode
    if rc != 0:
        raise RuntimeError(f"{script} failed: see {log}")


def sign() -> None:
    plan = signing_plan(STAGING, BIN, has_signature)
    signer.sign(plan.sign, "test")
    run_stage("zen-package")
    setup = installer(DIST)
    signer.sign([setup], "test")
    print(f"signed {len(plan.sign)} binaries and {setup.name}")
    if plan.made_by_packaging:
        print("made while packaging, so unsigned:", ", ".join(p.as_posix() for p in plan.made_by_packaging))


STAGES = {
    "layer": lambda: (subprocess.run([sys.executable, str(Path(__file__).with_name("zapply.py"))], check=True),
                      subprocess.run([sys.executable, str(Path(__file__).with_name("zbrand.py"))], check=True)),
    "build": lambda: run_stage("zen-rebrand"),
    "package": lambda: run_stage("zen-package"),
    "sign": sign,
}


def main(argv: list[str]) -> int:
    if len(argv) != 1 or argv[0] not in STAGES:
        print("usage: zbuild.py " + "|".join(STAGES))
        return 2
    STAGES[argv[0]]()
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
