import json
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import make_patches  # noqa: E402
import pristine  # noqa: E402
from rebrand import FieldNotFound  # noqa: E402

FIX = Path(__file__).parent / "fixtures"
MINI = FIX / "ucw-mini"
PRISTINE_158 = {  # Chromium 158.0.8127.107's own files, as chromium.googlesource.com serves them
    "chrome/app/chromium_strings.grd": "chromium_strings.grd.158",
    "chrome/app/settings_chromium_strings.grdp": "settings_chromium_strings.grdp.158",
    "chrome/app/theme/chromium/BRANDING": "BRANDING.158",
    "chrome/install_static/chromium_install_modes.h": "chromium_install_modes.h.158",
    "chrome/browser/component_updater/registration.cc": "registration.cc.158",
    "components/update_client/update_checker.cc": "update_checker.cc.158",
    "chrome/browser/chrome_browser_main_win.cc": "chrome_browser_main_win.cc.158",
    "chrome/installer/mini_installer/chrome.release": "chrome.release.158",
    "chrome/installer/util/shell_util.cc": "shell_util.cc.158",
    "chrome/installer/setup/uninstall.cc": "uninstall.cc.158",
    # Added after 158 (extension.patch): the 159 file, which has the same anchor.
    "chrome/browser/extensions/component_loader.cc": "component_loader.cc.159",
    "chrome/browser/ui/tabs/tab_strip_prefs.cc": "tab_strip_prefs.cc.159",
    "chrome/browser/ui/accelerator_table.cc": "accelerator_table.cc.159",
    "chrome/browser/ui/views/toolbar/toolbar_view.cc": "toolbar_view.cc.159",
    "chrome/browser/ui/tabs/features.cc": "tabs_features.cc.159",
    "chrome/browser/ui/views/tabs/tab/tab_icon.cc": "tab_icon.cc.159",
    "chrome/browser/ui/views/tabs/tab/tab_icon.h": "tab_icon.h.159",
    "chrome/browser/ui/views/frame/layout/browser_view_tabbed_layout_impl.cc": "browser_view_tabbed_layout_impl.cc.159",
    "chrome/browser/ui/views/frame/shadow_overlay_view.cc": "shadow_overlay_view.cc.159",
    "chrome/browser/ui/color/chrome_color_mixers.cc": "chrome_color_mixers.cc.159",
    "chrome/browser/ui/layout_constants.cc": "layout_constants.cc.159",
    "chrome/browser/ui/views/tabs/common/tab_view_vertical_layout.cc": "tab_view_vertical_layout.cc.159",
    "chrome/browser/ui/views/tabs/common/vertical_tab_style_views.cc": "vertical_tab_style_views.cc.159",
    "content/public/browser/web_contents_delegate.h": "web_contents_delegate.h.159",
    "content/public/browser/web_contents_delegate.cc": "web_contents_delegate.cc.159",
    "content/browser/web_contents/aura/gesture_nav_simple.cc": "gesture_nav_simple.cc.159",
    "chrome/browser/ui/browser_web_contents_delegate/browser_web_contents_delegate.h": "browser_web_contents_delegate.h.159",
    "chrome/browser/ui/browser_web_contents_delegate/browser_web_contents_delegate.cc": "browser_web_contents_delegate.cc.159",
}


def fake_fetch(version, rel):
    assert version == "158.0.8127.107"
    return (FIX / PRISTINE_158[rel]).read_text(encoding="utf-8")


IDS = json.loads((ROOT / "branding" / "install_modes.json").read_text())


def test_upstream_patches_applied_in_series_order():
    files = pristine.post_upstream("158.0.8127.107", list(PRISTINE_158), MINI, fetch=fake_fetch)
    assert files["components/update_client/update_checker.cc"] == (FIX / "update_checker.cc.158-ucw").read_text()
    assert files["chrome/browser/component_updater/registration.cc"] == (FIX / "registration.cc.158-ucw").read_text()


