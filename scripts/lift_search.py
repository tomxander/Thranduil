"""Lifts the JavaScript and CSS that Search (github.com/driceroland/Search, MIT) embeds in Swift
string literals into plain files for Tranduil's built-in extension.

Each entry in LIFTS names a Swift file, a line range inside a multi-line string literal, and what
to put in place of each Swift interpolation. Lifting fails on an interpolation it wasn't told how
to fill, so a change in Search can't slip a Swift expression into the extension.

  python scripts/lift_search.py            writes every lifted file
  python scripts/lift_search.py --check    exits 1 if a committed file differs

The Search checkout is SEARCH_SRC (default E:\\tw\\search-src\\Search), at SEARCH_COMMIT.
"""
from __future__ import annotations

import argparse
import json
import os
import re
import sys
import textwrap
from dataclasses import dataclass, field
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SEARCH_SRC = Path(os.environ.get("SEARCH_SRC", r"E:\tw\search-src\Search"))
SEARCH_COMMIT = "258ef5b"
SOURCES = "Sources/Search"

_SIMPLE = {"\\": "\\", '"': '"', "'": "'", "n": "\n", "t": "\t", "r": "\r", "0": "\0"}


def fill(text: str, subs: dict[str, str]) -> str:
    """Applies Swift string escapes and fills each \\(…) interpolation from subs."""
    out = []
    i = 0
    while i < len(text):
        c = text[i]
        if c != "\\":
            out.append(c)
            i += 1
            continue
        nxt = text[i + 1] if i + 1 < len(text) else ""
        if nxt in _SIMPLE:
            out.append(_SIMPLE[nxt])
            i += 2
        elif nxt == "u" and text[i + 2:i + 3] == "{":
            end = text.index("}", i)
            out.append(chr(int(text[i + 3:end], 16)))
            i = end + 1
        elif nxt == "(":
            depth, j = 0, i + 1
            while j < len(text):
                if text[j] == "(":
                    depth += 1
                elif text[j] == ")":
                    depth -= 1
                    if depth == 0:
                        break
                j += 1
            key = text[i:j + 1]
            if key not in subs:
                raise ValueError(f"unfilled interpolation {key}")
            out.append(subs[key])
            i = j + 1
        elif nxt == "\n":  # a Swift line continuation
            i += 2
        else:
            raise ValueError(f"unknown Swift escape \\{nxt!r}")
    return "".join(out)


def unescape(text: str) -> str:
    return fill(text, {})


def lift_text(text: str, subs: dict[str, str]) -> str:
    return fill(textwrap.dedent(text), subs)


_TOKEN = re.compile(r'"(?:[^"\\\n]|\\.)*"|//[^\n]*|[A-Za-z_][A-Za-z_0-9]*')
_SWIFT_WORDS = {"static", "let", "var", "private", "joined", "sheet"}


def concat_strings(lines: list[str], names: dict[str, str]) -> str:
    """The value of Swift code that only joins string literals and named strings."""
    out = []
    for tok in _TOKEN.findall("".join(lines)):
        if tok.startswith("//"):
            continue
        if tok.startswith('"'):
            out.append(unescape(tok[1:-1]))
        elif tok in names:
            out.append(names[tok])
        elif tok not in _SWIFT_WORDS:
            raise ValueError(f"unknown name {tok}")
    return "".join(out)


def lift_lines(swift: Path, first: int, last: int, subs: dict[str, str]) -> str:
    """Lines first..last (1-based, inclusive) of swift, lifted."""
    lines = swift.read_text(encoding="utf-8").splitlines(True)
    return lift_text("".join(lines[first - 1:last]), subs)


@dataclass
class Lift:
    out: str                      # path under extension/
    swift: str                    # path under Sources/Search/
    first: int
    last: int
    subs: dict[str, str] = field(default_factory=dict)
    before: str = ""              # Tranduil's own lines, put before the lifted text
    after: str = ""               # and after it
    replace: list[tuple[str, str]] = field(default_factory=list)  # (old, new), each must be found
    skip: tuple[int, int] | None = None  # lines first..last (inclusive) to leave out of the range
    make: object = None           # (src) -> str, in place of lifting first..last as a string literal
    raw: bool = False             # a Swift raw string (#"""…"""#): no escapes, no interpolation


def part(swift: str, first: int, last: int):
    """A sub that is itself a lifted range, read when the lift is rendered."""
    return lambda src: lift_lines(src / SOURCES / swift, first, last, {})


YOUTUBE_HOSTS = ('["youtube.com","www.youtube.com","m.youtube.com","music.youtube.com",'
                 '"youtube-nocookie.com","www.youtube-nocookie.com"]')

LIFTS: list[Lift] = [
    # YouTube's ads: the page-world script that takes the ad schedule out of the player's data.
    Lift("shield/youtube-page.js", "YouTubeAds.swift", 143, 637, {
        r"\(hostList(hosts))": YOUTUBE_HOSTS,
        r"\(standInPattern)": r"/^https?:\/\/(?:googleads\.g\.doubleclick\.net\/pagead\/id|(?:[^\/]+\.)?"
                              r"youtube\.com(?:\/api\/stats\/ads|\/pagead\/|\/ptracking|\/api\/stats\/qoe\?.*adformat=))/",
        r"\(askLiteral)": "'oAEBogYBLg'",
    }),
    # An ad that plays all the same goes by muted (isolated world).
    Lift("shield/youtube-skipper.js", "YouTubeAds.swift", 645, 670, {
        r"\(hostList(hosts))": YOUTUBE_HOSTS,
    }),
    # Sites that refuse to show anything while an ad blocker is on: answer their checks in the page.
    Lift("shield/adwalls-youmath.js", "AdWalls.swift", 91, 158, {
        r"\(json(site.hosts))": '["youmath.it"]',
        r"\(json(site.answered))": '["https://htlb.casalemedia.com/openrtb/pbjs",'
                                   '"https://fastlane.rubiconproject.com/a/api/fastlane.json",'
                                   '"https://eus.rubiconproject.com/usync.html"]',
        r'\(site.google ? "true" : "false")': "true",
    }),
    Lift("shield/adwalls-chimica.js", "AdWalls.swift", 91, 158, {
        r"\(json(site.hosts))": '["chimica-online.it"]',
        r"\(json(site.answered))": "[]",
        r'\(site.google ? "true" : "false")': "true",
    }),
]

