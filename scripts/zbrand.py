"""Renames a Zen checkout to Tranduil: names, ids, the brand, and Tom's logo as the icon.

- surfer.json: name, vendor, app id and binary name, plus a `tranduil` brand.
- configs/common/mozconfig: app base name, distribution id and source repo, each by a
  single-match edit that fails loudly if Zen moves the line.
- configs/branding/tranduil: made from Zen's release brand with every image replaced by Tom's
  mark (branding/tranduil-logo.svg) on a white tile, so no Zen logo ships under our name.

Then select the brand with `surfer set brand tranduil` before `surfer import`.
Run: python scripts/zbrand.py   (applies to E:\\tw\\zen)
"""
from __future__ import annotations

import io
import json
import re
import shutil
import sys
from pathlib import Path

import workdir

import math

from PIL import Image, ImageChops, ImageDraw

from zedits import FieldNotFound

ZEN = workdir.ZEN
NAME = "Tranduil"
DISPLAY_VERSION = "1.26b-t1"  # Zen's version, then our own build number
REPO = "tomxander/Thranduil"
# Updates come from Tom's own site (Task 7). Until then nothing may ask Zen's update server;
# .invalid never resolves (RFC 2606).
UPDATE_HOST = "updates.tranduil.invalid"
ROOT = Path(__file__).resolve().parents[1]
LOGO_SVG = ROOT / "branding" / "tranduil-logo.svg"  # Tom's mark, 15 Dec 2026: the source of truth
TILE = (255, 255, 255, 255)  # the mark is black, so icons put it on a white tile

# Each edit must find Zen 1.26b's value, or ours when applied again; anything else fails loudly.
MOZCONFIG_EDITS = (
    ("app-basename", r"(?m)^ac_add_options --with-app-basename=(Zen|Tranduil)$",
     f"ac_add_options --with-app-basename={NAME}"),
    ("MOZ_APP_BASENAME", r"(?m)^export MOZ_APP_BASENAME=(Zen|Tranduil)$", f"export MOZ_APP_BASENAME={NAME}"),
    ("distribution-id", r"(?m)^ac_add_options --with-distribution-id=app\.(zen-browser|tranduil)$",
     "ac_add_options --with-distribution-id=app.tranduil"),
    ("MOZ_SOURCE_REPO", r"(?m)^export MOZ_SOURCE_REPO=https://github\.com/(zen-browser/desktop|tomxander/Thranduil)$",
     f"export MOZ_SOURCE_REPO=https://github.com/{REPO}"),
)


def _replace_once(text: str, pattern: str, repl: str, field: str) -> str:
    new, n = re.subn(pattern, lambda _m: repl, text, count=1)
    if n != 1 or len(re.findall(pattern, text)) != 1:
        raise FieldNotFound(f"{field} not found once in Zen's mozconfig: Zen may have moved it")
    return new


def _surfer_json(zen: Path, version: str = DISPLAY_VERSION) -> None:
    path = zen / "surfer.json"
    cfg = json.loads(path.read_text(encoding="utf-8"))
    cfg.update(name=NAME, vendor=NAME, appId="tranduil", binaryName="tranduil", updateHostname=UPDATE_HOST)
    cfg["brands"]["tranduil"] = {
        "backgroundColor": "#1C1C1C",
        "brandShorterName": NAME,
        "brandShortName": NAME,
        "brandFullName": NAME,
        "release": {"displayVersion": version, "github": {"repo": REPO}},
    }
    path.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8", newline="\n")


def _mozconfig(zen: Path) -> None:
    path = zen / "configs" / "common" / "mozconfig"
    text = path.read_text(encoding="utf-8")
    for field, pattern, repl in MOZCONFIG_EDITS:
        text = _replace_once(text, pattern, repl, field)
    path.write_text(text, encoding="utf-8", newline="\n")


# Zen's configure patch defaults the vendor and profile folder to "Zen Team" / "zen", which would
# put Tranduil's profiles in %APPDATA%\zen beside a real Zen install's; configure only takes these
# from code ("implied"), not from a mozconfig, so the patch itself is edited.
CONFIGURE_EDITS = (
    ("MOZ_APP_VENDOR default", '+    default="Zen Team",\n', f'+    default="{NAME}",\n'),
    ("MOZ_APP_PROFILE default", '+    default="zen",\n', f'+    default="{NAME}",\n'),
    ("user appdir", '+        return "zen"\n', '+        return "tranduil"\n'),
)


