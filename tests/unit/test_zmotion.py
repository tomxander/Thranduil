import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import zmotion  # noqa: E402


def test_springs_start_at_rest_and_settle():
    for response, damping in (zmotion.GLIDE, zmotion.SETTLE):
        assert zmotion.spring_progress(0, response, damping) == 0
        t = zmotion.settle_time(response, damping)
        assert abs(zmotion.spring_progress(t, response, damping) - 1) < 0.002


def test_settle_overshoots_a_little_and_glide_a_little_more():
    peak = lambda r, d: max(zmotion.spring_progress(i / 1000, r, d) for i in range(600))
    assert 1.002 < peak(*zmotion.SETTLE) < 1.01
    assert peak(*zmotion.SETTLE) < peak(*zmotion.GLIDE) < 1.02


def test_space_slide_is_most_of_the_way_in_a_tenth_and_there_in_a_fifth():
    # SpaceSwipe.swift: "most of the way in a tenth of a second, within a point of its place in a fifth".
    assert 1 - zmotion.space_left(0.1) > 0.9
    assert zmotion.space_left(0.2) < 0.01
    assert zmotion.space_left(0.05) < zmotion.space_left(0.0)  # under way at once (the kick)


def test_the_stylesheet_carries_exactly_these_curves():
    css = (ROOT / "zen" / "tranduil-look.css").read_text(encoding="utf-8")
    for line in zmotion.css_block().splitlines():
        assert line.strip() in css, line.strip()[:40]


def test_the_space_easing_in_zapply_is_this_one():
    zapply_src = (ROOT / "scripts" / "zapply.py").read_text(encoding="utf-8")
    assert zmotion.space_ease_js() in zapply_src
