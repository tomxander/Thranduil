"""One command from pinned upstream to a signed Tranduil release folder.

Run from an x64 Developer Command Prompt for VS 2022:
  python scripts/tbuild.py --rev 1 --sign test --base-url http://127.0.0.1:8765
  python scripts/tbuild.py --rev 1 --sign azure --base-url https://<site>/tranduil/update
A security release that a Tranduil patch blocks can ship without it: --drop crlset.patch
Stops at the first failing stage and names it.
"""
from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

import check_env
import fetch_upstream
import make_release
import prepare_tree
import signer
import version as versions

ROOT = Path(__file__).resolve().parents[1]
WORK = Path(r"E:\tw")
UCW = WORK / "ucw"
OUT = UCW / "build" / "src" / "out" / "Default"
GO = WORK / "tools" / "go" / "bin" / "go.exe"

INNER = ("chrome.exe", "chrome_proxy.exe", "chrome.dll", "chrome_elf.dll", "chrome_wer.dll",
         "chrome_pwa_launcher.exe", "elevation_service.exe", "notification_helper.exe", "setup.exe",
         "libEGL.dll", "libGLESv2.dll", "vk_swiftshader.dll", "vulkan-1.dll", "d3dcompiler_47.dll",
         "eventlog_provider.dll", "tranduil_update.exe")
MUST_EXIST = {"chrome.exe", "chrome.dll", "chrome_elf.dll", "setup.exe", "tranduil_update.exe"}


class StageFailed(RuntimeError):
    pass


def parse_args(argv: list[str]) -> argparse.Namespace:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--rev", type=int, required=True, help="Tranduil revision on this Chromium (1-99)")
    ap.add_argument("--sign", choices=("test", "azure"), required=True)
    ap.add_argument("--base-url", required=True, help="where the release folder will be served")
    ap.add_argument("--drop", nargs="*", default=[], help="Tranduil patches to leave out")
    mode = ap.add_mutually_exclusive_group()
    mode.add_argument("--no-chromium-build", action="store_true",
                      help="reuse the existing Chromium build; only rebuild the updater, sign and repack")
    mode.add_argument("--resume", action="store_true",
                      help="keep the patched tree and carry on compiling where the last build stopped")
    return ap.parse_args(argv)


def plan_stages(args: argparse.Namespace) -> list[str]:
    stages = ["preflight", "check_env", "fetch_upstream", "prepare_tree", "clean_source", "upstream_build",
              "build_updater", "copy_extension", "sign_binaries", "repack_installer", "sign_installer",
              "make_release"]
    if args.no_chromium_build:
        stages = [s for s in stages if s not in ("fetch_upstream", "prepare_tree", "clean_source", "upstream_build")]
    if args.resume:
        stages = [s for s in stages if s not in ("fetch_upstream", "prepare_tree", "clean_source")]
    return stages


def feed_url(args) -> str:
    return args.base_url.rstrip("/") + "/"


def updater_ldflags(args) -> str:
    """How the updater recognises Tranduil's installers. Releases pin the certificate subject (Azure
    renews the certificate itself about daily); test builds pin the test certificate's thumbprint."""
    flags = [f"-X main.defaultFeed={feed_url(args)}"]
    if args.sign == "test":
        flags += [f"-X main.thumbprints={signer.test_thumbprint(signer.KEYS_DIR)}", "-X main.allowUntrusted=true"]
    else:
        flags += [f'-X "main.signerSubject={os.environ["TRANDUIL_RELEASE_SUBJECT"]}"']
    return " ".join(flags + ["-s -w"])


def inner_binaries(out: Path) -> list[Path]:
    return [out / n for n in INNER]


def tranduil_version(args) -> str:
    chromium = (ROOT / "upstream" / "ucw" / "ungoogled-chromium" / "chromium_version.txt").read_text().strip()
    return versions.tranduil_version(chromium, args.rev)


def _run(cmd: list[str], cwd: Path | None = None, env: dict | None = None) -> None:
    print("  $", " ".join(map(str, cmd)), flush=True)
    subprocess.run(list(map(str, cmd)), cwd=cwd, check=True, env=env)


def clean_source(ucw: Path) -> None:
    """Upstream build.py can't build into an existing source tree (it re-unpacks and then fails
    creating out/Default), so each build starts from a clean build/src. The download cache stays."""
    src = ucw / "build" / "src"
    if src.exists():
        print(f"  removing {src} (the download cache is kept)", flush=True)
        fetch_upstream._rmtree(src)  # clears read-only git pack files too