# Hide anything (Curtain.swift): the picker, with the sheet maker, the marks that tell a hidden
# thing from its neighbours, and the class-pattern helper it embeds. Search's WebKit message
# becomes an extension message.
VEIL_POST = "window.webkit.messageHandlers.officeVeil.postMessage("
LIFTS.append(Lift("hide/veiling.js", "Curtain.swift", 417, 886, {
    r"\(sheets)": part("Curtain.swift", 291, 307),
    r"\(marks)": part("Curtain.swift", 321, 394),
    r"\(pattern)": part("Curtain.swift", 403, 411),
}, replace=[(VEIL_POST, "window.__tranduilVeilPost(")], before="""\
// Tranduil: the picker's messages go to the extension's service worker.
window.__tranduilVeilPost = (message) => chrome.runtime.sendMessage({ type: "veil", message });
"""))



def _reader_sheet(src: Path) -> str:
    lines = (src / SOURCES / "Reader.swift").read_text(encoding="utf-8").splitlines(True)
    dark = concat_strings([lines[17].split("=", 1)[1], lines[18]], {})
    sheet = concat_strings(lines[20:81], {"dark": dark})
    return f"export const SHEET = {json.dumps(sheet)};\n"


# Reading mode (Reader.swift): Search's own article finder and the page it builds, as a function
# called with the stylesheet and the look; it answers "read" or "none".
LIFTS.append(Lift("reader/extract.js", "Reader.swift", 97, 455, skip=(124, 127), before="""\
window.__tranduilRead = function (sheet, readerLook) {
""", after="};\n"))
LIFTS.append(Lift("reader/sheet.js", "Reader.swift", 18, 81, make=_reader_sheet))



def _dusk_colours(src: Path) -> str:
    lines = (src / SOURCES / "DuskColours.swift").read_text(encoding="utf-8").splitlines(True)
    return textwrap.dedent("".join(lines[28:831]))


# Darken pages that stay light (Dusk.swift, DuskColours.swift): the page script, a function of
# Search's config object, with the colour engine put in its slot.
DUSK_POST = "webkit.messageHandlers.officeDusk.postMessage("
LIFTS.append(Lift("dusk/dusk.js", "Dusk.swift", 218, 734, raw=True,
                  subs={"/*COLOURS*/": _dusk_colours},
                  replace=[(DUSK_POST, "window.__tranduilDuskPost(")],
                  before="""\
// Tranduil: Dusk's messages go to the extension's service worker.
window.__tranduilDuskPost = (message) => chrome.runtime.sendMessage({ type: "dusk", message });
window.__tranduilDusk = """, after=";\n"))

# Capture (Snap.swift): the layer that asks for an area, an element or the whole page.
LIFTS.append(Lift("capture/overlay.js", "Snap.swift", 224, 497))

HEADER = """\
// Lifted from Search (github.com/driceroland/Search at {commit}), {swift} lines {first}-{last},
// by scripts/lift_search.py. Copyright (c) 2026 Office Commun, MIT License (see
// LICENSES/search.txt). Edit lift_search.py, not this file.
"""


def render(lift: Lift, src: Path = SEARCH_SRC) -> str:
    subs = {k: (v(src) if callable(v) else v) for k, v in lift.subs.items()}
    if lift.make:
        body = lift.make(src)
    elif lift.raw:
        lines = (src / SOURCES / lift.swift).read_text(encoding="utf-8").splitlines(True)
        body = textwrap.dedent("".join(lines[lift.first - 1:lift.last]))
        for key, value in subs.items():
            if key not in body:
                raise ValueError(f"{lift.out}: {key!r} not found")
            body = body.replace(key, value)
    elif lift.skip:
        swift = src / SOURCES / lift.swift
        lines = swift.read_text(encoding="utf-8").splitlines(True)
        kept = lines[lift.first - 1:lift.skip[0] - 1] + lines[lift.skip[1]:lift.last]
        body = lift_text("".join(kept), subs)
    else:
        body = lift_lines(src / SOURCES / lift.swift, lift.first, lift.last, subs)
    for old, new in lift.replace:
        if old not in body:
            raise ValueError(f"{lift.out}: {old!r} not found")
        body = body.replace(old, new)
    return (HEADER.format(commit=SEARCH_COMMIT, swift=lift.swift, first=lift.first, last=lift.last)
            + lift.before + body + lift.after)


def main(argv: list[str]) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true")
    args = ap.parse_args(argv)
    bad = 0
    for lift in LIFTS:
        text = render(lift)
        dest = ROOT / "extension" / lift.out
        if args.check:
            if not dest.exists() or dest.read_text(encoding="utf-8") != text:
                print(f"differs: extension/{lift.out}")
                bad += 1
        else:
            dest.parent.mkdir(parents=True, exist_ok=True)
            dest.write_text(text, encoding="utf-8", newline="\n")
            print(f"wrote extension/{lift.out}")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
