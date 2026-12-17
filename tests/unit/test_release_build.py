"""Release builds are Zen's official, optimised builds, in an objdir of their own (17 Dec 2026)."""
import importlib
import re
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
SHELL = ROOT / "scripts" / "zen-shell"
sys.path.insert(0, str(ROOT / "scripts"))

import workdir  # noqa: E402
import zbuild  # noqa: E402
import zrelease  # noqa: E402


def shell(name: str) -> str:
    return (SHELL / name).read_text(encoding="utf-8")


def test_release_objdir_follows_tranduil_release(monkeypatch):
    monkeypatch.setenv("TRANDUIL_RELEASE", "1")
    w = importlib.reload(workdir)
    try:
        assert w.OBJ.name == "obj-release"
        assert w.BIN == w.OBJ / "dist" / "bin"
    finally:
        monkeypatch.delenv("TRANDUIL_RELEASE")
        importlib.reload(workdir)
    assert workdir.OBJ.name == "obj-x86_64-pc-windows-msvc"  # dev builds, zshot and the probes by default


def test_obj_names_both_objdirs():
    assert workdir.obj(release=True) == workdir.ZEN / "engine" / "obj-release"
    assert workdir.obj(release=False) == workdir.ZEN / "engine" / "obj-x86_64-pc-windows-msvc"


def test_release_mozconfig_turns_on_zens_release_block_in_its_own_objdir():
    text = shell("mozconfig-release")
    lines = [l.strip() for l in text.splitlines() if l.strip() and not l.lstrip().startswith("#")]
    source = lines.index('. "$topsrcdir/mozconfig"')
    assert lines.index("ZEN_RELEASE=1") < source and lines.index("export ZEN_RELEASE") < source
    assert "mk_add_options MOZ_OBJDIR=@TOPSRCDIR@/obj-release" in lines[source:]


@pytest.mark.parametrize("name", ["zen-rebrand.sh", "zen-package.sh", "zen-mar.sh"])
def test_release_stages_use_the_release_mozconfig_when_asked(name):
    text = shell(name)
    assert 'if [ "$TRANDUIL_RELEASE" = 1 ]' in text
    assert 'MOZCONFIG=$(cygpath -m "$W/mozconfig-release")' in text


@pytest.mark.parametrize("name", ["zen-package.sh", "zen-mar.sh"])
def test_packaging_reads_the_objdir_it_was_given(name):
    text = shell(name)
    assert "obj-x86_64-pc-windows-msvc/" not in text.replace('OBJ=obj-x86_64-pc-windows-msvc', "")
    assert "$OBJ/dist" in text


@pytest.mark.parametrize("name", ["zen-ui.sh", "zen-prefs.sh", "zen-build.sh"])
def test_quick_dev_rebuilds_stay_developer_builds(name):
    text = shell(name)
    assert "mozconfig-release" not in text and "ZEN_RELEASE" not in text


def test_zbuild_stages_are_release_builds_unless_dev(monkeypatch):
    seen = []
    monkeypatch.setattr(zbuild, "run_stage", lambda script, release: seen.append((script, release)))
    assert zbuild.main(["build"]) == 0
    assert zbuild.main(["package"]) == 0
    assert zbuild.main(["build", "--dev"]) == 0
    assert seen == [("zen-rebrand", True), ("zen-package", True), ("zen-rebrand", False)]


def test_run_stage_hands_the_choice_to_the_shell(monkeypatch, tmp_path):
    envs = []
    monkeypatch.setattr(zbuild, "SHELL_SCRIPTS", tmp_path)
    monkeypatch.setattr(zbuild.subprocess, "run",
                        lambda *a, **kw: envs.append(kw["env"]["TRANDUIL_RELEASE"]) or type("R", (), {"returncode": 0}))
    zbuild.run_stage("zen-package", True)
    zbuild.run_stage("zen-package", False)
    assert envs == ["1", "0"]


def test_sign_works_on_the_objdir_of_the_build(monkeypatch, tmp_path):
    used = []
    monkeypatch.setattr(zbuild, "signing_plan", lambda staging, bin_dir, check: used.append((staging, bin_dir))
                        or zbuild.SigningPlan([], []))
    monkeypatch.setattr(zbuild.signer, "sign", lambda paths, kind: None)
    monkeypatch.setattr(zbuild, "run_stage", lambda script, release: None)
    monkeypatch.setattr(zbuild, "installer", lambda dist: dist / "x.installer.exe")
    zbuild.sign(release=True)
    rel = workdir.obj(True) / "dist"
    assert used == [(rel / "tranduil", rel / "bin")]


def write_autoconf(obj: Path, official: bool) -> None:
    (obj / "config").mkdir(parents=True)
    body = "MOZ_OPTIMIZE = 1\n" + ("MOZILLA_OFFICIAL = 1\n" if official else "")
    (obj / "config" / "autoconf.mk").write_text(body, encoding="utf-8")


def test_official_is_read_from_the_build_config(tmp_path):
    write_autoconf(tmp_path / "rel", official=True)
    write_autoconf(tmp_path / "dev", official=False)
    assert zrelease.is_official(tmp_path / "rel")
    assert not zrelease.is_official(tmp_path / "dev")
    assert not zrelease.is_official(tmp_path / "missing")


def test_a_developer_build_is_never_released(monkeypatch, tmp_path):
    write_autoconf(tmp_path / "obj", official=False)
    monkeypatch.setattr(zrelease, "OBJ", tmp_path / "obj")
    ran = []
    monkeypatch.setattr(zrelease.subprocess, "run", lambda *a, **kw: ran.append(a))
    with pytest.raises(zrelease.NotOfficial):
        zrelease.make("1.26b-t3", "https://example.test/u", tmp_path / "out")
    assert ran == [] and not (tmp_path / "out").exists()


def test_zrelease_uses_the_release_objdir():
    assert zrelease.OBJ == workdir.obj(release=True)
    assert zrelease.MAR == workdir.obj(release=True) / "dist" / "host" / "bin" / "mar.exe"
    assert re.search(r"TRANDUIL_RELEASE.*1", Path(zrelease.__file__).read_text(encoding="utf-8"))


def test_an_official_build_keeps_the_dev_builds_behaviour():
    import zapply
    Locked = zapply.Locked
    # Official builds upload Glean pings for real (gkrust-features.mozbuild: glean_disable_upload
    # only when not official); the usage-reporting ping follows this pref, not health report's.
    assert zapply.PREFS["datareporting.usage.uploadEnabled"] == Locked(False)
    # zen.js turns these on only when MOZILLA_OFFICIAL: Zen's start-up fade, and OS-level
    # "pin to taskbar" / "set as default" prompts that ASRouter may trigger by itself.
    assert zapply.PREFS["zen.watermark.enabled"] is False
    assert zapply.PREFS["browser.bypassAutoTriggerActions"] is True
