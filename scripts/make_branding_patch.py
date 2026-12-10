"""Writes patches/tranduil/branding.patch from a Chromium source tree.

Run against the tree as upstream's build.py leaves it after its own patches (build\\src), so the
diff applies at the end of the series. On a Chromium update, run it again instead of rebasing
the old patch by hand: python scripts/make_branding_patch.py E:\\tw\\ucw\\build\\src
"""
from __future__ import annotations

import difflib
import json
import sys
from pathlib import Path

import rebrand

ROOT = Path(__file__).resolve().parents[1]

FILES = {
    "chrome/app/chromium_strings.grd": lambda t, ids: rebrand.rebrand_strings(t),
    "chrome/app/settings_chromium_strings.grdp": lambda t, ids: rebrand.rebrand_strings(t),
    "chrome/app/theme/chromium/BRANDING": lambda t, ids: rebrand.rebrand_branding(t),
    "chrome/install_static/chromium_install_modes.h": lambda t, ids: rebrand.rebrand_install_modes(t, ids),
}


def make_patch(src: Path, ids: dict) -> str:
    out = []
    for rel, fn in FILES.items():
        path = src / rel
        if not path.exists():
            raise FileNotFoundError(f"{rel} not found in {src}")
        old = path.read_text(encoding="utf-8")
        new = fn(old, ids)
        out.extend(difflib.unified_diff(
            old.splitlines(keepends=True), new.splitlines(keepends=True),
            fromfile=f"a/{rel}", tofile=f"b/{rel}"))
    return "".join(out)


def main() -> int:
    src = Path(sys.argv[1])
    ids = json.loads((ROOT / "branding" / "install_modes.json").read_text())
    patch = make_patch(src, ids)
    dest = ROOT / "patches" / "tranduil" / "branding.patch"
    dest.write_text(patch, encoding="utf-8", newline="\n")
    print(f"wrote {dest} ({patch.count(chr(10))} lines)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
