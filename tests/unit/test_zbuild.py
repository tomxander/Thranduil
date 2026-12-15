import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import zbuild  # noqa: E402


def tree(tmp_path):
    staging = tmp_path / "dist" / "tranduil"
    binary = tmp_path / "dist" / "bin"
    for rel in ("tranduil.exe", "updater.exe", "nss3.dll", "Microsoft.UI.Input.dll", "uninstall/helper.exe",
                "browser/omni.ja", "defaults/pref/channel-prefs.js"):
        (staging / rel).parent.mkdir(parents=True, exist_ok=True)
        (staging / rel).write_bytes(b"x")
    for rel in ("tranduil.exe", "updater.exe", "nss3.dll", "Microsoft.UI.Input.dll"):
        (binary / rel).parent.mkdir(parents=True, exist_ok=True)
        (binary / rel).write_bytes(b"x")
    return staging, binary


def test_shipped_binaries_are_the_exes_and_dlls(tmp_path):
    staging, _ = tree(tmp_path)
    names = sorted(p.relative_to(staging).as_posix() for p in zbuild.shipped_binaries(staging))
    assert names == ["Microsoft.UI.Input.dll", "nss3.dll", "tranduil.exe", "uninstall/helper.exe", "updater.exe"]


def test_only_unsigned_binaries_in_the_build_folder_are_signed(tmp_path):
    staging, binary = tree(tmp_path)
    signed_already = lambda p: p.name.startswith("Microsoft.")  # Microsoft's own runtime
    plan = zbuild.signing_plan(staging, binary, signed_already)
    assert sorted(p.name for p in plan.sign) == ["nss3.dll", "tranduil.exe", "updater.exe"]
    assert all(p.parent == binary for p in plan.sign)  # signed where the next package copies from
    assert [p.as_posix() for p in plan.made_by_packaging] == ["uninstall/helper.exe"]


def test_installer_name_follows_the_version(tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    (dist / "tranduil-1.26b-t1.en-US.win64.installer.exe").write_bytes(b"x")
    (dist / "tranduil-1.26b-t1.en-US.win64.zip").write_bytes(b"x")
    assert zbuild.installer(dist).name == "tranduil-1.26b-t1.en-US.win64.installer.exe"


def test_with_two_installers_the_one_just_packaged_is_picked(tmp_path):
    dist = tmp_path / "dist"
    dist.mkdir()
    for v in ("1.26b-t1", "1.26b-t2"):
        (dist / f"tranduil-{v}.en-US.win64.installer.exe").write_bytes(b"x")
    (dist / "package_name.txt").write_text("tranduil-1.26b-t2.en-US.win64")
    assert zbuild.installer(dist).name == "tranduil-1.26b-t2.en-US.win64.installer.exe"
    (dist / "package_name.txt").write_text("tranduil-1.26b-t1.en-US.win64.zip\n")  # as mach writes it
    assert zbuild.installer(dist).name == "tranduil-1.26b-t1.en-US.win64.installer.exe"