def _update_host(zen: Path) -> None:
    """Zen bakes its own update server into application.ini (src/build/moz-build.patch)."""
    path = zen / "src" / "build" / "moz-build.patch"
    raw = path.read_bytes().decode("utf-8")
    crlf = "\r\n" in raw
    text = raw.replace("\r\n", "\n")
    old = 'appini_defines["MOZ_APPUPDATE_HOST"] = "updates.zen-browser.app"'
    new = f'appini_defines["MOZ_APPUPDATE_HOST"] = "{UPDATE_HOST}"'
    if old in text:
        if text.count(old) != 1:
            raise FieldNotFound("Zen's update host not found once in src/build/moz-build.patch")
        text = text.replace(old, new)
    elif new not in text:
        raise FieldNotFound("Zen's update host not found in src/build/moz-build.patch")
    path.write_bytes((text.replace("\n", "\r\n") if crlf else text).encode("utf-8"))


def _vendor(zen: Path) -> None:
    """Firefox's browser/moz.configure implies vendor "Mozilla" over Zen's default (the vendor names
    the app's registry keys and shows in its metadata). A Firefox file, edited in the source tree."""
    path = zen / "engine" / "browser" / "moz.configure"
    if not path.exists():
        return  # no source tree yet: fetch and import first
    text = path.read_text(encoding="utf-8")
    old, new = 'imply_option("MOZ_APP_VENDOR", "Mozilla")', f'imply_option("MOZ_APP_VENDOR", "{NAME}")'
    if old in text:
        if text.count(old) != 1:
            raise FieldNotFound("MOZ_APP_VENDOR not found once in browser/moz.configure")
        path.write_text(text.replace(old, new), encoding="utf-8", newline="\n")
    elif new not in text:
        raise FieldNotFound("MOZ_APP_VENDOR not found in browser/moz.configure: Firefox may have moved it")


def _configure_patch(zen: Path) -> None:
    path = zen / "src" / "toolkit" / "moz-configure.patch"
    raw = path.read_bytes().decode("utf-8")
    crlf = "\r\n" in raw
    text = raw.replace("\r\n", "\n")
    for field, old, new in CONFIGURE_EDITS:
        if old not in text and new in text:
            continue  # applied already
        if text.count(old) != 1:
            raise FieldNotFound(f"{field} not found once in Zen's toolkit/moz-configure.patch")
        text = text.replace(old, new)
    path.write_bytes((text.replace("\n", "\r\n") if crlf else text).encode("utf-8"))


# Tom's mark, in the SVG's own 1024-unit coordinates (branding/tranduil-logo.svg): a circular rim
# and two congruent ellipses at +45 and -45 degrees, 52-unit bands, woven over and under at the
# four crossings by cutting one band with the other's 72-unit band inside an 88-unit circle.
RIM_R = 330
ELLIPSE = (330, 137)
BAND, CUT, CLEAR_R = 52, 72, 88
CROSS = 178.9397295152421  # the crossings lie on the axes at this distance from the middle
CENTRE = 512


def _stroke_ellipse(k: float, rx: float, ry: float, degrees: float, width: float, S: int) -> Image.Image:
    """An SVG-style stroke: the ellipse offset outward by width/2, minus the one offset inward.
    Valid while width/2 is under the tightest curve radius, ry*ry/rx = 56.9 units here."""
    th = math.radians(degrees)

    def offset(d: float):
        pts = []
        for i in range(2880):
            t = 2 * math.pi * i / 2880
            x, y = rx * math.cos(t), ry * math.sin(t)
            nx, ny = ry * math.cos(t), rx * math.sin(t)  # outward normal
            ln = math.hypot(nx, ny)
            x, y = x + d * nx / ln, y + d * ny / ln
            pts.append(((CENTRE + x * math.cos(th) - y * math.sin(th)) * k,
                        (CENTRE + x * math.sin(th) + y * math.cos(th)) * k))
        return pts

    img = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(img)
    d.polygon(offset(width / 2), fill=255)
    d.polygon(offset(-width / 2), fill=0)
    return img


def _discs(k: float, centres, r: float, S: int) -> Image.Image:
    img = Image.new("L", (S, S), 0)
    d = ImageDraw.Draw(img)
    for cx, cy in centres:
        d.ellipse(((cx - r) * k, (cy - r) * k, (cx + r) * k, (cy + r) * k), fill=255)
    return img


