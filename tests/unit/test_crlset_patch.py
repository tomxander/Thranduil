import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIX = Path(__file__).parent / "fixtures"
PATCH = ROOT / "patches" / "tranduil" / "crlset.patch"
REL = "chrome/browser/component_updater/registration.cc"


def apply(tmp_path):
    f = tmp_path / REL
    f.parent.mkdir(parents=True)
    shutil.copyfile(FIX / "registration.cc.158-ucw", f)
    subprocess.run(["patch", "-p1", "--no-backup-if-mismatch", "-i", str(PATCH)], cwd=tmp_path, check=True,
                   capture_output=True)
    return f.read_text()


def body(text):
    start = text.index("void RegisterComponentsForUpdate() {") + len("void RegisterComponentsForUpdate() {")
    return text[start:text.index("\n}\n", start)]


def test_patch_is_in_series():
    assert "crlset.patch" in (ROOT / "patches" / "series").read_text().split()


def test_crlset_registered_first_and_only(tmp_path):
    b = body(apply(tmp_path))
    first_register = b.index("Register")
    assert b[first_register:].startswith("RegisterCRLSetComponent(cus);"), b[:300]
    guard = b.index("if (TranduilCrlSetOnly()) {")
    assert guard < first_register < b.index("return;", guard)


def test_guard_is_a_function_not_a_constant(tmp_path):
    text = apply(tmp_path)
    # a call, so clang's -Wunreachable-code doesn't flag Chromium's remaining registrations
    assert "bool TranduilCrlSetOnly() {" in text
