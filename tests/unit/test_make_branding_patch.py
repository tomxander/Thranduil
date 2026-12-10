import json
import shutil
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import make_branding_patch  # noqa: E402

FIX = Path(__file__).parent / "fixtures"
FILES = {
    "chrome/app/chromium_strings.grd": "chromium_strings.grd.158",
    "chrome/app/settings_chromium_strings.grdp": "settings_chromium_strings.grdp.158",
    "chrome/app/theme/chromium/BRANDING": "BRANDING.158",
    "chrome/install_static/chromium_install_modes.h": "chromium_install_modes.h.158",
}


@pytest.fixture
def tree(tmp_path):
    src = tmp_path / "src"
    for rel, fix in FILES.items():
        (src / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(FIX / fix, src / rel)
    return src


def test_patch_applies_and_rebrands(tree, tmp_path):
    patch = make_branding_patch.make_patch(tree, json.loads((ROOT / "branding" / "install_modes.json").read_text()))
    assert set(make_branding_patch.FILES) == set(FILES)
    (tmp_path / "b.patch").write_text(patch, encoding="utf-8", newline="\n")
    subprocess.run(["git", "apply", "-p1", str(tmp_path / "b.patch")], cwd=tree, check=True)
    assert "PRODUCT_FULLNAME=Tranduil" in (tree / "chrome/app/theme/chromium/BRANDING").read_text()
    assert 'kProductPathName[] = L"Tranduil"' in (tree / "chrome/install_static/chromium_install_modes.h").read_text()


def test_patch_does_not_modify_tree(tree):
    before = (tree / "chrome/app/theme/chromium/BRANDING").read_text()
    make_branding_patch.make_patch(tree, json.loads((ROOT / "branding" / "install_modes.json").read_text()))
    assert (tree / "chrome/app/theme/chromium/BRANDING").read_text() == before


def test_missing_file_errors(tree):
    (tree / "chrome/app/theme/chromium/BRANDING").unlink()
    with pytest.raises(FileNotFoundError, match="BRANDING"):
        make_branding_patch.make_patch(tree, {})
