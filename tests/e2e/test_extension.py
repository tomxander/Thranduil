"""The built-in extension in an installed Tranduil: shipped in the version folder, loaded as a
component extension, overriding the new tab, with the first-run preferences applied.

Runs the installed browser headless, with a profile of its own, and reads its DevTools target list
over HTTP; nothing appears on screen and the user's own Tranduil profile is never used.
"""
from __future__ import annotations

import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path

import pytest

from conftest import TRANDUIL_APP, close

pytestmark = pytest.mark.e2e

EXPECTED_VERSION = os.environ.get("TRANDUIL_EXPECTED_VERSION", "159.0.8154.5801")
EXTENSION_ID = "jnbphjmaeeoebkfnlgjdiihgiigciidf"  # fixed by the key in extension/manifest.json


def _targets(port: int) -> list[dict]:
    with urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=5) as r:
        return json.load(r)


def _until(fn, timeout=30.0):
    end = time.time() + timeout
    while time.time() < end:
        value = fn()
        if value:
            return value
        time.sleep(0.3)
    return fn()


@pytest.fixture
def headless(installed_tranduil, tmp_path):
    """The installed browser, headless, first run (so initial_preferences applies), own profile."""
    profile = tmp_path / "profile"
    proc = subprocess.Popen([str(installed_tranduil), "--headless=new", f"--user-data-dir={profile}",
                             "--remote-debugging-port=0", "about:blank"])
    port_file = profile / "DevToolsActivePort"
    assert _until(lambda: port_file.exists() and len(port_file.read_text().split()) >= 2), "no DevTools port"
    port = int(port_file.read_text().split()[0])
    yield proc, port, profile
    close(proc)


def test_extension_ships_in_the_version_folder(installed_tranduil):
    root = TRANDUIL_APP / EXPECTED_VERSION / "resources" / "tranduil"
    manifest = json.loads((root / "manifest.json").read_text(encoding="utf-8"))
    assert manifest["name"] == "Tranduil"
    assert (root / "shield" / "rules.json").exists()
    assert (root / "shield" / "cosmetic" / "generic.css").exists()
    assert (root / "LICENSE.Search.txt").exists()
    assert not (root / "test").exists()
    assert (TRANDUIL_APP / "initial_preferences").exists()


def test_extension_runs_as_a_component(headless):
    proc, port, _ = headless
    worker = f"chrome-extension://{EXTENSION_ID}/sw.js"
    found = _until(lambda: [t for t in _targets(port) if t.get("url") == worker])
    assert found, [t.get("url") for t in _targets(port)]
    assert proc.poll() is None


def test_new_tab_is_the_extensions_page(headless):
    _, port, _ = headless
    req = urllib.request.Request(f"http://127.0.0.1:{port}/json/new?chrome://newtab/", method="PUT")
    with urllib.request.urlopen(req, timeout=5) as r:
        target_id = json.load(r)["id"]
    page = f"chrome-extension://{EXTENSION_ID}/newtab/newtab.html"
    assert _until(lambda: any(t["id"] == target_id and t.get("url") == page for t in _targets(port))), \
        [t.get("url") for t in _targets(port)]


def test_first_run_keeps_typing_on_the_pc(headless):
    proc, _, profile = headless
    prefs = profile / "Default" / "Preferences"
    assert _until(lambda: prefs.exists())
    time.sleep(12)  # Chromium writes Preferences on a 10-second timer
    close(proc)
    time.sleep(2)
    data = json.loads(prefs.read_text(encoding="utf-8"))
    assert data.get("search", {}).get("suggest_enabled") is False
