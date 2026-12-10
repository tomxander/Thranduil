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

ROOT = Path(__file__).resolve().parents[1]


def _series(path: Path) -> list[str]:
    if not path.exists():
        return []
    return [ln.strip() for ln in path.read_text().splitlines() if ln.strip() and not ln.startswith("#")]


def prepare(upstream: Path, ours: Path, work: Path, drop: list[str] | None = None) -> Path:
    drop = list(drop or [])
    our_series = _series(ours / "series")
    unknown = [d for d in drop if d not in our_series]
    if unknown:
        raise ValueError(f"can't drop {', '.join(unknown)}: not in {ours / 'series'}")
    kept = [p for p in our_series if p not in drop]
    for name in kept:
        if not (ours / "tranduil" / name).exists():
            raise FileNotFoundError(f"{name} is in the series but {ours / 'tranduil' / name} doesn't exist")

    out = work / "ucw"
    out.mkdir(parents=True, exist_ok=True)
    shutil.copytree(upstream, out, dirs_exist_ok=True,
                    ignore=lambda d, names: ["build"] if Path(d) == upstream else [])

    ours_dir = out / "patches" / "tranduil"
    if ours_dir.exists():
        shutil.rmtree(ours_dir)
    ours_dir.mkdir(parents=True)
    for name in kept:
        shutil.copy2(ours / "tranduil" / name, ours_dir / name)

    lines = _series(upstream / "patches" / "series") + [f"tranduil/{n}" for n in kept]
    (out / "patches" / "series").write_text("".join(f"{ln}\n" for ln in lines))
    return out


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--work", type=Path, default=Path(r"E:\tw"))
    ap.add_argument("--drop", nargs="*", default=[])
    args = ap.parse_args()
    out = prepare(ROOT / "upstream" / "ucw", ROOT / "patches", args.work, args.drop)
    print(f"work tree ready: {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
