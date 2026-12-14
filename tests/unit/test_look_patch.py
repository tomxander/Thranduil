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


def flat(text: str) -> str:
    """The text with // comments removed and whitespace collapsed, for matching code, not layout."""
    import re
    return " ".join(re.sub(r"//[^\n]*", "", text).split())


def body(text: str, start: str) -> str:
    out = text[text.index(start):]
    return out[:out.index("\n}\n")]


def test_look_patch_is_last_in_series():
    assert (ROOT / "patches" / "series").read_text().split()[-1] == "look.patch"


# --- Task 1: the page as a card ----------------------------------------------------------------

LAYOUT = "browser_view_tabbed_layout_impl.cc.159"


def test_vertical_tabs_turn_the_card_on():
    out = edits.look_card_layout(fixture(LAYOUT))
    fn = body(out, "BrowserViewTabbedLayoutImpl::CalculateSeparatorInfo() const {")
    normal = fn[fn.index("case WindowState::kMaximized: {"):fn.index("case WindowState::kFullscreen:")]
    clause = normal[normal.index("TabStripType::kVertical"):]
    for line in ("info.shadow_box = true;", "info.multi_contents_separator = false;",
                 "info.side_panel_top_padding = true;"):
        assert line in clause, line
    # Full screen keeps upstream's rules: no card.
    full = fn[fn.index("case WindowState::kFullscreen:"):]
    assert "kVertical" not in full


def test_card_inset_is_8_and_replaces_the_side_panel_padding():
    out = edits.look_card_layout(fixture(LAYOUT))
    assert "constexpr int kTranduilCardInset = 8;" in out
    block = out[out.index("gfx::Insets shadow_overlay_insets;"):out.index("// Lay out the shadow overlay.")]
    tranduil = block[block.index("kTranduilCardInset, 0, kTranduilCardInset"):]
    assert "shadow_overlay_insets = gfx::Insets::TLBR(" in block
    # Assigned after upstream's expression and before it is applied, so it replaces, not adds.
    assert block.index("kTranduilCardInset, 0") > block.index("side_panel_padding)")
    assert block.index("kTranduilCardInset, 0") < block.index("params.Inset(shadow_overlay_insets);")
    assert "!is_fullscreen(layout_data_->window_state)" in block
    assert tranduil  # the vertical branch exists


def test_page_is_clipped_to_the_card():
    out = edits.look_card_layout(fixture(LAYOUT))
    fn = body(out, "void BrowserViewTabbedLayoutImpl::DoPostLayoutVisualAdjustments(")
    assert "SetBackgroundRadii( gfx::RoundedCornersF(kTranduilCardRadius))" in flat(fn)
    assert "in_glass_mode()" in fn  # glass mode's own call is kept
    assert "constexpr int kTranduilCardRadius = 10;" in out


def test_card_shadow_is_on_and_rounded_10():
    out = edits.look_card_shadow(fixture("shadow_overlay_view.cc.159"))
    assert out.count("kTranduilCardRadius") >= 3  # the constant and both radius sites
    assert "GetCornerRadiusMetric(views::Emphasis::kHigh)" not in out
    fn = body(out, "double ShadowOverlayView::GetShadowValue() const {")
    assert "IsVerticalTabs" in fn or "ShouldDisplayVerticalTabs" in fn
    assert fn.index("return 1.0;") < fn.index("GetCurrentValue(")
    # Called from the constructor (VisibilityChanged) before the view is in a widget: asking
    # IsFullscreen() then crashed 5803 at startup.
    assert fn.index("GetWidget()") < fn.index("IsFullscreen()")


def test_card_edits_fail_loudly_when_moved():
    with pytest.raises(FieldNotFound):
        edits.look_card_layout("nothing here")
    with pytest.raises(FieldNotFound):
        edits.look_card_shadow("nothing here")


# --- Task 2: Search's greys --------------------------------------------------------------------

def test_greys_run_after_chromium_and_before_a_custom_theme():
    out = edits.look_greys(fixture("chrome_color_mixers.cc.159"))
    fn = body(out, "void AddChromeColorMixers(ui::ColorProvider* provider,")
    assert fn.index("AddNativeChromeColorMixer(provider, key);") < fn.index("AddTranduilColorMixer(provider, key);")
    assert fn.index("AddTranduilColorMixer(provider, key);") < fn.index("key.custom_theme->AddColorMixers")


def test_greys_values_light_and_dark():
    out = edits.look_greys(fixture("chrome_color_mixers.cc.159"))
    fn = body(out, "void AddTranduilColorMixer(ui::ColorProvider* provider,")
    assert "key.forced_colors != ui::ColorProviderKey::ForcedColors::kNone" in fn
    assert '#include "ui/color/color_recipe.h"' in out  # mixer[id] = ... needs the full ColorRecipe
    assert fn.index("forced_colors") < fn.index("AddMixer()")
    assert "SkColorSetRGB(244, 244, 244)" in fn and "SkColorSetRGB(19, 19, 19)" in fn
    for cid in ("ui::kColorFrameActive", "ui::kColorFrameInactive", "kColorToolbar"):
        assert f"mixer[{cid}] = ui::ColorTransform(" in fn, cid  # braces are ambiguous with a variable
    # Row fills live in the vertical tab style, not the shared tab colour ids, so tabs on top
    # keep Chromium's own (review, 14 Dec 2026).
    assert "kColorTabBackground" not in fn


