import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))

import edits  # noqa: E402
from rebrand import FieldNotFound  # noqa: E402

FIX = Path(__file__).parent / "fixtures"


def fixture(name: str) -> str:
    return (FIX / name).read_text(encoding="utf-8")


def test_window_patch_is_last_in_series():
    assert (ROOT / "patches" / "series").read_text().split()[-1] == "window.patch"


# --- Task 1: tabs on the side by default -------------------------------------------------------

def test_tabs_are_on_the_side_by_default():
    text = fixture("tab_strip_prefs.cc.159")
    out = edits.window_vertical_default(text)
    assert "RegisterBooleanPref(prefs::kVerticalTabsEnabled, true);" in out
    assert "RegisterBooleanPref(prefs::kVerticalTabsEnabled, false);" not in out
    # Only the registered default changes: a profile that chose top tabs keeps its choice.
    assert len(out.splitlines()) == len(text.splitlines()) + 1  # one comment line
    for other in ("kVerticalTabsExpandOnHoverEnabled, true", "kVerticalTabsCollapsedState, false"):
        assert other in out


def test_vertical_default_fails_loudly_when_moved():
    with pytest.raises(FieldNotFound):
        edits.window_vertical_default("nothing here")


# --- Task 2: Ctrl+Shift+S switches side and top ------------------------------------------------

SIDE_TOP = ("{ui::VKEY_S, ui::EF_SHIFT_DOWN | ui::EF_PLATFORM_ACCELERATOR,\n"
            "     IDC_TOGGLE_VERTICAL_TABS},")


def test_ctrl_shift_s_switches_side_and_top():
    text = fixture("accelerator_table.cc.159")
    assert "VKEY_S, ui::EF_SHIFT_DOWN" not in text  # free in Chromium 159
    out = edits.window_side_top_key(text)
    assert out.count(SIDE_TOP) == 1
    fold = out.index("IDC_TOGGLE_VERTICAL_TABS_COLLAPSE},")
    assert fold < out.index(SIDE_TOP) < out.index("kDesktopOnlyAcceleratorMap") + 2000


def test_side_top_key_fails_loudly_when_moved():
    with pytest.raises(FieldNotFound):
        edits.window_side_top_key("nothing here")


# --- Task 4: the toolbar is the address field --------------------------------------------------

def test_one_field_hides_back_forward_reload_home():
    out = edits.window_one_field(fixture("toolbar_view.cc.159"))
    init = out[out.index("void ToolbarView::Init() {"):]
    init = init[:init.index("\n}\n")]
    after_layout = init[init.index("InitLayout();"):]
    for button in ("back_", "reload_"):
        assert f"if ({button}) {{\n    {button}->SetVisible(false);" in after_layout, button
    fwd = out[out.index("void ToolbarView::SetForwardButtonVisibility(bool visible) {"):]
    assert fwd.split("\n")[1].strip().startswith("visible = false;")
    home = out[out.index("void ToolbarView::OnShowHomeButtonChanged() {"):]
    home = home[:home.index("\n}\n")]
    assert "home_->SetVisible(false);" in home and "show_home_button_.GetValue()" not in home
    # Home is also hidden at start, whatever the pref says.
    assert "home_->SetVisible(false);" in init


def test_one_field_fails_loudly_when_moved():
    with pytest.raises(FieldNotFound):
        edits.window_one_field("nothing here")


# --- Task 5: back from a tab a link opened -----------------------------------------------------

def test_back_to_opener_is_on():
    out = edits.window_back_to_opener(fixture("tabs_features.cc.159"))
    assert "BASE_FEATURE(kBackToOpener, base::FEATURE_ENABLED_BY_DEFAULT);" in out
    assert "kBackToOpener, base::FEATURE_DISABLED_BY_DEFAULT" not in out


# --- Task 3: a pinned tab without an icon shows a letter ---------------------------------------

def monogram(url: str, title: str) -> str:
    """Python mirror of TranduilMonogram: the host without www., else the title; the first
    non-space character, uppercased."""
    from urllib.parse import urlsplit
    host = urlsplit(url).hostname or ""
    if host.startswith("www."):
        host = host[4:]
    source = host or title
    for ch in source:
        if not ch.isspace():
            return ch.upper()
    return ""


@pytest.mark.parametrize("url,title,letter", [
    ("https://www.example.com/", "Example", "E"),
    ("http://news.test:8080/", "", "N"),
    ("file:///C:/notes.txt", "notes.txt", "N"),
    ("chrome://settings", "Settings", "S"),
    ("data:text/html,x", "", ""),
    ("about:blank", "  quiet", "Q"),
])
def test_monogram_rules(url, title, letter):
    assert monogram(url, title) == letter


def test_monogram_cpp_follows_the_same_steps():
    out = edits.window_pin_letter_cc(fixture("tab_icon.cc.159"))
    fn = out[out.index("std::u16string TranduilMonogram("):]
    fn = fn[:fn.index("\n}\n")]
    steps = ["url.has_host()", '"www."', "source = host.empty() ? title", "IsUnicodeWhitespace",
             "base::i18n::ToUpper"]
    positions = [fn.index(s) for s in steps]
    assert positions == sorted(positions)


def test_pinned_tab_without_icon_paints_the_letter():
    out = edits.window_pin_letter_cc(fixture("tab_icon.cc.159"))
    setdata = out[out.index("void TabIcon::SetData(const tabs::TabData& data"):]
    setdata = setdata[:setdata.index("\n}\n")]
    assert "tranduil_monogram_ =" in setdata and "data.pinned" in setdata
    paint = out[out.index("void TabIcon::OnPaint(gfx::Canvas* canvas) {"):]
    paint = paint[:paint.index("\n}\n")]
    # Chromium's default globe is an image generator, built with a different overload than the one
    # GetNonDefaultFavicon() compares against, so that check calls every globe a real icon. A
    # site's own icon arrives as an image.
    assert "!tranduil_monogram_.empty() &&" in paint
    assert "(favicon_.IsEmpty() || favicon_.IsImageGenerator())" in paint
    assert "GetNonDefaultFavicon()" not in paint
    # A crashed tab shows the sad-tab icon, never its letter: checked in the letter's own condition.
    cond = paint[paint.index("!tranduil_monogram_.empty()"):paint.index("PaintTranduilMonogram(canvas")]
    assert "!should_display_crashed_favicon_" in cond
    assert "PaintTranduilMonogram(canvas, icon_bounds);" in paint
    assert paint.index("PaintTranduilMonogram") < paint.index("MaybePaintFavicon")
    assert "void TabIcon::PaintTranduilMonogram(gfx::Canvas* canvas" in out


def test_tab_icon_header_declares_the_letter():
    out = edits.window_pin_letter_h(fixture("tab_icon.h.159"))
    assert "std::u16string tranduil_monogram_;" in out
    assert "void PaintTranduilMonogram(gfx::Canvas* canvas, const gfx::Rect& bounds);" in out


def test_pin_letter_fails_loudly_when_moved():
    with pytest.raises(FieldNotFound):
        edits.window_pin_letter_cc("nothing here")
