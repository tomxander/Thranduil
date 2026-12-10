"""Builds the work copy of ungoogled-chromium-windows with Tranduil's patches added.

Upstream's build.py applies everything listed in patches/series, so ours go on the end of that
list as tranduil/<name>.patch. The work copy's build/ folder (Chromium's download cache and the
source tree) is never touched, so a re-run doesn't download Chromium again.

Run: python scripts/prepare_tree.py --work E:\\tw [--drop name.patch ...]
"""
from __future__ import annotations

import argparse
import shutil
import sys
from pathlib import Path

import version

ROOT = Path(__file__).resolve().parents[1]

# Left out of domain substitution so the component updater can reach its real address; only the
# CRLSet component is registered (crlset.patch), so certificate revocation is all it fetches.
DOMSUB_EXCLUDE = "components/component_updater/component_updater_url_constants.cc"

# Patches a security release may ship without. Dropping crlset.patch only loses revocation updates
# (upstream keeps the component updater blocked). The others are essential: without branding.patch
# the build installs over the user's Chromium, without update-launch.patch installed copies never
# update, and without coexist.patch it takes over Chromium's registry keys.
DROPPABLE = {"crlset.patch"}


def _series(path: Path) -> list[str]:
    if not path.exists():
        return []
    return [ln.strip() for ln in path.read_text().splitlines() if ln.strip() and not ln.startswith("#")]


def _exclude_from_domsub(out: Path) -> None:
    found = False
    for lst in (out / "domain_substitution.list", out / "ungoogled-chromium" / "domain_substitution.list"):
        if not lst.exists():
            continue
        lines = lst.read_text().splitlines()
        kept = [ln for ln in lines if ln.strip() != DOMSUB_EXCLUDE]
        found = found or len(kept) != len(lines)
        lst.write_text("".join(f"{ln}\n" for ln in kept))
    if not found:
        raise ValueError(f"{DOMSUB_EXCLUDE} is no longer in upstream's domain_substitution.list: "
                         "check where the component updater's URL lives now")


def prepare(upstream: Path, ours: Path, work: Path, drop: list[str] | None = None,
            rev: int | None = None) -> Path:
    drop = list(drop or [])
    our_series = _series(ours / "series")
    unknown = [d for d in drop if d not in our_series]
    if unknown:
        raise ValueError(f"can't drop {', '.join(unknown)}: not in {ours / 'series'}")
    essential = [d for d in drop if d not in DROPPABLE]
    if essential:
        raise ValueError(f"{', '.join(essential)} can't be dropped: fix it instead (droppable: {sorted(DROPPABLE)})")
    kept = [p for p in our_series if p not in drop]
    for name in kept:
        if not (ours / "tranduil" / name).exists():
            raise FileNotFoundError(f"{name} is in the series but {ours / 'tranduil' / name} doesn't exist")

    out = work / "ucw"
    out.mkdir(parents=True, exist_ok=True)
    # Not build/ (Chromium's cache and source tree live there) and not .git (git's read-only pack
    # files can't be copied over an earlier copy on Windows, and the build never reads them).
    shutil.copytree(upstream, out, dirs_exist_ok=True,
                    ignore=lambda d, names: [n for n in names if n == ".git" or (Path(d) == upstream and n == "build")])

    ours_dir = out / "patches" / "tranduil"
    if ours_dir.exists():
        shutil.rmtree(ours_dir)
    ours_dir.mkdir(parents=True)
    for name in kept:
        shutil.copy2(ours / "tranduil" / name, ours_dir / name)

    if "crlset.patch" in kept:  # without it every component would reach Google, so keep substituting
        _exclude_from_domsub(out)

    lines = _series(upstream / "patches" / "series") + [f"tranduil/{n}" for n in kept]
    if rev is not None:  # last, so it can't clash with anything else touching chrome/VERSION
        chromium = (upstream / "ungoogled-chromium" / "chromium_version.txt").read_text().strip()
        (ours_dir / "version.patch").write_text(version.version_patch(chromium, rev), newline="\n")
        lines.append("tranduil/version.patch")
    (out / "patches" / "series").write_text("".join(f"{ln}\n" for ln in lines))
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--work", type=Path, default=Path(r"E:\tw"))
    ap.add_argument("--drop", nargs="*", default=[])
    ap.add_argument("--rev", type=int, help="Tranduil revision on this Chromium version (1-99)")
    args = ap.parse_args()
    out = prepare(ROOT / "upstream" / "ucw", ROOT / "patches", args.work, args.drop, args.rev)
    print(f"work tree ready: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
