"""The 158 -> 159 rehearsal: an installed Tranduil updates itself from a local copy of the feed.

Needs TRANDUIL_OLD_INSTALLER (the 158 build) and TRANDUIL_NEW_RELEASE (the 159 release folder,
made by tbuild.py with --base-url http://127.0.0.1:8765).
"""
import functools
import http.server
import os
import subprocess
import threading
import time
from pathlib import Path

import pytest

from conftest import LOCAL, TRANDUIL_APP, close, exe_info, installed_version_dirs, installer_from_env, launch, \
    run_installer, uninstall

pytestmark = pytest.mark.e2e
OLD = os.environ.get("TRANDUIL_OLD_VERSION", "158.0.8127.10701")
NEW = os.environ.get("TRANDUIL_NEW_VERSION", "159.0.8154.5801")
PORT = 8765


@pytest.fixture
def feed():
    release = os.environ.get("TRANDUIL_NEW_RELEASE")
    if not release or not (Path(release) / "stable.json").exists():
        pytest.skip("TRANDUIL_NEW_RELEASE not set to a release folder")
    handler = functools.partial(http.server.SimpleHTTPRequestHandler, directory=release)
    srv = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    yield f"http://127.0.0.1:{PORT}/"
    srv.shutdown()


@pytest.fixture
def old_installed():
    installer = installer_from_env("TRANDUIL_OLD_INSTALLER")
    if (TRANDUIL_APP / "chrome.exe").exists():
        pytest.skip("Tranduil is already installed for this user")
    run_installer(installer)
    yield TRANDUIL_APP / "chrome.exe"
    uninstall(TRANDUIL_APP)


def check(feed_url, state, local=LOCAL):
    upd = TRANDUIL_APP / max(installed_version_dirs(TRANDUIL_APP)) / "tranduil_update.exe"
    assert upd.exists(), "installer didn't ship tranduil_update.exe"
    return subprocess.run([str(upd), "--check", "--feed", feed_url, "--state", str(state),
                           "--app", str(TRANDUIL_APP)], timeout=900)


def last_log_line(state):
    return (state / "update.log").read_text().strip().splitlines()[-1]


def test_update_158_to_159(old_installed, feed, tmp_path):
    assert exe_info(old_installed)["version"] == OLD
    assert check(feed, tmp_path).returncode == 0, last_log_line(tmp_path)
    assert f"staged {NEW} over {OLD}" in last_log_line(tmp_path)
    p = launch(old_installed)
    time.sleep(10)
    close(p)
    assert exe_info(old_installed)["version"] == NEW


def test_update_staged_while_running(old_installed, feed, tmp_path):
    p = launch(old_installed)
    try:
        time.sleep(5)
        assert check(feed, tmp_path).returncode == 0, last_log_line(tmp_path)
        time.sleep(30)
        assert p.poll() is None, "the update closed the running browser"
        assert (TRANDUIL_APP / "new_chrome.exe").exists(), "no staged new_chrome.exe"
    finally:
        close(p)
    p2 = launch(old_installed)
    time.sleep(10)
    close(p2)
    assert exe_info(old_installed)["version"] == NEW


def test_no_update_when_feed_offers_same(old_installed, feed, tmp_path):
    check(feed, tmp_path)  # 158 -> 159
    p = launch(old_installed)
    time.sleep(10)
    close(p)
    state2 = tmp_path / "again"
    assert check(feed, state2).returncode == 0
    assert "up to date" in last_log_line(state2)


def test_install_and_update_under_unicode_profile_path(feed, tmp_path):
    # Runs the updater with its state under a path with a space and non-ASCII letters, the part of
    # the update that handles user-profile paths itself. [VERIFY on a real 'José Ñ' account before release]
    installer = installer_from_env("TRANDUIL_OLD_INSTALLER")
    if (TRANDUIL_APP / "chrome.exe").exists():
        pytest.skip("Tranduil is already installed for this user")
    run_installer(installer)
    try:
        state = tmp_path / "José Ñ" / "Update"
        assert check(feed, state).returncode == 0, last_log_line(state)
        assert f"staged {NEW}" in last_log_line(state)
    finally:
        uninstall(TRANDUIL_APP)


def test_browser_starts_the_updater(old_installed):
    # Review I8: proves update-launch.patch works at run time (DIR_MODULE, job breakaway, the
    # delayed post), not just that the patch text is right.
    log = LOCAL / "Tranduil" / "Update" / "update.log"
    before = log.read_text().count("\n") if log.exists() else 0
    p = launch(old_installed)
    try:
        time.sleep(75)  # the first check is 60 s after launch
    finally:
        close(p)
    assert log.exists() and log.read_text().count("\n") > before, "the browser never ran tranduil_update.exe"
