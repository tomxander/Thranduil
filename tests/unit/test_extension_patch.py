import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import edits  # noqa: E402
import make_patches  # noqa: E402
from rebrand import FieldNotFound  # noqa: E402

FIX = Path(__file__).parent / "fixtures"
LOADER = (FIX / "component_loader.cc.159").read_text(encoding="utf-8")


def test_patch_comes_after_update_launch():
    # It edits chrome.release after update-launch.patch does.
    series = (ROOT / "patches" / "series").read_text().split()
    assert series.index("extension.patch") > series.index("update-launch.patch")


def test_loads_the_built_in_extension_with_the_other_component_extensions():
    out = edits.extension_component_loader(LOADER)
    fn = out[out.index("void ComponentLoader::AddDefaultComponentExtensionsWithBackgroundPages("):]
    fn = fn[:fn.index("\n}\n")]
    assert "AddOrReplace(resources.AppendASCII(\"tranduil\"))" in fn
    assert "chrome::DIR_RESOURCES" in fn
    # After the early return for tests and --disable-component-extensions-with-background-pages.
    assert fn.index("if (should_disable_background_extensions)") < fn.index("AddOrReplace(")
    assert out.count("AddOrReplace(resources") == 1


def test_moved_anchor_fails_loudly():
    with pytest.raises(FieldNotFound):
        edits.extension_component_loader(LOADER.replace("AddContextualTasksExtension();", "X();"))


def test_installer_ships_every_folder_and_the_first_run_preferences():
    text = "resources.pak: %(VersionDir)s\\\ntranduil_update.exe: %(VersionDir)s\\\n"
    out = edits.extension_release(text, ["", "shield", "shield\\cosmetic"])
    assert "resources\\tranduil\\*.*: %(VersionDir)s\\resources\\tranduil\\\n" in out
    assert "resources\\tranduil\\shield\\*.*: %(VersionDir)s\\resources\\tranduil\\shield\\\n" in out
    assert ("resources\\tranduil\\shield\\cosmetic\\*.*: "
            "%(VersionDir)s\\resources\\tranduil\\shield\\cosmetic\\\n") in out
    assert "initial_preferences: %(ChromeDir)s\\\n" in out


def test_extension_dirs_skip_tests_and_chromium_caches(tmp_path):
    for d in ["shield/cosmetic", "test", "_metadata/x", "hide"]:
        (tmp_path / d).mkdir(parents=True)
    assert make_patches.extension_dirs(tmp_path) == ["", "hide", "shield", "shield\\cosmetic"]


def test_every_patch_applies_in_series_order(tmp_path):
    # What the build does: each generated patch, in patches/series order, onto Chromium's files.
    # chrome.release is edited by two patches; the second must apply on top of the first.
    from test_make_patches import IDS, MINI, PRISTINE_158, fake_fetch
    import pristine
    texts = pristine.post_upstream("158.0.8127.107", list(PRISTINE_158), MINI, fetch=fake_fetch)
    for rel, text in texts.items():
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        (tmp_path / rel).write_text(text, encoding="utf-8", newline="")
    made = make_patches.make_all("158.0.8127.107", MINI, IDS, fetch=fake_fetch)
    for name in (ROOT / "patches" / "series").read_text().split():
        r = subprocess.run(["patch", "-p1", "--no-backup-if-mismatch"], input=made[name], cwd=tmp_path,
                           capture_output=True, text=True)
        assert r.returncode == 0, f"{name}: {r.stdout}{r.stderr}"
    release = (tmp_path / "chrome/installer/mini_installer/chrome.release").read_text()
    assert "tranduil_update.exe: %(VersionDir)s" in release
    assert "resources\\tranduil\\shield\\*.*" in release
    loader = (tmp_path / "chrome/browser/extensions/component_loader.cc").read_text()
    assert 'AppendASCII("tranduil")' in loader