def test_greys_step_aside_for_incognito_and_a_picked_colour():
    out = edits.look_greys(fixture("chrome_color_mixers.cc.159"))
    fn = body(out, "void AddTranduilColorMixer(ui::ColorProvider* provider,")
    guard = fn[:fn.index("AddMixer()")]
    # Incognito is keyed as dark with the grayscale source; it keeps Chromium's own look.
    assert "key.user_color_source == ui::ColorProviderKey::UserColorSource::kGrayscale" in guard
    # A colour picked in Customize Chrome (or a policy/autogenerated one) applies fully.
    assert "key.user_color.has_value()" in guard
    assert "static void AddTranduilColorMixer" in out or "namespace {" in out[:out.index("void AddTranduilColorMixer")]


def test_vertical_rows_paint_searchs_fills():
    out = edits.look_rows_fill(fixture("vertical_tab_style_views.cc.159"))
    fn = body(out, "SkColor VerticalTabStyleViews::GetCurrentTabBackgroundColor(")
    f = flat(fn)
    assert "TranduilRowFill(" in f
    helper = body(out, "std::optional<SkColor> TranduilRowFill(")
    hf = flat(helper)
    for needle in ("SkColorSetRGB(244, 244, 244)", "SkColorSetRGB(19, 19, 19)", "ui::kColorFrameActive",
                   "TabStyle::TabSelectionState::kInactive", "SK_ColorTRANSPARENT"):
        assert needle in hf, needle
    for alpha in ("16", "19", "9", "11"):
        assert alpha in hf
    # Chromium's own colours whenever the greys aren't on (themes, incognito, high contrast).
    assert "return std::nullopt;" in hf


# --- Task 3: Search's tab rows -----------------------------------------------------------------

def test_rows_are_28_with_radius_9():
    out = flat(edits.look_rows_constants(fixture("layout_constants.cc.159")))
    assert "case LayoutConstant::kVerticalTabHeight: return 28;" in out
    assert "case LayoutConstant::kVerticalTabCornerRadius: return 9;" in out
    assert "case LayoutConstant::kVerticalTabPinnedHeight: return 32;" in out
    # The toolbar and main region keep their radius of 8.
    assert "case LayoutConstant::kToolbarCornerRadius: return 8;" in out


def test_close_cross_only_on_hover():
    out = edits.look_rows_close(fixture("tab_view_vertical_layout.cc.159"))
    close = out[out.index("if (child_view == TabView().close_button_) {"):]
    close = close[:close.index("\n  }\n")]
    assert "hide-tab-close-buttons" in close
    assert flat(close).endswith("return hovered_or_focused;")
    assert "return TabView().active_ || hovered_or_focused;" not in close


# --- Task 4: swipe back ------------------------------------------------------------------------

def test_delegate_offers_swipe_back():
    h = edits.swipe_delegate_h(fixture("web_contents_delegate.h.159"))
    assert "virtual bool CanGoBackFromSwipe(WebContents* source);" in h
    assert "virtual void GoBackFromSwipe(WebContents* source);" in h
    cc = edits.swipe_delegate_cc(fixture("web_contents_delegate.cc.159"))
    assert "bool WebContentsDelegate::CanGoBackFromSwipe(WebContents* source) {\n  return false;\n}" in cc
    assert "void WebContentsDelegate::GoBackFromSwipe(WebContents* source) {}" in cc


def test_swipe_asks_the_delegate_when_history_cant_go_back():
    out = edits.swipe_gesture(fixture("gesture_nav_simple.cc.159"))
    fn = body(out, "bool ShouldNavigateBack(WebContentsImpl* web_contents, OverscrollMode mode) {")
    assert fn.index("CanGoBack()") < fn.index("CanGoBackFromSwipe(web_contents)")
    assert "ShouldNavigateBack(&controller," not in out
    assert '#include "content/public/browser/web_contents_delegate.h"' in out
    done = out[out.index("} else if (ShouldNavigateBack(web_contents_.get(), overscroll_mode)) {"):]
    done = done[:done.index("RecordAction(")]
    assert "controller.GoBack();" in done and "GoBackFromSwipe(web_contents_.get())" in done


def test_browser_returns_to_the_opener_on_swipe():
    h = edits.swipe_browser_h(fixture("browser_web_contents_delegate.h.159"))
    assert "bool CanGoBackFromSwipe(content::WebContents* source) override;" in h
    assert "void GoBackFromSwipe(content::WebContents* source) override;" in h
    cc = edits.swipe_browser_cc(fixture("browser_web_contents_delegate.cc.159"))
    assert "back_to_opener::BackToOpenerController::CanGoBackToOpener(source)" in cc
    assert "chrome::GoBack(source);" in cc
    assert '#include "chrome/browser/ui/tabs/back_to_opener/back_to_opener_controller.h"' in cc
