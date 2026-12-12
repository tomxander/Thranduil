"""fetch_googlesource retries googlesource's rate-limit answers and nothing else."""
import base64
import io
import sys
import urllib.error
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parents[2] / "scripts"))
import pristine  # noqa: E402


class Resp(io.BytesIO):
    def __enter__(self):
        return self

    def __exit__(self, *exc):
        return False


def http_error(code):
    return urllib.error.HTTPError("https://x", code, "err", {}, io.BytesIO())


@pytest.fixture
def fake(monkeypatch, tmp_path):
    monkeypatch.setattr(pristine, "CACHE", tmp_path)
    slept = []
    monkeypatch.setattr(pristine, "_sleep", slept.append)
    answers = []

    def urlopen(url, timeout):
        a = answers.pop(0)
        if isinstance(a, Exception):
            raise a
        return Resp(base64.b64encode(a.encode()))

    monkeypatch.setattr(pristine.urllib.request, "urlopen", urlopen)
    return answers, slept


def test_retries_503_and_429_then_succeeds(fake):
    answers, slept = fake
    answers.extend([http_error(503), http_error(429), "body"])
    assert pristine.fetch_googlesource("159.0.8154.58", "a/b.cc") == "body"
    assert len(slept) == 2 and slept[0] < slept[1]


def test_does_not_retry_404(fake):
    answers, slept = fake
    answers.extend([http_error(404), "never"])
    with pytest.raises(urllib.error.HTTPError):
        pristine.fetch_googlesource("159.0.8154.58", "a/b.cc")
    assert slept == []


def test_gives_up_after_the_last_attempt(fake):
    answers, slept = fake
    answers.extend([http_error(503)] * pristine.ATTEMPTS)
    with pytest.raises(urllib.error.HTTPError):
        pristine.fetch_googlesource("159.0.8154.58", "a/b.cc")
    assert len(slept) == pristine.ATTEMPTS - 1