def test_tranduil_patches_are_not_upstream():
    files = pristine.post_upstream("158.0.8127.107", ["chrome/app/theme/chromium/BRANDING"], MINI, fetch=fake_fetch)
    assert "Tranduil" not in files["chrome/app/theme/chromium/BRANDING"]


@pytest.mark.parametrize("name", sorted(p.name for p in (FIX / "patches-158").glob("*.patch")))
def test_generator_matches_frozen_158_patches(name, monkeypatch):
    # Patches added after 158 (extension.patch) have no 158 fixtures; leave them out of this run.
    for later in [n for n in make_patches.PATCHES if not (FIX / "patches-158" / n).exists()]:
        monkeypatch.delitem(make_patches.PATCHES, later)
    # What the generator made for 158, frozen when 158 was the pin. A change here is a generator change.
    made = make_patches.make_all("158.0.8127.107", MINI, IDS, fetch=fake_fetch)
    assert made[name] == (FIX / "patches-158" / name).read_text(encoding="utf-8")


UCW = ROOT / "upstream" / "ucw"


def _pinned_version() -> str | None:
    f = UCW / "ungoogled-chromium" / "chromium_version.txt"
    return f.read_text().strip() if f.exists() else None


@pytest.mark.parametrize("name", list(make_patches.PATCHES))
def test_committed_patches_regenerate_exactly(name):
    # The committed patch must be what the generator makes from the pinned upstream; otherwise
    # someone hand-edited it or forgot to rerun make_patches.py after a bump. Needs upstream/ucw and
    # the Chromium files cached by make_patches.py, so it only runs on the build machine.
    version = _pinned_version()
    if version is None or not (pristine.CACHE / version).is_dir():
        pytest.skip("needs upstream/ucw and E:\\tw\\pristine for the pinned version (run make_patches.py)")
    made = make_patches.make_all(version, UCW, IDS)
    assert made[name] == (ROOT / "patches" / "tranduil" / name).read_text(encoding="utf-8")


def test_refuses_already_branded_input():
    def branded(version, rel):
        return fake_fetch(version, rel).replace("Chromium", "Tranduil", 1)
    with pytest.raises(ValueError, match="already"):
        make_patches.make_all("158.0.8127.107", MINI, IDS, fetch=branded)


def test_refuses_empty_patch(monkeypatch):
    monkeypatch.setitem(make_patches.PATCHES, "noop.patch",
                        {"chrome/app/theme/chromium/BRANDING": lambda text, ids: text})
    with pytest.raises(ValueError, match="noop.patch.*empty"):
        make_patches.make_all("158.0.8127.107", MINI, IDS, fetch=fake_fetch)


def test_second_patch_on_same_file_diffs_against_first(monkeypatch):
    # Two patches that edit one file: the later one's "before" is the file as the earlier one left
    # it, so applying them in series order works.
    rel = "chrome/app/theme/chromium/BRANDING"
    monkeypatch.setitem(make_patches.PATCHES, "a.patch", {rel: lambda text, ids: text + "a\n"})
    monkeypatch.setitem(make_patches.PATCHES, "b.patch", {rel: lambda text, ids: text + "b\n"})
    made = make_patches.make_all("158.0.8127.107", MINI, IDS, fetch=fake_fetch)
    assert "+a\n" in made["a.patch"]
    assert "+a\n" not in made["b.patch"]
    assert " a\n" in made["b.patch"] and "+b\n" in made["b.patch"]


def test_patches_listed_in_series_order():
    series = (ROOT / "patches" / "series").read_text().split()
    assert list(make_patches.PATCHES) == series


def test_moved_anchor_fails_loudly():
    def moved(version, rel):
        text = fake_fetch(version, rel)
        return text.replace("RegisterComponentsForUpdate", "RegisterAllComponents") \
            if rel.endswith("registration.cc") else text
    with pytest.raises(FieldNotFound):
        make_patches.make_all("158.0.8127.107", MINI, IDS, fetch=moved)
