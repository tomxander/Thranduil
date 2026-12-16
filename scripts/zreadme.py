"""Remakes the README's screenshots, headless (nothing opens on screen): the window in light,
the address field over a typed search in light and in dark. 1280 x 800 at 2x.

    python scripts/zreadme.py
"""
import base64, io, os, shutil, subprocess, sys, time
from pathlib import Path

from PIL import Image

import zshot

OUT = Path(__file__).resolve().parents[1] / "docs" / "images"
HIDE = """
let s = document.getElementById('tr-shot');
if (!s) { s = document.createElementNS('http://www.w3.org/1999/xhtml', 'style'); s.id = 'tr-shot';
  document.documentElement.appendChild(s); }
s.textContent = '#remote-control-box { display: none !important; }';
"""


def shoot(scheme, field, name):
    prof = zshot.PROFILES / f'readme-{name}-{int(time.time())}'
    prof.mkdir(parents=True)
    port = zshot.free_port()
    (prof / 'user.js').write_text(zshot.user_js(port, scheme), encoding='ascii')
    existed = zshot.APPDATA_DIR.exists()
    p = subprocess.Popen([str(zshot.EXE), '--headless', '--marionette', '-no-remote', '-profile', str(prof),
                          '--window-size=2560,1600'],
                         env={**os.environ, 'MOZ_HEADLESS_WIDTH': '2560', 'MOZ_HEADLESS_HEIGHT': '1600', 'MOZ_REMOTE_ALLOW_SYSTEM_ACCESS': '1', 'MOZ_CRASHREPORTER_DISABLE': '1'})
    try:
        m = zshot.Marionette(port)
        m.call('WebDriver:NewSession', {'capabilities': {}})
        m.call('Marionette:SetContext', {'value': 'chrome'})
        time.sleep(8)
        m.chrome_js("Services.prefs.setStringPref('layout.css.devPixelsPerPx', String(2 / (window.devicePixelRatio)));")
        time.sleep(2)
        m.chrome_js("window.resizeTo(1280, 800);")
        time.sleep(3)
        m.chrome_js(HIDE)
        if field:
            m.chrome_js("gURLBar.focus(); gURLBar.search('wiki');")
            time.sleep(3)
        png = m.call('WebDriver:TakeScreenshot', {'full': False})['value']
        path = OUT / name
        img = Image.open(io.BytesIO(base64.b64decode(png)))
        # Headless capture includes one row of window frame at the top; Windows draws its own.
        img.crop((0, 2, img.width, img.height)).save(path, optimize=True)
        print(path, m.chrome_js('return [innerWidth, innerHeight, devicePixelRatio]')['value'])
        try:
            m.call('Marionette:Quit', {'flags': ['eForceQuit']})
        except Exception:
            pass
    finally:
        try:
            p.wait(20)
        except Exception:
            p.kill()
        if not existed:
            shutil.rmtree(zshot.APPDATA_DIR, ignore_errors=True)


if __name__ == '__main__':
    shoot('light', False, 'window-light.png')
    shoot('light', True, 'address-field.png')
    shoot('dark', True, 'address-field-dark.png')
