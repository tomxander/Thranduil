import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import lift_search  # noqa: E402


def test_unescapes_swift_escapes():
    assert lift_search.unescape(r'a\\b \"q\" \n\t') == 'a\\b "q" \n\t'


def test_unescapes_unicode_and_quote():
    assert lift_search.unescape(r"\u{41}\'x") == "A'x"


def test_fills_known_interpolations():
    text = r"if (\(hostList(hosts)).indexOf(h) < 0) return;"
    out = lift_search.fill(text, {r"\(hostList(hosts))": '["youtube.com"]'})
    assert out == 'if (["youtube.com"].indexOf(h) < 0) return;'


def test_refuses_unfilled_interpolation():
    with pytest.raises(ValueError, match=r"unfilled interpolation .*hostList"):
        lift_search.fill(r"x = \(hostList(hosts));", {})


def test_fill_before_unescape_keeps_escaped_backslashes():
    # In Swift source, \\( is a literal backslash then "(", not an interpolation.
    out = lift_search.lift_text("a = '\\\\(x)';\n", {})
    assert out == "a = '\\(x)';\n"


def test_dedent_removes_common_indent():
    out = lift_search.lift_text("        (function () {\n          go();\n        })();\n", {})
    assert out == "(function () {\n  go();\n})();\n"


def test_lift_lines(tmp_path):
    swift = tmp_path / "A.swift"
    swift.write_text('let s = """\n    var a = \\(n);\n    """\n', encoding="utf-8")
    assert lift_search.lift_lines(swift, 2, 2, {r"\(n)": "1"}) == "var a = 1;\n"


def test_render_applies_replacements_and_refuses_missing_ones(tmp_path):
    src = tmp_path / "Sources" / "Search"
    src.mkdir(parents=True)
    (src / "A.swift").write_text('let s = """\n    post(1); post(2);\n    """\n', encoding="utf-8")
    lift = lift_search.Lift("x.js", "A.swift", 2, 2, replace=[("post(", "send(")])
    assert lift_search.render(lift, tmp_path).endswith("send(1); send(2);\n")
    bad = lift_search.Lift("x.js", "A.swift", 2, 2, replace=[("nothere(", "x(")])
    with pytest.raises(ValueError, match="not found"):
        lift_search.render(bad, tmp_path)


def test_committed_lifts_are_current():
    if not (lift_search.SEARCH_SRC / lift_search.SOURCES).is_dir():
        pytest.skip("needs the Search checkout at SEARCH_SRC")
    assert lift_search.main(["--check"]) == 0


def test_concat_strings_joins_literals_and_named_values():
    swift = [
        '    static let sheet = [\n',
        '        // a comment with "quotes"\n',
        '        ":root{a:1}",\n',
        '        "x{" + dark + "}",\n',
        '        "q{content:\\"z\\"}",\n',
        '    ].joined()\n',
    ]
    assert lift_search.concat_strings(swift, {"dark": "b:2"}) == ':root{a:1}x{b:2}q{content:"z"}'


def test_concat_strings_refuses_unknown_names():
    with pytest.raises(ValueError, match="unknown name light"):
        lift_search.concat_strings(['  "a" + light\n'], {})


def test_raw_lift_keeps_backslashes(tmp_path):
    src = tmp_path / "Sources" / "Search"
    src.mkdir(parents=True)
    (src / "A.swift").write_text('let s = #"""\n    a = /\\d+/.test(x) ? "\\n" : 1;\n    """#\n', encoding="utf-8")
    lift = lift_search.Lift("x.js", "A.swift", 2, 2, raw=True)
    assert lift_search.render(lift, tmp_path).endswith('a = /\\d+/.test(x) ? "\\n" : 1;\n')
