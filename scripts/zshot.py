"""Screenshots of the built browser's window, taken headless: no window opens on screen and no
keystrokes are sent, so it's safe while Tom uses the PC.

Drives the browser through Marionette (Firefox's own remote protocol, standard library only), in a
fresh throwaway profile under E:\\tw\\profiles. Never touches an existing profile.

Run: python scripts/zshot.py NAME [--open-urlbar] [--dark|--light]
Writes E:\\tw\\shots\\NAME.png (and NAME-urlbar.png with --open-urlbar).
"""
from __future__ import annotations

import argparse
import base64
import json
import os
import shutil
import socket
import subprocess
import sys
import time
from pathlib import Path

import workdir

BIN = workdir.BIN
# tranduil.exe once the rename (zbrand.py) is built in; zen.exe before that.
EXE = next((BIN / n for n in ("tranduil.exe", "zen.exe") if (BIN / n).exists()), BIN / "tranduil.exe")
PROFILES = workdir.WORK / "profiles"
SHOTS = workdir.WORK / "shots"
PAGES = "https://example.com|https://www.wikipedia.org"
# Even with -profile, the browser makes %APPDATA%\Tranduil (crash-report ids, empty folders).
APPDATA_DIR = Path(os.environ.get("APPDATA", str(Path.home() / "AppData" / "Roaming"))) / "Tranduil"


def app_env() -> dict:
    """The environment a check starts the app in. A dev build's files are links into the engine
    folder, which a page's sandbox reads only when MOZ_DEVELOPER_REPO_DIR names it; a shell opened
    before that was set for the account lacks it (docs/build-notes.md)."""
    env = {**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1", "MOZ_CRASHREPORTER_DISABLE": "1"}
    env.setdefault("MOZ_DEVELOPER_REPO_DIR", str(workdir.ZEN / "engine"))
    return env


def user_js(port: int, scheme: str | None) -> str:
    prefs = {
        "zen.welcome-screen.seen": True,
        # Tranduil's own welcome covers the window on a fresh profile (tranduil-welcome.js).
        "tranduil.welcomed": True,
        "browser.aboutwelcome.enabled": False,
        "browser.shell.checkDefaultBrowser": False,
        "browser.startup.homepage_override.mstone": "ignore",
        "browser.startup.page": 1,
        "browser.startup.homepage": PAGES,
        "marionette.port": port,
    }
    if scheme:  # 0 dark, 1 light: overrides the system setting for chrome and pages
        prefs["layout.css.prefers-color-scheme.content-override"] = 0 if scheme == "dark" else 1
        prefs["ui.systemUsesDarkTheme"] = 1 if scheme == "dark" else 0
    return "".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n" for k, v in prefs.items())


def free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


class Marionette:
    def __init__(self, port: int, timeout: float = 60):
        deadline = time.time() + timeout
        while True:
            try:
                self.sock = socket.create_connection(("127.0.0.1", port), timeout=30)
                break
            except OSError:
                if time.time() > deadline:
                    raise
                time.sleep(0.5)
        self.buf = b""
        self.next_id = 1
        self._recv()  # the server's hello

    def _recv(self):
        while b":" not in self.buf:
            self.buf += self.sock.recv(65536)
        size, _, rest = self.buf.partition(b":")
        size = int(size)
        while len(rest) < size:
            rest += self.sock.recv(1 << 20)
        self.buf = rest[size:]
        return json.loads(rest[:size])

    def call(self, name: str, params: dict | None = None):
        msg_id = self.next_id
        self.next_id += 1
        data = json.dumps([0, msg_id, name, params or {}]).encode()
        self.sock.sendall(str(len(data)).encode() + b":" + data)
        while True:
            reply = self._recv()
            if reply[0] == 1 and reply[1] == msg_id:
                if reply[2]:
                    raise RuntimeError(f"{name}: {reply[2]}")
                return reply[3]

    def chrome_js(self, script: str):
        return self.call("WebDriver:ExecuteScript", {"script": script, "args": []})

    def shot(self, path: Path) -> None:
        png = self.call("WebDriver:TakeScreenshot", {"full": False})["value"]
        path.write_bytes(base64.b64decode(png))


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("name")
    ap.add_argument("--open-urlbar", action="store_true")
    ap.add_argument("--dark", dest="scheme", action="store_const", const="dark")
    ap.add_argument("--light", dest="scheme", action="store_const", const="light")
    ap.add_argument("--wait", type=float, default=8)
    args = ap.parse_args(argv)

    profile = PROFILES / args.name
    if profile.exists():
        sys.exit(f"{profile} exists; pick a new name")
    profile.mkdir(parents=True)
    SHOTS.mkdir(parents=True, exist_ok=True)
    port = free_port()
    (profile / "user.js").write_text(user_js(port, args.scheme), encoding="ascii")

    appdata_existed = APPDATA_DIR.exists()
    proc = subprocess.Popen([str(EXE), "--headless", "--marionette", "-no-remote", "-profile",
                             str(profile), "--window-size=1440,900"],
                            env=app_env())
    try:
        m = Marionette(port)
        m.call("WebDriver:NewSession", {"capabilities": {}})
        m.call("Marionette:SetContext", {"value": "chrome"})
        time.sleep(args.wait)
        out = SHOTS / f"{args.name}.png"
        m.shot(out)
        print(out)
        if args.open_urlbar:
            m.chrome_js("document.getElementById('Browser:OpenLocation').doCommand();")
            time.sleep(1.5)
            out = SHOTS / f"{args.name}-urlbar.png"
            m.shot(out)
            print(out)
        try:
            m.call("Marionette:Quit", {"flags": ["eForceQuit"]})
        except (OSError, RuntimeError, json.JSONDecodeError):
            pass
    finally:
        try:
            proc.wait(timeout=20)
        except subprocess.TimeoutExpired:
            proc.kill()
        if not appdata_existed and APPDATA_DIR.exists():
            shutil.rmtree(APPDATA_DIR, ignore_errors=True)  # only what this run created
    return 0


if __name__ == "__main__":
    sys.exit(main())
