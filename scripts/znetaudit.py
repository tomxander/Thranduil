"""The network audit (Z1 Task 5): what a fresh Tranduil contacts when left alone.

Starts the built browser headless in a fresh throwaway profile, with Firefox's own network
logging on (MOZ_LOG=nsHostResolver:5,nsHttp:3), leaves it idle, stops it, and lists every host it
looked up or connected to. No Marionette: it changes network prefs (it switches updates off, for
one), and the audit must see the browser as it ships.

Run: python scripts/znetaudit.py [SECONDS]   (default 180; log and report in E:\\tw\\netaudit)
"""
from __future__ import annotations

import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path

import workdir

import zshot

OUT = workdir.WORK / "netaudit"

# What a fresh Tranduil may contact on its own (the network rule: a closed allowlist). Each host
# with why; docs/network.md publishes the same table.
ALLOWED = {
    "firefox.settings.services.mozilla.com": "Remote Settings: certificate revocation (CRLite, OneCRL), intermediates, the add-on blocklist",
    "firefox-settings-attachments.cdn.mozilla.net": "Remote Settings: the files those lists come in",
    "content-signature-2.cdn.mozilla.net": "Remote Settings: the certificate that proves the lists are Mozilla's",
    "aus5.mozilla.org": "Video plugins: the list of Widevine and OpenH264 versions (DRM video allowed, 15 Dec 2026)",
    "dl.google.com": "Video plugins: Widevine, Google's DRM module for protected video",
    "update.googleapis.com": "Video plugins: Widevine's download location",
    "www.google.com": "Video plugins: Widevine, when Google's update server sends the download to www.google.com/dl/ (seen 17 Dec 2026)",
    "edgedl.me.gvt1.com": "Video plugins: Widevine, when Google's download is redirected to its edge server (seen 17 Dec 2026, allowed by Tom)",
    "ciscobinary.openh264.org": "Video plugins: OpenH264, Cisco's H.264 codec for video calls",
    "updates.tranduil.invalid": "Tranduil's update check, until its site is chosen: a name that never resolves",
}

# Hosts the log names that aren't network contact: the machine itself.
LOCAL = {"localhost", "127.0.0.1", "::1", "[::1]"}

# A DNS lookup: "D/nsHostResolver Resolving host [example.com]...". Every contact by name starts
# with one. Hosts that appear only inside logged headers (a page's CSP report-uri, Report-To)
# are not contacts and don't count.
RESOLVE = re.compile(r"nsHostResolver Resolving host \[([^\]<\s]+)\]")


def hosts(log: str) -> set[str]:
    """Every host the browser looked up."""
    found = {m.group(1).lower().rstrip(".") for m in RESOLVE.finditer(log)}
    return {h for h in found if h not in LOCAL}


def not_allowed(found: set[str], allowed: set[str]) -> set[str]:
    """Hosts outside the allowlist; an entry "*.example.com" allows any name under example.com."""
    def ok(host: str) -> bool:
        return any(host == a or (a.startswith("*.") and host.endswith(a[1:])) for a in allowed)
    return {h for h in found if not ok(h)}


def run(seconds: int = 180) -> dict:
    OUT.mkdir(parents=True, exist_ok=True)
    stamp = time.strftime("%Y%m%d-%H%M%S")
    profile = zshot.PROFILES / f"netaudit-{stamp}"
    profile.mkdir(parents=True)
    log = OUT / f"netlog-{stamp}.txt"
    env = {**os.environ, "MOZ_LOG": "timestamp,nsHostResolver:5,nsHttp:3", "MOZ_LOG_FILE": str(log)}
    proc = subprocess.Popen([str(zshot.EXE), "--headless", "-no-remote", "-profile", str(profile)], env=env)
    appdata_existed = zshot.APPDATA_DIR.exists()
    try:
        time.sleep(seconds)
    finally:
        subprocess.run(["taskkill", "/F", "/T", "/PID", str(proc.pid)], capture_output=True)
        time.sleep(2)
    text = "".join(p.read_text(encoding="utf-8", errors="replace") for p in OUT.glob(f"netlog-{stamp}*"))
    found = sorted(hosts(text))
    report = {"seconds": seconds, "exe": str(zshot.EXE), "profile": str(profile), "hosts": found,
              "not_allowed": sorted(not_allowed(set(found), set(ALLOWED)))}
    (OUT / f"report-{stamp}.json").write_text(json.dumps(report, indent=2), encoding="utf-8")
    if not appdata_existed and zshot.APPDATA_DIR.exists():
        import shutil
        shutil.rmtree(zshot.APPDATA_DIR, ignore_errors=True)
    return report


def main(argv: list[str]) -> int:
    report = run(int(argv[0]) if argv else 180)
    print(json.dumps(report, indent=2))
    return 1 if report["not_allowed"] else 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