def check_update_key(priv: Path, pub: Path) -> None:
    """The updater embeds pub; every feed is signed with priv. A mismatch ships an updater that
    rejects every future update."""
    import keys
    from cryptography.hazmat.primitives import serialization as s
    derived = keys.load_private(priv).public_key().public_bytes(s.Encoding.Raw, s.PublicFormat.Raw)
    if pub.read_bytes() != derived:
        raise RuntimeError(f"{pub} doesn't match the private key in {priv}")


# --- stages -----------------------------------------------------------------------------

def preflight(args) -> None:
    if args.sign == "azure":
        missing = [v for v in ("TRANDUIL_AZURE_METADATA", "TRANDUIL_AZURE_DLIB", "TRANDUIL_RELEASE_SUBJECT")
                   if not os.environ.get(v)]
        if missing:
            raise RuntimeError(f"Azure signing needs {', '.join(missing)}")
    elif not (signer.KEYS_DIR / signer.TEST_PFX).exists():
        signer.make_test_cert(signer.KEYS_DIR)
    if not (signer.KEYS_DIR / "update_priv.key").exists():
        raise RuntimeError("no update-signing key: run python scripts/keys.py new (once, then back it up)")
    check_update_key(signer.KEYS_DIR / "update_priv.key", ROOT / "updater" / "cmd" / "tranduil_update" / "update_pub.key")
    if not os.environ.get("VCINSTALLDIR"):
        raise RuntimeError("run from an x64 Developer Command Prompt for VS 2022")


def stage_check_env(args) -> None:
    failed = [r for r in check_env.run_checks(check_env.Probe()) if not r.ok and r.name != "disk_e"]
    if failed:
        raise RuntimeError("; ".join(f"{r.name}: {r.detail}" for r in failed))


def stage_fetch_upstream(args) -> None:
    fetch_upstream.fetch(fetch_upstream.read_pin(ROOT / "upstream" / "ucw.pin"), ROOT / "upstream" / "ucw")


def stage_prepare_tree(args) -> None:
    prepare_tree.prepare(ROOT / "upstream" / "ucw", ROOT / "patches", WORK, drop=args.drop, rev=args.rev)


def stage_clean_source(args) -> None:
    clean_source(UCW)


def build_env(base: dict, work: Path = WORK) -> dict:
    """The compile's temporary files go to the work drive, not C:. The gn that
    build.py bootstraps into out\\Default goes on PATH, where V8's metagen looks."""
    tmp = work / "tmp"
    tmp.mkdir(parents=True, exist_ok=True)
    out = work / "ucw" / "build" / "src" / "out" / "Default"
    env = {k: v for k, v in base.items() if k.upper() != "PATH"}
    path = next((v for k, v in base.items() if k.upper() == "PATH"), "")
    env["PATH"] = f"{out};{path}" if path else str(out)
    return {**env, "TEMP": str(tmp), "TMP": str(tmp)}


def upstream_build_cmd(args) -> tuple[list[str], Path]:
    """A fresh build runs upstream's build.py. A resumed one runs only its final ninja step, in the
    already unpacked, patched and generated tree (the caller's environment must have vcvars set)."""
    if not args.resume:
        return [sys.executable, "build.py", "--tarball"], UCW
    src = UCW / "build" / "src"
    return [str(src / "third_party" / "ninja" / "ninja.exe"), "-C", r"out\Default",
            "chrome", "chromedriver", "mini_installer"], src


def clear_empty_midl_placeholders(src: Path) -> list[Path]:
    """Deletes the empty .tlb files midl.py leaves in third_party\\win_build_output on a first
    build (ungoogled-chromium strips the checked-in ones). Left in place, a later build that
    changes the version, and so the updater's version-derived GUIDs, fails reading them."""
    removed = []
    for tlb in (src / "third_party" / "win_build_output").rglob("*.tlb"):
        if tlb.stat().st_size == 0:
            tlb.unlink()
            removed.append(tlb)
    return removed


def stage_upstream_build(args) -> None:
    if args.resume:
        for tlb in clear_empty_midl_placeholders(UCW / "build" / "src"):
            print(f"  cleared empty midl placeholder {tlb}")
    cmd, cwd = upstream_build_cmd(args)
    _run(cmd, cwd=cwd, env=build_env(dict(os.environ)))


