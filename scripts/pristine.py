"""Chromium source files as upstream's patches leave them, before Tranduil's patches and before
domain substitution: the text Tranduil's patches must apply to.

The original files come from chromium.googlesource.com at the Chromium version's tag (cached under
E:\\tw\\pristine). Then every upstream patch section touching them is applied, in upstream's series
order (ungoogled-chromium's series, then ungoogled-chromium-windows'), with GNU patch as upstream
does.
"""
from __future__ import annotations

import base64
import re
import subprocess
import tempfile
import time
import urllib.error
import urllib.request
from pathlib import Path

CACHE = Path(r"E:\tw\pristine")
ATTEMPTS = 6
RETRY = {429, 500, 502, 503, 504}  # googlesource answers bursts with 429/503
_sleep = time.sleep


def _get(url: str) -> bytes:
    for attempt in range(ATTEMPTS):
        try:
            with urllib.request.urlopen(url, timeout=60) as resp:
                return resp.read()
        except urllib.error.HTTPError as e:
            if e.code not in RETRY or attempt == ATTEMPTS - 1:
                raise
        _sleep(5 * 2 ** attempt)
    raise AssertionError("unreachable")


def fetch_googlesource(version: str, rel: str) -> str:
    cached = CACHE / version / rel
    if cached.exists():
        return cached.read_text(encoding="utf-8")
    url = f"https://chromium.googlesource.com/chromium/src/+/refs/tags/{version}/{rel}?format=TEXT"
    text = base64.b64decode(_get(url)).decode("utf-8")
    cached.parent.mkdir(parents=True, exist_ok=True)
    cached.write_text(text, encoding="utf-8", newline="\n")
    return text


def _series(base: Path) -> list[Path]:
    lines = (base / "series").read_text().splitlines()
    return [base / ln.strip() for ln in lines if ln.strip() and not ln.strip().startswith("#")]


def upstream_patches(ucw: Path) -> list[Path]:
    ours = [p for p in _series(ucw / "patches") if not p.relative_to(ucw / "patches").as_posix().startswith("tranduil/")]
    return _series(ucw / "ungoogled-chromium" / "patches") + ours


def _sections(patch: Path, rels: set[str]) -> str:
    text = patch.read_text(encoding="utf-8")
    keep = []
    for block in re.split(r"(?m)^(?=--- a/)", text):
        m = re.match(r"--- a/(\S+)", block)
        if m and m.group(1) in rels:
            keep.append(block)
    return "".join(keep)


def post_upstream(version: str, rels: list[str], ucw: Path, fetch=fetch_googlesource) -> dict[str, str]:
    with tempfile.TemporaryDirectory() as tmp:
        tree = Path(tmp)
        for rel in rels:
            (tree / rel).parent.mkdir(parents=True, exist_ok=True)
            (tree / rel).write_text(fetch(version, rel), encoding="utf-8", newline="\n")
        for patch in upstream_patches(ucw):
            sections = _sections(patch, set(rels))
            if not sections:
                continue
            subprocess.run(["patch", "-p1", "--no-backup-if-mismatch", "--forward"], input=sections.encode("utf-8"),
                           cwd=tree, check=True, capture_output=True)
        return {rel: (tree / rel).read_text(encoding="utf-8") for rel in rels}
