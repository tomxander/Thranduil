"""Clones ungoogled-chromium-windows at the pinned tag and checks the commit.

Stands in for a git submodule, which can't link this SHA-256 repo to upstream's SHA-1 one.
Run: python scripts/fetch_upstream.py   (reads upstream/ucw.pin, clones to upstream/ucw)
"""
from __future__ import annotations

import shutil
import stat
import subprocess
import sys
from dataclasses import dataclass
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class PinMismatch(RuntimeError):
    pass


@dataclass(frozen=True)
class Pin:
    url: str
    tag: str
    commit: str


def read_pin(path: Path) -> Pin:
    values = {}
    for line in path.read_text().splitlines():
        line = line.strip()
        if line and not line.startswith("#"):
            key, _, value = line.partition("=")
            values[key.strip()] = value.strip()
    for key in ("url", "tag", "commit"):
        if not values.get(key):
            raise ValueError(f"{path} is missing '{key}='")
    return Pin(values["url"], values["tag"], values["commit"])


def _git(cwd: Path | None, *args: str) -> str:
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


def _head(dest: Path) -> str | None:
    if not (dest / ".git").exists():
        return None
    try:
        return _git(dest, "rev-parse", "HEAD")
    except subprocess.CalledProcessError:
        return None


def _rmtree(path: Path) -> None:
    def unlock(func, p, _exc):  # git marks pack files read-only on Windows
        Path(p).chmod(stat.S_IWRITE)
        func(p)
    shutil.rmtree(path, onexc=unlock)


def fetch(pin: Pin, dest: Path) -> None:
    head = _head(dest)
    if head is not None and head.startswith(pin.commit):
        return
    if dest.exists():
        _rmtree(dest)
    _git(None, "clone", "--quiet", "--depth", "1", "--branch", pin.tag,
         "--recurse-submodules", "--shallow-submodules", pin.url, str(dest))
    head = _head(dest) or ""
    if not head.startswith(pin.commit):
        _rmtree(dest)
        raise PinMismatch(f"tag {pin.tag} is at {head}, but the pin says {pin.commit}")


def main() -> int:
    pin = read_pin(ROOT / "upstream" / "ucw.pin")
    fetch(pin, ROOT / "upstream" / "ucw")
    print(f"upstream/ucw at {pin.tag} ({pin.commit})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
