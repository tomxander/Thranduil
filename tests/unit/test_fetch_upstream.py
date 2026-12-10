import subprocess
import sys
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))

import fetch_upstream  # noqa: E402


def git(cwd, *args):
    return subprocess.run(["git", *args], cwd=cwd, check=True, capture_output=True, text=True).stdout.strip()


@pytest.fixture
def origin(tmp_path):
    repo = tmp_path / "origin"
    repo.mkdir()
    git(repo, "init", "-q", "-b", "main")
    git(repo, "config", "user.email", "t@example.invalid")
    git(repo, "config", "user.name", "t")
    (repo / "a.txt").write_text("one")
    git(repo, "add", ".")
    git(repo, "commit", "-q", "-m", "one")
    git(repo, "tag", "v1")
    (repo / "a.txt").write_text("two")
    git(repo, "commit", "-qam", "two")
    git(repo, "tag", "v2")
    return repo


def write_pin(path, url, tag, commit):
    path.write_text(f"url={url}\ntag={tag}\ncommit={commit}\n")
    return path


def test_read_pin(tmp_path):
    p = write_pin(tmp_path / "ucw.pin", "https://x/y.git", "158.0.8127.107-1.1", "1beacf7")
    pin = fetch_upstream.read_pin(p)
    assert (pin.url, pin.tag, pin.commit) == ("https://x/y.git", "158.0.8127.107-1.1", "1beacf7")


def test_read_pin_missing_key_errors(tmp_path):
    p = tmp_path / "ucw.pin"
    p.write_text("url=u\ntag=t\n")
    with pytest.raises(ValueError, match="commit"):
        fetch_upstream.read_pin(p)


def test_fetch_clones_tag_and_verifies(origin, tmp_path):
    commit = git(origin, "rev-parse", "v1")
    pin = fetch_upstream.Pin(url=origin.as_uri(), tag="v1", commit=commit)
    dest = tmp_path / "ucw"
    fetch_upstream.fetch(pin, dest)
    assert (dest / "a.txt").read_text() == "one"
    assert git(dest, "rev-parse", "HEAD") == commit


def test_fetch_is_noop_when_already_at_commit(origin, tmp_path):
    commit = git(origin, "rev-parse", "v1")
    pin = fetch_upstream.Pin(url=origin.as_uri(), tag="v1", commit=commit)
    dest = tmp_path / "ucw"
    fetch_upstream.fetch(pin, dest)
    (dest / "marker").write_text("kept")
    fetch_upstream.fetch(pin, dest)
    assert (dest / "marker").exists()


def test_fetch_moves_to_new_pin(origin, tmp_path):
    dest = tmp_path / "ucw"
    fetch_upstream.fetch(fetch_upstream.Pin(origin.as_uri(), "v1", git(origin, "rev-parse", "v1")), dest)
    v2 = git(origin, "rev-parse", "v2")
    fetch_upstream.fetch(fetch_upstream.Pin(origin.as_uri(), "v2", v2), dest)
    assert git(dest, "rev-parse", "HEAD") == v2


def test_fetch_rejects_commit_mismatch(origin, tmp_path):
    wrong = git(origin, "rev-parse", "v2")
    pin = fetch_upstream.Pin(url=origin.as_uri(), tag="v1", commit=wrong)
    dest = tmp_path / "ucw"
    with pytest.raises(fetch_upstream.PinMismatch):
        fetch_upstream.fetch(pin, dest)
    assert not dest.exists()
