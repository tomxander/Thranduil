"""Drives an installed Tranduil through an update check, headless, for the rehearsal (Z1 Task 8).

  python scripts/zrehearse.py PATH\\TO\\tranduil.exe                  check, download and stage
  python scripts/zrehearse.py PATH\\TO\\tranduil.exe --version-only   start once (applies a staged
                                                                     update) and print the version

Uses a fresh throwaway profile under E:\\tw\\profiles and Marionette, as scripts/zshot.py does.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import zshot

CHECK = """
return (async () => {
  // Marionette switches updates off for test runs (app.update.disabledForTesting); this run is
  // about updates, so it switches them back on.
  Services.prefs.setBoolPref("app.update.disabledForTesting", false);
  // Firefox's own downloader, not Windows BITS: a BITS job can sit queued past the rehearsal.
  Services.prefs.setBoolPref("app.update.BITS.enabled", false);
  const us = Cc["@mozilla.org/updates/update-service;1"].getService(Ci.nsIApplicationUpdateService);
  const um = Cc["@mozilla.org/updates/update-manager;1"].getService(Ci.nsIUpdateManager);
  const checker = Cc["@mozilla.org/updates/update-checker;1"].getService(Ci.nsIUpdateChecker);
  const check = checker.checkForUpdates(checker.FOREGROUND_CHECK);
  const result = await check.result;
  if (!result.succeeded || !result.updates.length) {
    return "no update offered: " + (result.succeeded ? "feed empty" : "check failed " + result.request?.status);
  }
  const update = await us.selectUpdate(result.updates);
  if (!update) return "update not selected";
  const started = await us.downloadUpdate(update);
  let state = "none";
  for (let i = 0; i < 480; i++) {
    const active = await um.getDownloadingUpdate() || await um.getReadyUpdate();
    state = active?.state || "none";
    // "pending" is downloaded; staging (applying into the install's updated folder) then runs in
    // the background. Wait for "applied", or the next start finds it still mid-way.
    if (["applied", "applied-service"].includes(state)) return "staged: " + state + " " + update.displayVersion;
    if (state.startsWith("failed") || active?.errorCode) return "failed: " + state + " " + (active?.errorCode || "");
    await new Promise(r => setTimeout(r, 500));
  }
  return "timed out: download started " + started + ", last state " + state;
})();
"""


def run(exe: Path, version_only: bool) -> str:
    name = f"rehearse-{int(time.time())}"
    profile = zshot.PROFILES / name
    profile.mkdir(parents=True)
    port = zshot.free_port()
    (profile / "user.js").write_text(zshot.user_js(port, None), encoding="ascii")
    proc = subprocess.Popen([str(exe), "--headless", "--marionette", "-no-remote", "-profile", str(profile)],
                            env={**os.environ, "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1", "MOZ_CRASHREPORTER_DISABLE": "1"})
    try:
        m = zshot.Marionette(port, timeout=120)
        m.call("WebDriver:NewSession", {"capabilities": {}})
        # Downloading and staging a 120 MB update outlasts Marionette's 30 s script limit.
        m.call("WebDriver:SetTimeouts", {"script": 300_000})
        m.sock.settimeout(330)
        m.call("Marionette:SetContext", {"value": "chrome"})
        time.sleep(3)
        out = (m.chrome_js("return Services.appinfo.version")["value"] if version_only
               else m.chrome_js(CHECK)["value"])
        try:
            m.call("Marionette:Quit", {"flags": ["eForceQuit"]})
        except Exception:
            pass
        return out
    finally:
        try:
            proc.wait(timeout=60)
        except subprocess.TimeoutExpired:
            proc.kill()
        shutil.rmtree(profile, ignore_errors=True)


def main(argv: list[str]) -> int:
    exe = Path(argv[0])
    print(run(exe, "--version-only" in argv))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
