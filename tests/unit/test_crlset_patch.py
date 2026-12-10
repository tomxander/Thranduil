import shutil
import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
FIX = Path(__file__).parent / "fixtures"
PATCH = ROOT / "patches" / "tranduil" / "crlset.patch"
REL = "chrome/browser/component_updater/registration.cc"
CHECKER = "components/update_client/update_checker.cc"


def patched_tree(tmp_path):
    for rel, fix in ((REL, "registration.cc.158-ucw"), (CHECKER, "update_checker.cc.158-ucw")):
        (tmp_path / rel).parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(FIX / fix, tmp_path / rel)
    subprocess.run(["patch", "-p1", "--no-backup-if-mismatch", "-i", str(PATCH)], cwd=tmp_path, check=True,
                   capture_output=True)
    return tmp_path


def apply(tmp_path):
    return (patched_tree(tmp_path) / REL).read_text()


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


# --- update_checker.cc: ungoogled-chromium blocks every update check (review C1) ----------

# Chromium derives a component's ID from the first 16 bytes of its key hash, one letter a-p per
# nibble. These are kCrlSetPublicKeySHA256's first 16 bytes (crl_set_component_installer.cc).
CRLSET_HASH16 = bytes([0x75, 0xda, 0xf8, 0xcb, 0x77, 0x68, 0x40, 0x33,
                       0x65, 0x4c, 0x97, 0xe5, 0xc5, 0x1b, 0xcd, 0x81])
CRLSET_ID = "".join("abcdefghijklmnop"[n] for b in CRLSET_HASH16 for n in (b >> 4, b & 15))


def apply_checker(tmp_path):
    return (patched_tree(tmp_path) / CHECKER).read_text()


def checker_body(text):
    start = text.index("void UpdateCheckerImpl::CheckForUpdates(")
    return text[start:text.index("\n}\n", start)]


def test_crlset_id():
    assert CRLSET_ID == "hfnkpimlhhgieaddgfemjhofmfblmnib"


def test_update_check_allows_only_crlset(tmp_path):
    text = apply_checker(tmp_path)
    body = checker_body(text)
    assert "  return;\n  DCHECK_CALLED_ON_VALID_SEQUENCE" not in body, "ungoogled's unconditional block is still there"
    assert "if (!TranduilOnlyCrlSet(context->components_to_check_for_updates)) {\n    return;\n  }" in body
    assert f'"{CRLSET_ID}"' in text


def test_allowlist_rejects_empty_and_mixed(tmp_path):
    text = apply_checker(tmp_path)
    fn = text[text.index("bool TranduilOnlyCrlSet("):]
    fn = fn[:fn.index("\n}\n")]
    assert "if (ids.empty()) {\n    return false;\n  }" in fn
    assert "if (id != kTranduilCrlSetId) {\n      return false;\n    }" in fn
