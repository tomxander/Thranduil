"""Measures how far each icon, glyph and label in Tranduil's column sits from the centre of the
box it belongs in. Headless, so nothing opens on the screen.

It takes a picture of the frame at 3x as drawn, then one per kind of mark with that mark hidden.
Where they differ is the mark's ink. The centre of the ink's outline is compared with its box's
centre, in CSS px.

    python scripts/zalign.py [light|dark] [--fold] [--state column|field|find] [--limit 0.5]

Exits 1 when any mark is off by more than the limit (default 0.5 px).
"""
from __future__ import annotations

import argparse
import base64
import io
import json
import os
import shutil
import subprocess
import sys
import time

from PIL import Image, ImageChops

import zshot

SCALE = 2

# Each entry: a name, the selector of the boxes, the selector (inside each box, or the box
# itself with "&") of the mark, and which axes to judge ("xy", "y" for rows whose mark sits at a
# set inset from the left, "" to report only: a label's ink runs from its capitals to its
# descenders, so its centre is not where the eye puts the line).
COLUMN = [
    ("light", "#zen-sidebar-top-buttons .titlebar-button", "&::before", "xy"),
    ("top door", "#zen-sidebar-top-buttons .toolbarbutton-1:not(.titlebar-button)", ".toolbarbutton-icon", "xy"),
    ("foot door", "#zen-sidebar-foot-buttons .toolbarbutton-1", ".toolbarbutton-icon, &::after", "xy"),
    ("tab icon", ".tabbrowser-tab:not([hidden]) .tab-content", ".tab-icon-image, .tab-icon-stack::after", "y"),
    ("tab label", ".tabbrowser-tab:not([hidden]) .tab-content", ".tab-label", ""),
    ("tab close", ".tabbrowser-tab[selected] .tab-close-button", "&::before, &::after", "xy"),
    ("new tab icon", "#tabs-newtab-button", ".toolbarbutton-icon", "y"),
    ("new tab label", "#tabs-newtab-button", ".toolbarbutton-text", ""),
]

# The address field open over a typed search, with its suggestions.
FIELD = [
    ("light", "#zen-sidebar-top-buttons .titlebar-button", "&::before", "xy"),
    ("field text", "#urlbar .urlbar-input-container", "#urlbar-input", ""),
    ("row icon", ".urlbarView-row:not([hidden]) .urlbarView-row-inner", ".urlbarView-favicon", "y"),
    ("row title", ".urlbarView-row:not([hidden]) .urlbarView-row-inner", ".urlbarView-title", ""),
]

# The find bar open over a page, with a match.
FIND = [
    ("light", "#zen-sidebar-top-buttons .titlebar-button", "&::before", "xy"),
    ("find button", "findbar .findbar-find-previous, findbar .findbar-find-next, findbar .findbar-closebutton",
     "&", "xy"),
    ("find text", "findbar .findbar-textbox", "&", ""),
    ("find count", "findbar .found-matches", "&", ""),
]

STATES = {
    "column": (COLUMN, ""),
    "field": (FIELD, "gURLBar.focus(); gURLBar.search('wiki');"),
    "find": (FIND, "gBrowser.getFindBar().then(f => { f.open(); f._findField.value = 'domain'; f.onFindAgainCommand(false); });"),
}
TARGETS = COLUMN

SETUP = r"""
const [targets, hide] = arguments;
let sheet = document.getElementById('tr-align');
if (!sheet) {
  sheet = document.createElementNS('http://www.w3.org/1999/xhtml', 'style');
  sheet.id = 'tr-align';
  document.documentElement.appendChild(sheet);
  // Show what only shows on hover: the lights' glyphs and the live tab's close button.
  const IU = InspectorUtils;
  for (const el of document.querySelectorAll('#zen-sidebar-top-buttons .titlebar-buttonbox, .tabbrowser-tab[selected]'))
    IU.addPseudoClassLock(el, ':hover');
}
const still = '*, *::before, *::after { transition: none !important; animation: none !important; }\n' +
  '#remote-control-box { display: none !important; }\n';  // shown only while a test drives the browser
let css = still;
if (hide >= 0) {
  for (const [, box, mark] of [targets[hide]]) {
    const parts = mark.split(',').map(m => m.trim()).map(m =>
      m.startsWith('&') ? box + m.slice(1) : box + ' ' + m);
    css += parts.join(', ') + ' { opacity: 0 !important; }\n';
  }
}
sheet.textContent = css;
const out = [];
for (const [name, box] of targets) {
  for (const el of document.querySelectorAll(box)) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const label = el.closest('.tabbrowser-tab')?.label || el.id || el.className;
    out.push([name, String(label).slice(0, 24), r.left, r.top, r.width, r.height]);
  }
}
out.push(['__win', '', window.innerWidth, window.innerHeight, window.devicePixelRatio, 0]);
return out;
"""


def _shot(m) -> Image.Image:
    png = m.call("WebDriver:TakeScreenshot", {"full": False})["value"]
    return Image.open(io.BytesIO(base64.b64decode(png))).convert("RGB")


def _red_centre(img: Image.Image) -> tuple[float, float]:
    """Centre of the close light's red (#ff5f57) in the top-left of the picture."""
    region = img.crop((0, 0, 300, 200)).load()
    n = sx = sy = 0
    for j in range(200):
        for i in range(300):
            r, g, b = region[i, j]
            if r > 230 and 70 < g < 120 and 60 < b < 110:
                n += 1
                sx += i + 0.5
                sy += j + 0.5
    return sx / n, sy / n


