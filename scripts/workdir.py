"""Where Tranduil's build lives on this machine, so the scripts work on any Windows PC.

    TRANDUIL_WORK   the work folder: Zen's checkout, toolchains, caches, builds (default E:\\tw)
    TRANDUIL_KEYS   the private signing keys, never in git (default ~\\.tranduil-keys)

Set them once (setx TRANDUIL_WORK D:\\tw) on a PC whose big drive isn't E:. See docs/other-machines.md.
"""
from __future__ import annotations

import os
from pathlib import Path

WORK = Path(os.environ.get("TRANDUIL_WORK", r"E:\tw"))
KEYS = Path(os.environ.get("TRANDUIL_KEYS", str(Path.home() / ".tranduil-keys")))
ZEN = WORK / "zen"
OBJ = ZEN / "engine" / "obj-x86_64-pc-windows-msvc"
BIN = OBJ / "dist" / "bin"
DRIVE = WORK.drive.rstrip(":").upper() or "E"  # the drive every toolchain, cache and temp folder sits on
