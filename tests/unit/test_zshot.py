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
