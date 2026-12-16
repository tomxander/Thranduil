"""Checks out Zen Browser at the pinned release, for Tranduil to build on.

Run: python scripts/fetch_zen.py   (reads upstream/zen.pin, checks out to E:\\tw\\zen)
"""
from __future__ import annotations

import sys
from pathlib import Path

import workdir

import fetch_upstream

ROOT = Path(__file__).resolve().parents[1]
DEST = workdir.ZEN


def main() -> int:
    pin = fetch_upstream.read_pin(ROOT / "upstream" / "zen.pin")
    fetch_upstream.fetch(pin, DEST)
    print(f"{DEST} at Zen {pin.tag} ({pin.commit})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
