import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIX = Path(__file__).parent / "fixtures"
PATCH = ROOT / "patches" / "tranduil" / "update-launch.patch"
FILES = {"chrome/browser/chrome_browser_main_win.cc": "chrome_browser_main_win.cc.158",
         "chrome/installer/mini_installer/chrome.release": "chrome.release.158"}


def applied(tmp_path):
    for rel, fix in FILES.items():
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(FIX / fix, tmp_path / rel)
    subprocess.run(["patch", "-p1", "--no-backup-if-mismatch", "-i", str(PATCH)], cwd=tmp_path, check=True,
                   capture_output=True)
    return {rel: (tmp_path / rel).read_text() for rel in FILES}


def test_patch_is_in_series():
    assert "update-launch.patch" in (ROOT / "patches" / "series").read_text().split()


def test_launches_updater_off_ui_thread_after_a_minute(tmp_path):
    cc = applied(tmp_path)["chrome/browser/chrome_browser_main_win.cc"]
    start = cc.index("void ChromeBrowserMainPartsWin::PostBrowserStart() {")
    body = cc[start:cc.index("\n}\n", start)]
    assert "base::ThreadPool::PostDelayedTask(" in body
    assert "base::MayBlock()" in body and "kTranduilUpdateFirstDelay" in body
    assert "&LaunchTranduilUpdater" in body


def test_updater_runs_hidden_and_detached(tmp_path):
    cc = applied(tmp_path)["chrome/browser/chrome_browser_main_win.cc"]
    fn = cc[cc.index("void LaunchTranduilUpdater() {"):]
    fn = fn[:fn.index("\n}\n")]
    for needed in ("base::DIR_MODULE", 'FILE_PATH_LITERAL("tranduil_update.exe")', 'AppendSwitch("check")',
                   "start_hidden = true", "force_breakaway_from_job_ = true", "base::LaunchProcess("):
        assert needed in fn, needed


def test_installer_ships_updater_beside_chrome_dll(tmp_path):
    rel = applied(tmp_path)["chrome/installer/mini_installer/chrome.release"]
    assert "tranduil_update.exe: %(VersionDir)s\\" in rel.splitlines()


def test_rechecks_every_few_hours(tmp_path):
    # Review I7: a browser left open for weeks must still update. The updater's own 24-hour clock
    # keeps real checks to once a day.
    cc = applied(tmp_path)["chrome/browser/chrome_browser_main_win.cc"]
    assert "constexpr base::TimeDelta kTranduilUpdateInterval = base::Hours(4);" in cc
    fn = cc[cc.index("void LaunchTranduilUpdater() {"):]
    fn = fn[:fn.index("\n}\n")]
    assert "base::BindOnce(&LaunchTranduilUpdater), kTranduilUpdateInterval);" in fn
