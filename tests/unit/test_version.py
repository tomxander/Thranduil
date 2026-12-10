import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import version  # noqa: E402

CHROME_VERSION = "MAJOR=158\nMINOR=0\nBUILD=8127\nPATCH=107\n"


def test_tranduil_version_examples():
    assert version.tranduil_version("158.0.8127.107", 1) == "158.0.8127.10701"
    assert version.tranduil_version("159.0.8154.58", 1) == "159.0.8154.5801"
    assert version.tranduil_version("159.0.8154.58", 12) == "159.0.8154.5812"


@pytest.mark.parametrize("rev", [0, 100, -1])
def test_rev_bounds(rev):
    with pytest.raises(ValueError):
        version.tranduil_version("159.0.8154.58", rev)


def test_upstream_needs_four_parts():
    with pytest.raises(ValueError):
        version.tranduil_version("159.0.8154", 1)


def test_newer_after_upstream_bump():
    assert version.as_tuple("158.0.8127.10701") < version.as_tuple("159.0.8154.5801")


def test_newer_rev_same_upstream():
    assert version.as_tuple("159.0.8154.5801") < version.as_tuple("159.0.8154.5802")


def test_upstream_patch_bump_beats_any_rev():
    assert version.as_tuple("159.0.8154.5899") < version.as_tuple("159.0.8154.5901")


def test_version_patch_applies(tmp_path):
    import subprocess
    f = tmp_path / "chrome" / "VERSION"
    f.parent.mkdir()
    f.write_text(CHROME_VERSION, newline="\n")
    (tmp_path / "v.patch").write_text(version.version_patch("158.0.8127.107", 3), newline="\n")
    subprocess.run(["patch", "-p1", "-i", "v.patch"], cwd=tmp_path, check=True, capture_output=True)
    assert f.read_text() == "MAJOR=158\nMINOR=0\nBUILD=8127\nPATCH=10703\n"


def test_version_patch_touches_only_patch_line():
    p = version.version_patch("159.0.8154.58", 1)
    assert "-PATCH=58\n" in p and "+PATCH=5801\n" in p
    assert sum(1 for ln in p.splitlines() if ln.startswith(("+", "-")) and not ln.startswith(("+++", "---"))) == 2
