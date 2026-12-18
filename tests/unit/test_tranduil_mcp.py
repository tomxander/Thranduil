"""tranduil-mcp, the client a coding agent runs: run and screenshot, as search-mcp's (tool_run, tool_screenshot)."""
import importlib.machinery
import importlib.util
import json
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]


@pytest.fixture()
def mcp(monkeypatch):
    loader = importlib.machinery.SourceFileLoader("tranduil_mcp", str(ROOT / "tranduil-mcp"))
    spec = importlib.util.spec_from_loader("tranduil_mcp", loader)
    module = importlib.util.module_from_spec(spec)
    loader.exec_module(module)
    asked = []

    def ask(request, timeout=30.0):
        asked.append(request)
        verb = request["verb"]
        if verb == "open":
            return {"page": "p1", "url": request["url"], "own": True}
        if verb == "find":
            if request.get("text") == "Nowhere":
                raise module.Refusal("not_found", "Nothing says that")
            return {"element": "e7"}
        if verb == "controls":
            return {"page": request["page"], "text": "the page"}
        if verb == "see":
            return {"page": request["page"], "outline": "- button \"Go\" [e7]"}
        if verb == "shot":
            return {"png": "iVBOR", "width": 800, "height": 600, "blackedOut": 2, "page": request["page"]}
        return {"page": request.get("page"), "ok": True}

    monkeypatch.setattr(module.tranduil, "ask", ask)
    module.asked = asked
    return module


def test_run_does_steps_in_order_and_gives_back_only_what_it_read(mcp):
    said = mcp.tool_run({"steps": [
        {"open": "https://example.com"},
        {"click": "Sign in"},
        {"fill": {"e3": "Ada", "e4": True}},
        {"press": "Enter"},
        {"wait": "Welcome"},
        {"read": "page"},
    ]})
    assert said == {"page": "p1", "out": ["the page"]}
    verbs = [r["verb"] for r in mcp.asked]
    assert verbs == ["open", "find", "click", "type", "check", "press", "wait_for", "controls"]
    assert mcp.asked[1] == {"verb": "find", "page": "p1", "text": "Sign in"}
    assert mcp.asked[2]["element"] == "e7"
    assert mcp.asked[6]["text"] == "Welcome"


def test_run_names_elements_by_handle_words_or_css(mcp):
    mcp.tool_run({"page": "p2", "steps": [{"click": "e12"}, {"click": "css:#go"}]})
    assert mcp.asked[0] == {"verb": "click", "page": "p2", "element": "e12", "timeout": 10}
    assert mcp.asked[1] == {"verb": "find", "page": "p2", "css": "#go"}


def test_run_stops_at_the_first_step_that_fails_and_says_where(mcp):
    said = mcp.tool_run({"page": "p1", "steps": [{"read": "page"}, {"click": "Nowhere"}, {"read": "page"}]})
    assert said["error"]["code"] == "not_found"
    assert said["step"] == 1 and said["page"] == "p1" and said["out"] == ["the page"]
    # Where it went wrong, so the next call needs no look of its own.
    assert "outline" in said
    assert [r["verb"] for r in mcp.asked].count("controls") == 1


def test_run_refuses_what_it_cant_do(mcp):
    for args in ({}, {"steps": []}, {"steps": "open"}):
        with pytest.raises(mcp.Refusal):
            mcp.tool_run(args)
    for steps in ([{"open": "https://a"}] * 41, [{"jump": 1}], ["open"], [{"click": "Sign in"}]):
        said = mcp.tool_run({"steps": steps})
        assert said["error"]["code"] == "bad_request", steps
    assert mcp.asked == []


def test_screenshot_comes_back_as_a_picture(mcp):
    mcp.tranduil.page = "p1"
    answer = mcp.call("screenshot", {"width": 900})
    assert mcp.asked[-1] == {"verb": "shot", "page": "p1", "width": 900.0}
    image, text = answer["content"]
    assert image == {"type": "image", "data": "iVBOR", "mimeType": "image/png"}
    assert json.loads(text["text"])["blackedOut"] == 2


def test_run_and_screenshot_are_tools(mcp):
    names = [name for name, *_ in mcp.TOOLS]
    assert "run" in names and "screenshot" in names
    assert "Prefer run" in mcp.INSTRUCTIONS
