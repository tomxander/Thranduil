import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import zshot  # noqa: E402


def test_profile_prefs_skip_welcome_and_set_marionette_port():
    js = zshot.user_js(41234, None)
    assert 'user_pref("marionette.port", 41234);' in js
    assert 'user_pref("zen.welcome-screen.seen", true);' in js
    assert "prefers-color-scheme" not in js


def test_scheme_forces_light_or_dark():
    assert 'user_pref("ui.systemUsesDarkTheme", 0);' in zshot.user_js(1, "light")
    assert 'user_pref("ui.systemUsesDarkTheme", 1);' in zshot.user_js(1, "dark")


def test_profiles_and_shots_live_on_e():
    assert str(zshot.PROFILES).upper().startswith("E:")
    assert str(zshot.SHOTS).upper().startswith("E:")


def test_the_app_gets_the_engine_folder_even_when_the_shell_lacks_it(monkeypatch):
    # A dev build's files are links into the engine folder; a page's sandbox reads them only when
    # MOZ_DEVELOPER_REPO_DIR names that folder (docs/build-notes.md). A shell opened before it was set
    # for the account doesn't have it, and the Markdown actor then fails to load in every page.
    monkeypatch.delenv("MOZ_DEVELOPER_REPO_DIR", raising=False)
    env = zshot.app_env()
    assert env["MOZ_DEVELOPER_REPO_DIR"] == str(zshot.workdir.ZEN / "engine")
    assert env["MOZ_REMOTE_ALLOW_SYSTEM_ACCESS"] == "1"
    monkeypatch.setenv("MOZ_DEVELOPER_REPO_DIR", r"X:\other")
    assert zshot.app_env()["MOZ_DEVELOPER_REPO_DIR"] == r"X:\other"