def render_mark(size: int, parts: str = "all", colour=(0, 0, 0)) -> Image.Image:
    """Tom's mark at size x size, transparent background. parts: all, rim, a or b."""
    S = size * 4  # draw large, then shrink, for smooth edges
    k = S / 1024
    e, w = (CENTRE + CROSS, CENTRE), (CENTRE - CROSS, CENTRE)
    n, south = (CENTRE, CENTRE - CROSS), (CENTRE, CENTRE + CROSS)
    # a is cut where b passes over it (east and west); b is cut where a passes over (north, south).
    a = ImageChops.subtract(_stroke_ellipse(k, *ELLIPSE, 45, BAND, S),
                            ImageChops.multiply(_stroke_ellipse(k, *ELLIPSE, -45, CUT, S), _discs(k, (e, w), CLEAR_R, S)))
    b = ImageChops.subtract(_stroke_ellipse(k, *ELLIPSE, -45, BAND, S),
                            ImageChops.multiply(_stroke_ellipse(k, *ELLIPSE, 45, CUT, S), _discs(k, (n, south), CLEAR_R, S)))
    rim = Image.new("L", (S, S), 0)
    ImageDraw.Draw(rim).ellipse(((CENTRE - RIM_R - BAND / 2) * k, (CENTRE - RIM_R - BAND / 2) * k,
                                 (CENTRE + RIM_R + BAND / 2) * k, (CENTRE + RIM_R + BAND / 2) * k),
                                outline=255, width=round(BAND * k))
    layers = {"a": [a], "b": [b], "rim": [rim], "all": [rim, a, b]}[parts]
    alpha = layers[0]
    for layer in layers[1:]:
        alpha = ImageChops.lighter(alpha, layer)
    out = Image.new("RGBA", (S, S), colour + (0,))
    out.putalpha(alpha)
    return out.resize((size, size), Image.LANCZOS)


def app_icon(size: int) -> Image.Image:
    """The mark in black on a white tile with rounded corners."""
    S = size * 4
    tile = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ImageDraw.Draw(tile).rounded_rectangle((0, 0, S - 1, S - 1), radius=int(S * 0.22), fill=TILE)
    tile = tile.resize((size, size), Image.LANCZOS)
    tile.alpha_composite(render_mark(size))
    return tile


def _size_of(path: Path) -> tuple[int, int]:
    try:
        with Image.open(path) as im:
            return im.size
    except Exception:
        digits = re.findall(r"(\d+)", path.stem)
        n = int(digits[-1]) if digits else 256
        n = n if 8 <= n <= 1024 else 256
        return n, n