def stage_build_updater(args) -> None:
    env = {**os.environ, "GOROOT": str(WORK / "tools" / "go"), "GOPATH": str(WORK / "gopath"),
           "GOCACHE": str(WORK / "gocache"), "CGO_ENABLED": "0", "GOOS": "windows", "GOARCH": "amd64"}
    _run([GO, "build", "-trimpath", "-ldflags", updater_ldflags(args), "-o", OUT / "tranduil_update.exe",
          "./cmd/tranduil_update"], cwd=ROOT / "updater", env=env)


def copy_extension(src: Path, out: Path, root: Path = ROOT) -> None:
    """Puts the built-in extension where Chromium loads it (<version>\\resources\\tranduil, from
    out\\Default\\resources\\tranduil) and the first-run preferences beside chrome.exe. Checks
    first that the blocker's generated files and the code lifted from Search are current."""
    _run(["node", root / "extension" / "shield" / "build.mjs", "--check"], cwd=root)
    _run([sys.executable, root / "scripts" / "lift_search.py", "--check"], cwd=root)
    dest = out / "resources" / "tranduil"
    if dest.exists():
        shutil.rmtree(dest)
    shutil.copytree(src, dest, ignore=shutil.ignore_patterns("test", "_metadata"))
    shutil.copyfile(root / "LICENSES" / "search.txt", dest / "LICENSE.Search.txt")
    shutil.copyfile(root / "branding" / "initial_preferences.json", out / "initial_preferences")


def stage_copy_extension(args) -> None:
    copy_extension(ROOT / "extension", OUT)


def stage_sign_binaries(args) -> None:
    present = [p for p in inner_binaries(OUT) if p.exists()]
    missing = MUST_EXIST - {p.name for p in present}
    if missing:
        raise RuntimeError(f"not built: {', '.join(sorted(missing))}")
    signer.sign(present, args.sign)


def stage_repack_installer(args) -> None:
    # The signed binaries are newer than the archive, so ninja repacks it with them.
    _run([UCW / "build" / "src" / "third_party" / "ninja" / "ninja.exe", "-C", OUT, "mini_installer"],
         cwd=UCW / "build" / "src")


def stage_sign_installer(args) -> None:
    signer.sign([OUT / "mini_installer.exe"], args.sign)


def stage_make_release(args) -> None:
    v = tranduil_version(args)
    credits = OUT / "gen" / "components" / "resources" / "about_credits.html"
    licences = {
        "about_credits.html": credits,  # Chromium and every third-party component it ships
        "LICENSE.ungoogled-chromium.txt": UCW / "ungoogled-chromium" / "LICENSE",
        "LICENSE.ungoogled-chromium-windows.txt": UCW / "LICENSE",
        "LICENSE.Tranduil.txt": ROOT / "LICENSE",
        "LICENSE.Search.txt": ROOT / "LICENSES" / "search.txt",  # code lifted into the extension
    }
    missing = [str(p) for p in licences.values() if not p.exists()]
    if missing:
        raise RuntimeError(f"licence files missing: {missing}")
    dest = WORK / "release" / v
    if dest.exists():
        shutil.rmtree(dest)
    if args.sign == "test":
        pin = {"expect_thumbprint": signer.test_thumbprint(signer.KEYS_DIR)}
    else:
        pin = {"expect_subject": os.environ["TRANDUIL_RELEASE_SUBJECT"]}
    make_release.make(OUT / "mini_installer.exe", v, args.base_url, dest, signer.KEYS_DIR / "update_priv.key",
                      licences=licences, **pin)
    print(f"release ready: {dest}")


STAGES = {
    "preflight": preflight, "check_env": stage_check_env, "fetch_upstream": stage_fetch_upstream,
    "prepare_tree": stage_prepare_tree, "clean_source": stage_clean_source, "upstream_build": stage_upstream_build,
    "build_updater": stage_build_updater, "copy_extension": stage_copy_extension,
    "sign_binaries": stage_sign_binaries,
    "repack_installer": stage_repack_installer, "sign_installer": stage_sign_installer,
    "make_release": stage_make_release,
}


def run(args, only: list[str] | None = None) -> None:
    for name in plan_stages(args):
        if only is not None and name not in only:
            continue
        print(f"== {name}", flush=True)
        try:
            STAGES[name](args)
        except Exception as exc:  # report which stage, keep the cause
            raise StageFailed(f"{name}: {exc}") from exc


def main(argv: list[str]) -> int:
    try:
        run(parse_args(argv))
    except StageFailed as exc:
        print(f"FAILED at {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
