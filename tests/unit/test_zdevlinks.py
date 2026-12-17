"""The dev build's links that sandboxed processes must read become real files (zdevlinks.py)."""
import os
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import zdevlinks  # noqa: E402


def _can_link(tmp_path):
    try:
        os.symlink(tmp_path / "x", tmp_path / "probe-link")
        return True
    except OSError:
        return False


def test_the_list_every_process_reads_at_start_is_unlinked():
    # nsXPCOMGlue.cpp opens dependentlibs.list before loading xul.dll; the media engine's LPAC
    # sandbox may read only what dist/bin's own permissions cover (sandboxBroker.cpp:823, 940).
    assert "dependentlibs.list" in zdevlinks.MUST_BE_REAL


def test_a_link_becomes_a_copy_with_the_same_bytes(tmp_path):
    if not _can_link(tmp_path):
        pytest.skip("this machine can't make symlinks")
    real = tmp_path / "elsewhere" / "dependentlibs.list"
    real.parent.mkdir()
    real.write_bytes(b"mozglue.dll\nxul.dll\n")
    bin_dir = tmp_path / "bin"
    bin_dir.mkdir()
    os.symlink(real, bin_dir / "dependentlibs.list")
    changed = zdevlinks.unlink(bin_dir)
    target = bin_dir / "dependentlibs.list"
    assert changed == ["dependentlibs.list"]
    assert not target.is_symlink()
    assert target.read_bytes() == b"mozglue.dll\nxul.dll\n"
    assert zdevlinks.unlink(bin_dir) == []


def test_a_missing_or_real_file_is_left_alone(tmp_path):
    (tmp_path / "dependentlibs.list").write_text("xul.dll\n")
    assert zdevlinks.unlink(tmp_path) == []
    assert zdevlinks.unlink(tmp_path / "absent") == []


def test_the_rebuild_scripts_run_it():
    for name in ("zen-ui.sh", "zen-prefs.sh", "zen-build.sh"):
        text = (ROOT / "scripts" / "zen-shell" / name).read_text(encoding="utf-8")
        assert "scripts/zdevlinks.py" in text, name


def test_a_build_marks_the_app_folder_so_profiles_drop_old_scripts(tmp_path):
    # Firefox keeps compiled scripts per profile and drops them when it finds .purgecaches in the
    # app folder (nsAppRunner.cpp, FILE_INVALIDATE_CACHES); a full build writes it, a quick rebuild
    # didn't, so a profile used on screen kept running scripts from before the change (Tom,
    # 17 Dec 2026).
    app = tmp_path / "browser"
    app.mkdir()
    zdevlinks.mark_for_purge(tmp_path)
    assert (app / ".purgecaches").exists()
    assert (tmp_path / ".purgecaches").exists()