def ink_offset(drawn: Image.Image, bare: Image.Image, box) -> tuple[float, float] | None:
    """The centre of the ink's outline minus the box's centre, in CSS px, or None when no ink differs."""
    x, y, w, h = (v * SCALE for v in box)
    crop = (round(x), round(y), round(x + w), round(y + h))
    diff = ImageChops.difference(drawn.crop(crop), bare.crop(crop)).convert("L")
    mask = diff.point(lambda v: 255 if v > 24 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return None
    # The ink's outline, not its weight: an arrow's head would pull a weighted centre its way.
    cx, cy = (bbox[0] + bbox[2]) / 2, (bbox[1] + bbox[3]) / 2
    return (cx - (crop[2] - crop[0]) / 2) / SCALE, (cy - (crop[3] - crop[1]) / 2) / SCALE


def run(scheme: str, fold: bool, state: str = "column") -> list[tuple]:
    global TARGETS
    TARGETS, setup = STATES[state]
    name = f"align-{state}-{scheme}{'-fold' if fold else ''}-{int(time.time())}"
    prof = zshot.PROFILES / name
    prof.mkdir(parents=True)
    port = zshot.free_port()
    extra = 'user_pref("layout.css.devPixelsPerPx", "2.0");\n'
    if fold:
        extra += 'user_pref("zen.view.sidebar-expanded", false);\n'
    (prof / "user.js").write_text(zshot.user_js(port, scheme) + extra, encoding="ascii")
    existed = zshot.APPDATA_DIR.exists()
    p = subprocess.Popen([str(zshot.EXE), "--headless", "--marionette", "-no-remote", "-profile", str(prof),
                          "--window-size=2400,1600"],
                         env={**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1", "MOZ_CRASHREPORTER_DISABLE": "1"})
    try:
        m = zshot.Marionette(port)
        m.call("WebDriver:NewSession", {"capabilities": {}})
        m.call("Marionette:SetContext", {"value": "chrome"})
        time.sleep(8)
        # A whole pixel ratio, so snapping adds no noise: the start's ratio is 2 x whatever
        # Windows adds, so ask for 3 / that.
        m.call("WebDriver:ExecuteScript", {"script": """
          const f = window.devicePixelRatio / 2;
          Services.prefs.setStringPref('layout.css.devPixelsPerPx', String(3 / f));""", "args": []})
        time.sleep(2)
        if setup:
            m.call("WebDriver:ExecuteScript", {"script": setup, "args": []})
            time.sleep(3)
        targets = [list(t) for t in TARGETS]
        boxes = m.call("WebDriver:ExecuteScript", {"script": SETUP, "args": [targets, -1]})["value"]
        time.sleep(0.5)
        drawn = _shot(m)
        bares = {}
        for i, t in enumerate(TARGETS):
            m.call("WebDriver:ExecuteScript", {"script": SETUP, "args": [targets, i]})
            time.sleep(0.4)
            bares[t[0]] = _shot(m)
        bare = bares["light"]
        drawn.save(zshot.SHOTS / f"{name}.png")
        # The picture's origin can sit off the layout's; the close light's red says by how much.
        global SCALE
        SCALE = next(b[4] for b in boxes if b[0] == "__win")  # devicePixelRatio: 2 x Windows' own
        boxes = [b for b in boxes if b[0] != "__win"]
        close = min((b for b in boxes if b[0] == "light"), key=lambda b: (round(b[2]), round(b[3])))
        shift = _red_centre(bare)
        ox = shift[0] / SCALE - (close[2] + close[4] / 2)
        oy = shift[1] / SCALE - (close[3] + close[5] / 2)
        boxes = [[k, l, x + ox, y + oy, w, h] for k, l, x, y, w, h in boxes]
        axes = {t[0]: t[3] for t in TARGETS}
        rows = []
        for kind, label, *box in boxes:
            off = ink_offset(drawn, bares[kind], box)
            rows.append((kind, label, axes[kind], off, box))
        try:
            m.call("Marionette:Quit", {"flags": ["eForceQuit"]})
        except Exception:
            pass
        return rows
    finally:
        try:
            p.wait(20)
        except Exception:
            p.kill()
        if not existed:
            shutil.rmtree(zshot.APPDATA_DIR, ignore_errors=True)


def main(argv=None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("scheme", nargs="?", default="light", choices=("light", "dark"))
    ap.add_argument("--fold", action="store_true")
    ap.add_argument("--state", default="column", choices=tuple(STATES))
    ap.add_argument("--limit", type=float, default=0.5)
    a = ap.parse_args(argv)
    bad = 0
    for kind, label, axes, off, box in run(a.scheme, a.fold, a.state):
        if off is None:
            print(f"  -     {kind:14} {label:24} no ink")
            continue
        dx, dy = off
        judged = [abs(dx) if "x" in axes else 0, abs(dy) if "y" in axes else 0]
        flag = "OFF" if max(judged) > a.limit else "ok"
        bad += flag == "OFF"
        print(f"  {flag:4}  {kind:14} {label:24} dx {dx:+.2f}  dy {dy:+.2f}   box {box[2]:.1f}x{box[3]:.1f}")
    print(f"{bad} off by more than {a.limit} px")
    return 1 if bad else 0


if __name__ == "__main__":
    sys.exit(main())
