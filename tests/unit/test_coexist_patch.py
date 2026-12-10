"""Review I1: Tranduil must not register or delete registry keys that Chromium and Chrome share."""
import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIX = Path(__file__).parent / "fixtures"
PATCH = ROOT / "patches" / "tranduil" / "coexist.patch"
SHELL = "chrome/installer/util/shell_util.cc"
UNINSTALL = "chrome/installer/setup/uninstall.cc"


def patched(tmp_path):
    for rel, fix in ((SHELL, "shell_util.cc.158"), (UNINSTALL, "uninstall.cc.158")):
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(FIX / fix, tmp_path / rel)
    rlz = FIX / "ucw-mini" / "patches" / "ungoogled-chromium" / "windows" / "windows-disable-rlz.patch"
    subprocess.run(["patch", "-p1", "-i", str(rlz)], cwd=tmp_path, check=True, capture_output=True)
    subprocess.run(["patch", "-p1", "-i", str(PATCH)], cwd=tmp_path, check=True, capture_output=True)
    return (tmp_path / SHELL).read_text(), (tmp_path / UNINSTALL).read_text()


def fn(text, signature):
    start = text.index(signature)
    return text[start:text.index("\n}\n", start)]


def test_patch_is_in_series():
    assert "coexist.patch" in (ROOT / "patches" / "series").read_text().split()


def test_app_paths_not_registered(tmp_path):
    shell, _ = patched(tmp_path)
    body = fn(shell, "void GetChromeAppRegistrationEntries(")
    assert "kAppPathsRegistryKey" not in body


def test_shared_keys_not_deleted_on_uninstall(tmp_path):
    _, uninstall = patched(tmp_path)
    assert "app_key.append(installer::kChromeExe);" not in uninstall
    assert "app_path_key.append(installer::kChromeExe);" not in uninstall