def _image_bytes(path: Path, kind: str) -> bytes | None:
    w, h = _size_of(path)
    buf = io.BytesIO()
    if kind == ".ico":
        app_icon(256).save(buf, format="ICO", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (256, 256)])
    elif kind == ".icns":
        app_icon(1024).save(buf, format="ICNS")
    else:
        side = min(w, h)
        canvas = Image.new("RGBA", (w, h), TILE if kind == ".bmp" else (0, 0, 0, 0))
        canvas.alpha_composite(app_icon(side), ((w - side) // 2, (h - side) // 2))
        if kind == ".bmp":
            canvas.convert("RGB").save(buf, format="BMP")
        else:
            canvas.save(buf, format="PNG")
    return buf.getvalue()


def _svg(path: Path) -> str:
    if "wordmark" in path.name:
        return ('<svg xmlns="http://www.w3.org/2000/svg" width="172" height="42" viewBox="0 0 172 42">'
                '<text x="0" y="32" font-family="Segoe UI, sans-serif" font-size="32" font-weight="600" '
                'fill="context-fill">Tranduil</text></svg>\n')
    # Tom's own SVG, on the white tile the icons use.
    svg = LOGO_SVG.read_text(encoding="utf-8")
    anchor = '<g fill="none" stroke="#000" stroke-width="52">'
    if svg.count(anchor) != 1:
        raise FieldNotFound("branding/tranduil-logo.svg changed: update zbrand's SVG tile")
    return svg.replace(anchor, '<rect width="1024" height="1024" rx="225" fill="#fff"/>' + anchor)


def _branding(zen: Path) -> None:
    src = zen / "configs" / "branding" / "release"
    dest = zen / "configs" / "branding" / "tranduil"
    for f in sorted(src.rglob("*")):
        if not f.is_file():
            continue
        out = dest / f.relative_to(src)
        out.parent.mkdir(parents=True, exist_ok=True)
        kind = f.suffix.lower()
        if kind in (".png", ".ico", ".bmp", ".icns"):
            out.write_bytes(_image_bytes(f, kind))
        elif kind == ".svg":
            out.write_text(_svg(f), encoding="utf-8", newline="\n")
        else:
            raise FieldNotFound(f"{f.name}: no Tranduil stand-in for a {kind or 'plain'} file in Zen's brand")


REPO_URL = f"https://github.com/{REPO}"
RELEASES = f"{REPO_URL}/releases"
# The branding surfer writes at every import, with Zen's addresses. Firefox loads these prefs after
# the app's own, so they win over zapply's: the network audit saw a fresh start open Zen's welcome
# and privacy pages. The installer's links (Add or remove programs) point at Zen too.
BRANDING_PREFS = {
    "startup.homepage_override_url": "",
    "startup.homepage_welcome_url": "",
    "startup.homepage_welcome_url.additional": "",
    "app.update.url.manual": RELEASES,
    "app.update.url.details": RELEASES,
    "app.releaseNotesURL": RELEASES,
    "app.releaseNotesURL.aboutDialog": RELEASES,
    "app.releaseNotesURL.prompt": RELEASES,
}
BRANDING_NSI = {
    "URLInfoAbout": REPO_URL,
    "URLUpdateInfo": RELEASES,
    "HelpLink": f"{REPO_URL}/issues",
    "URLManualDownload": RELEASES,
}


def after_import(zen: Path = ZEN) -> None:
    """Puts Tranduil's addresses in the branding surfer has just generated. Run after every import."""
    if (zen / "engine" / "toolkit").exists():
        import zapply  # its edits to Firefox's own files, which the import has just written fresh
        zapply.apply_engine_edits(zen)
    brand = zen / "engine" / "browser" / "branding" / "tranduil"
    prefs = brand / "pref" / "firefox-branding.js"
    text = prefs.read_text(encoding="utf-8")
    for name, value in BRANDING_PREFS.items():
        text = _replace_once(text, r'(?m)^pref\("' + re.escape(name) + r'", ".*"\);$',
                             f'pref("{name}", "{value}");', f"{name} in firefox-branding.js")
    prefs.write_text(text, encoding="utf-8", newline="\n")
    nsi = brand / "branding.nsi"
    text = nsi.read_text(encoding="utf-8")
    for name, value in BRANDING_NSI.items():
        text = _replace_once(text, r'(?m)^!define ' + re.escape(name) + r'(\s+)".*"$',
                             f'!define {name} "{value}"', f"{name} in branding.nsi")
    nsi.write_text(text, encoding="utf-8", newline="\n")
    # Surfer's brand.ftl predates Firefox 162's -brand-shortcut-name (the Start menu's name for
    # the app); without it Windows got a "{-brand-shortcut-name} Private Browsing" shortcut.
    ftl = brand / "locales" / "en-US" / "brand.ftl"
    if ftl.exists():
        text = ftl.read_text(encoding="utf-8")
        if not re.search(r"(?m)^-brand-shortcut-name = ", text):
            line = re.search(r"(?m)^-brand-short-name = .*\n", text)
            if not line:
                raise FieldNotFound("-brand-short-name not found in brand.ftl")
            text = text[:line.end()] + f"-brand-shortcut-name = {NAME}\n" + text[line.end():]
            ftl.write_text(text, encoding="utf-8", newline="\n")


def apply(zen: Path = ZEN, version: str = DISPLAY_VERSION) -> None:
    _surfer_json(zen, version)
    _mozconfig(zen)
    _configure_patch(zen)
    _update_host(zen)
    _vendor(zen)
    _branding(zen)


def main() -> int:
    if "--after-import" in sys.argv:
        after_import()
        print("Tranduil's addresses put in the generated branding")
        return 0
    version = sys.argv[sys.argv.index("--version") + 1] if "--version" in sys.argv else DISPLAY_VERSION
    apply(version=version)
    print(f"{ZEN} renamed to {NAME}; now run: surfer set brand tranduil")
    return 0


if __name__ == "__main__":
    sys.exit(main())
