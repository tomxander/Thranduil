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
    (up / "domain_substitution.list").write_text("chrome/foo.cc\ncomponents/component_updater/configurator_impl.cc\n")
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


def test_drop_removes_patch_from_series(upstream, ours, tmp_path):
    (ours / "tranduil" / "y.patch").write_text("y")
    (ours / "series").write_text("x.patch\ny.patch\n")
    out = prepare_tree.prepare(upstream, ours, tmp_path / "work", drop=["x.patch"])
    assert (out / "patches" / "series").read_text() == "a.patch\nb.patch\ntranduil/y.patch\n"


def test_drop_unknown_patch_errors(upstream, ours, tmp_path):
    with pytest.raises(ValueError, match="nope.patch"):
        prepare_tree.prepare(upstream, ours, tmp_path / "work", drop=["nope.patch"])
