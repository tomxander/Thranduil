"""Does the dev build start? Run after every build, before anything is called ready.

Starts the browser headless on a fresh profile and checks the window finished starting: the address
field exists and gURLBar works, the tabs are there, and no Tranduil script threw. Exits 1 if not.
Added 17 Dec 2026, after a window script broke startup and headless checks of single features
didn't notice for a while.

    python scripts/zsmoke.py
"""
import json
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import zshot  # noqa: E402

CHECK = """return (async () => {
  await new Promise(r => setTimeout(r, 2500));
  const errors = Services.console.getMessageArray().map(m => m.message || String(m))
    .filter(t => /Error/.test(t) && /tranduil|zen-styles/i.test(t)).slice(-10);
  return JSON.stringify({
    urlbar: !!document.getElementById("urlbar"),
    gURLBar: typeof gURLBar == "object" && !!gURLBar?.inputField,
    tabs: gBrowser?.tabs?.length ?? 0,
    browserWindows: [...Services.wm.getEnumerator("navigator:browser")].length,
    errors,
  });
})();"""


def main() -> int:
    import os
    import subprocess

    prof = zshot.PROFILES / f"smoke-{int(time.time())}"
    prof.mkdir(parents=True)
    port = zshot.free_port()
    (prof / "user.js").write_text(zshot.user_js(port, None), encoding="ascii")
    env = {**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1", "MOZ_CRASHREPORTER_DISABLE": "1"}
    proc = subprocess.Popen([str(zshot.EXE), "--headless", "--marionette", "-no-remote", "-profile", str(prof)], env=env)
    try:
        m = zshot.Marionette(port, timeout=180)
        m.call("WebDriver:NewSession", {"capabilities": {}})
        m.call("Marionette:SetContext", {"value": "chrome"})
        result = json.loads(m.chrome_js(CHECK)["value"])
        try:
            m.call("Marionette:Quit", {"flags": ["eForceQuit"]})
        except Exception:
            pass
    except Exception as e:  # the window never finished starting
        print(f"zsmoke: FAILED, the browser didn't finish starting ({e})")
        return 1
    finally:
        try:
            proc.wait(30)
        except Exception:
            proc.kill()
    ok = result["urlbar"] and result["gURLBar"] and result["tabs"] > 0 and result["browserWindows"] == 1 and not result["errors"]
    print(f"zsmoke: {'ok' if ok else 'FAILED'} {json.dumps(result)}")
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
