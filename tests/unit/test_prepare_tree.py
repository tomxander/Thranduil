import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import prepare_tree  # noqa: E402


@pytest.fixture
def upstream(tmp_path):
    up = tmp_path / "ucw"
    (up / "patches" / "ungoogled-chromium" / "windows").mkdir(parents=True)
    (up / "patches" / "series").write_text("a.patch\nb.patch\n")
    (up / "build.py").write_text("# upstream build\n")
    (up / "domain_substitution.list").write_text("chrome/foo.cc\ncomponents/component_updater/component_updater_url_constants.cc\n")
    return up


@pytest.fixture
def ours(tmp_path):
    o = tmp_path / "patches"
    (o / "tranduil").mkdir(parents=True)
    (o / "series").write_text("x.patch\n")
    (o / "tranduil" / "x.patch").write_text("--- a\n+++ b\n")
    return o


def test_appends_our_series_after_upstream(upstream, ours, tmp_path):
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work")
    assert (out / "patches" / "series").read_text() == "a.patch\nb.patch\ntranduil/x.patch\n"


def test_copies_patch_files(upstream, ours, tmp_path):
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work")
    assert (out / "patches" / "tranduil" / "x.patch").read_text() == "--- a\n+++ b\n"
    assert (out / "build.py").exists()


def test_keeps_download_cache(upstream, ours, tmp_path):
    work = tmp_path / "work"
    out = prepare_tree.prepare(upstream, ours, work)
    cache = out / "build" / "download_cache" / "chromium.tar.xz"
    cache.parent.mkdir(parents=True)
    cache.write_text("big")
    prepare_tree.prepare(upstream, ours, work)
    assert cache.read_text() == "big"


def test_rerun_is_idempotent(upstream, ours, tmp_path):
    work = tmp_path / "work"
    prepare_tree.prepare(upstream, ours, work)
    out = prepare_tree.prepare(upstream, ours, work)
    assert (out / "patches" / "series").read_text().count("tranduil/x.patch") == 1


def test_missing_patch_file_errors(upstream, ours, tmp_path):
    (ours / "series").write_text("x.patch\nmissing.patch\n")
    with pytest.raises(FileNotFoundError, match="missing.patch"):
        prepare_tree.prepare(upstream, ours, tmp_path / "work")


def test_empty_series_leaves_upstream_series(upstream, ours, tmp_path):
    (ours / "series").write_text("")
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work")
    assert (out / "patches" / "series").read_text() == "a.patch\nb.patch\n"


def test_drop_removes_patch_from_series(upstream, ours, tmp_path, monkeypatch):
    monkeypatch.setattr(prepare_tree, "DROPPABLE", {"x.patch"})
    (ours / "tranduil" / "y.patch").write_text("y")
    (ours / "series").write_text("x.patch\ny.patch\n")
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work", drop=["x.patch"])
    assert (out / "patches" / "series").read_text() == "a.patch\nb.patch\ntranduil/y.patch\n"


def test_drop_unknown_patch_errors(upstream, ours, tmp_path):
    with pytest.raises(ValueError, match="nope.patch"):
        prepare_tree.prepare(upstream, ours, tmp_path / "work", drop=["nope.patch"])


DOMSUB_EXCLUDED = "components/component_updater/component_updater_url_constants.cc"


def test_excludes_component_updater_from_domsub(upstream, ours, tmp_path):
    (ours / "tranduil" / "crlset.patch").write_text("c")
    (ours / "series").write_text("crlset.patch\n")
    (upstream / "ungoogled-chromium").mkdir()
    (upstream / "ungoogled-chromium" / "domain_substitution.list").write_text(f"a.cc\n{DOMSUB_EXCLUDED}\nb.cc\n")
    (upstream / "domain_substitution.list").write_text(f"a.cc\n{DOMSUB_EXCLUDED}\n")
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work")
    assert (out / "ungoogled-chromium" / "domain_substitution.list").read_text() == "a.cc\nb.cc\n"
    assert (out / "domain_substitution.list").read_text() == "a.cc\n"


def test_domsub_exclusion_errors_if_upstream_stops_listing_it(upstream, ours, tmp_path):
    (ours / "tranduil" / "crlset.patch").write_text("c")
    (ours / "series").write_text("crlset.patch\n")
    (upstream / "domain_substitution.list").write_text("a.cc\n")
    with pytest.raises(ValueError, match="component_updater_url_constants"):
        prepare_tree.prepare(upstream, ours, tmp_path / "work")


def test_dropping_crlset_keeps_domsub(upstream, ours, tmp_path):
    assert "crlset.patch" in prepare_tree.DROPPABLE
    (ours / "tranduil" / "crlset.patch").write_text("c")
    (ours / "series").write_text("x.patch\ncrlset.patch\n")
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work", drop=["crlset.patch"])
    assert DOMSUB_EXCLUDED in (out / "domain_substitution.list").read_text()


def test_rev_adds_version_patch_last(upstream, ours, tmp_path):
    (upstream / "ungoogled-chromium").mkdir(exist_ok=True)
    (upstream / "ungoogled-chromium" / "chromium_version.txt").write_text("158.0.8127.107\n")
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work", rev=2)
    series = (out / "patches" / "series").read_text().splitlines()
    assert series[-1] == "tranduil/version.patch"
    assert "+PATCH=10702" in (out / "patches" / "tranduil" / "version.patch").read_text()


def test_no_rev_no_version_patch(upstream, ours, tmp_path):
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work")
    assert "version.patch" not in (out / "patches" / "series").read_text()


def test_refuses_to_drop_essential_patch(upstream, ours, tmp_path):
    # Review I4: without update-launch.patch installed copies never update; without branding.patch
    # the build installs over the user's Chromium.
    (ours / "tranduil" / "update-launch.patch").write_text("u")
    (ours / "series").write_text("x.patch\nupdate-launch.patch\n")
    with pytest.raises(ValueError, match="can't be dropped"):
        prepare_tree.prepare(upstream, ours, tmp_path / "work", drop=["update-launch.patch"])


def test_only_crlset_is_droppable():
    assert prepare_tree.DROPPABLE == {"crlset.patch"}


def test_does_not_copy_git_metadata(upstream, ours, tmp_path):
    # git's pack files are read-only, so copying .git over an earlier copy fails on Windows
    # (and the build never needs it).
    (upstream / ".git" / "objects").mkdir(parents=True)
    pack = upstream / ".git" / "objects" / "pack.idx"
    pack.write_text("x")
    pack.chmod(0o444)
    work = tmp_path / "work"
    prepare_tree.prepare(upstream, ours, work)
    prepare_tree.prepare(upstream, ours, work)  # a second run must not trip over read-only files
    assert not (work / "ucw" / ".git").exists()
