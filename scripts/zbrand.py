"""Renames a Zen checkout to Tranduil: names, ids, the brand, and a placeholder "T" icon.

- surfer.json: name, vendor, app id and binary name, plus a `tranduil` brand.
- configs/common/mozconfig: app base name, distribution id and source repo, each by a
  single-match edit that fails loudly if Zen moves the line.
- configs/branding/tranduil: made from Zen's release brand with every image replaced, so no Zen
  logo ships under our name. Tom's real icon comes later (decision of 11 Dec 2026).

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

from PIL import Image, ImageDraw, ImageFont

from rebrand import FieldNotFound

ZEN = Path(r"E:\tw\zen")
NAME = "Tranduil"
DISPLAY_VERSION = "1.26b-t1"  # Zen's version, then our own build number
REPO = "tomxander/Thranduil"
# Updates come from Tom's own site (Task 7). Until then nothing may ask Zen's update server;
# .invalid never resolves (RFC 2606).
UPDATE_HOST = "updates.tranduil.invalid"
GROUND = (28, 28, 28, 255)   # Search's dark ground, 0.11 (Design.swift:33)
INK = (237, 237, 237, 255)   # Search's dark ink, 0.93
FONT = Path(r"C:\Windows\Fonts\seguisb.ttf")  # Segoe UI Semibold, Windows' own font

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


def _surfer_json(zen: Path) -> None:
    path = zen / "surfer.json"
    cfg = json.loads(path.read_text(encoding="utf-8"))
    cfg.update(name=NAME, vendor=NAME, appId="tranduil", binaryName="tranduil", updateHostname=UPDATE_HOST)
    cfg["brands"]["tranduil"] = {
        "backgroundColor": "#1C1C1C",
        "brandShorterName": NAME,
        "brandShortName": NAME,
        "brandFullName": NAME,
        "release": {"displayVersion": DISPLAY_VERSION, "github": {"repo": REPO}},
    }
    path.write_text(json.dumps(cfg, indent=2) + "\n", encoding="utf-8", newline="\n")


def _mozconfig(zen: Path) -> None:
    path = zen / "configs" / "common" / "mozconfig"
    text = path.read_text(encoding="utf-8")
    for field, pattern, repl in MOZCONFIG_EDITS:
        text = _replace_once(text, pattern, repl, field)
    path.write_text(text, encoding="utf-8", newline="\n")


def _t_icon(size: int) -> Image.Image:
    """A white T on Search's dark ground, in a square with rounded corners."""
    scale = 4  # draw large, then shrink, for smooth edges
    s = size * scale
    img = Image.new("RGBA", (s, s), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle((0, 0, s - 1, s - 1), radius=int(s * 0.22), fill=GROUND)
    font = ImageFont.truetype(str(FONT), int(s * 0.62)) if FONT.exists() else ImageFont.load_default()
    box = d.textbbox((0, 0), "T", font=font)
    w, h = box[2] - box[0], box[3] - box[1]
    d.text(((s - w) / 2 - box[0], (s - h) / 2 - box[1]), "T", font=font, fill=INK)
    return img.resize((size, size), Image.LANCZOS)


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
        _t_icon(256).save(buf, format="ICO", sizes=[(16, 16), (24, 24), (32, 32), (48, 48), (64, 64), (256, 256)])
    elif kind == ".icns":
        _t_icon(1024).save(buf, format="ICNS")
    else:
        side = min(w, h)
        canvas = Image.new("RGBA", (w, h), GROUND if kind == ".bmp" else (0, 0, 0, 0))
        canvas.alpha_composite(_t_icon(side), ((w - side) // 2, (h - side) // 2))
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
    return ('<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">'
            '<rect width="64" height="64" rx="14" fill="#1C1C1C"/>'
            '<text x="32" y="45" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="40" '
            'font-weight="600" fill="#EDEDED">T</text></svg>\n')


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


def apply(zen: Path = ZEN) -> None:
    _surfer_json(zen)
    _mozconfig(zen)
    _branding(zen)


def main() -> int:
    apply()
    print(f"{ZEN} renamed to {NAME}; now run: surfer set brand tranduil")
    return 0


if __name__ == "__main__":
    sys.exit(main())
