"""Builds, packages and signs Tranduil on Zen, on this PC.

Stages, each a script run in MozillaBuild's shell (E:\\tw\\*.sh; see docs/build-notes.md):
  layer    zapply.py and zbrand.py on E:\\tw\\zen
  build    import Zen's patches and ours, then `mach build`
  package  `mach package`: the zip and the NSIS installer in dist\\
  sign     sign the shipped binaries that aren't signed yet where the build keeps them
           (dist\\bin), package again so the installer carries them, then sign the installer

build, package and sign make the release build: Zen's own release settings (ZEN_RELEASE:
MOZILLA_OFFICIAL, --enable-release, optimised, thin LTO) in its own objdir, obj-release, through
scripts/zen-shell/mozconfig-release. Add --dev for a developer build in the dev objdir, the one the
quick rebuilds (zen-ui, zen-prefs), zshot and the probes use.

Run: python scripts/zbuild.py sign   (or layer, build, package; add --dev for a dev build)
"""
from __future__ import annotations

import os
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

import workdir
from typing import Callable

import signer

SHELL_SCRIPTS = workdir.WORK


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


def run_stage(script: str, release: bool) -> None:
    """Runs E:\\tw\\<script>.cmd (MozillaBuild's shell, the env on E:), output in <script>.log.
    TRANDUIL_RELEASE tells the script which build: 1 the release build, 0 the dev build."""
    log = SHELL_SCRIPTS / f"{script}.log"
    env = {**os.environ, "TRANDUIL_RELEASE": "1" if release else "0"}
    with log.open("w", encoding="utf-8") as out:
        rc = subprocess.run(["cmd", "/c", str(SHELL_SCRIPTS / f"{script}.cmd")], stdout=out,
                            stderr=subprocess.STDOUT, env=env).returncode
    if rc != 0:
        raise RuntimeError(f"{script} failed: see {log}")


def sign(release: bool) -> None:
    dist = workdir.obj(release) / "dist"
    plan = signing_plan(dist / "tranduil", dist / "bin", has_signature)
    signer.sign(plan.sign, "test")
    run_stage("zen-package", release)
    setup = installer(dist)
    signer.sign([setup], "test")
    print(f"signed {len(plan.sign)} binaries and {setup.name}")
    if plan.made_by_packaging:
        print("made while packaging, so unsigned:", ", ".join(p.as_posix() for p in plan.made_by_packaging))


STAGES = {
    "layer": lambda release: (
        subprocess.run([sys.executable, str(Path(__file__).with_name("zapply.py"))], check=True),
        subprocess.run([sys.executable, str(Path(__file__).with_name("zbrand.py"))], check=True)),
    "build": lambda release: run_stage("zen-rebrand", release),
    "package": lambda release: run_stage("zen-package", release),
    "sign": sign,
}


def main(argv: list[str]) -> int:
    dev = "--dev" in argv
    args = [a for a in argv if a != "--dev"]
    if len(args) != 1 or args[0] not in STAGES:
        print("usage: zbuild.py " + "|".join(STAGES) + " [--dev]")
        return 2
    STAGES[args[0]](not dev)
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
