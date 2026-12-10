"""Tranduil's version numbers.

Chromium's installer only upgrades to a higher 4-part version, so a Tranduil-only fix on the same
Chromium needs a higher number too. The last part carries both: upstream PATCH * 100 + our
revision. 159.0.8154.58 with revision 1 is 159.0.8154.5801. Sites never see it: Chromium's
reduced user-agent sends only the major version.
"""
from __future__ import annotations

import difflib


def as_tuple(v: str) -> tuple[int, ...]:
    parts = v.split(".")
    if len(parts) != 4 or not all(p.isdigit() for p in parts):
        raise ValueError(f"{v!r} is not a 4-part version")
    return tuple(int(p) for p in parts)


def tranduil_version(upstream: str, rev: int) -> str:
    if not 1 <= rev <= 99:
        raise ValueError(f"revision {rev} must be 1 to 99")
    major, minor, build, patch = as_tuple(upstream)
    return f"{major}.{minor}.{build}.{patch * 100 + rev}"


def version_patch(upstream: str, rev: int) -> str:
    """A patch that sets chrome/VERSION's PATCH= line to Tranduil's number."""
    major, minor, build, patch = as_tuple(upstream)
    new_patch = tranduil_version(upstream, rev).rsplit(".", 1)[1]
    old = [f"MAJOR={major}\n", f"MINOR={minor}\n", f"BUILD={build}\n", f"PATCH={patch}\n"]
    new = old[:3] + [f"PATCH={new_patch}\n"]
    return "".join(difflib.unified_diff(old, new, "a/chrome/VERSION", "b/chrome/VERSION"))
