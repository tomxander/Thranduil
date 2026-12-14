# Tranduil M3b-1: Search's look, and swipe back. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** With tabs on the side, Tranduil looks like Search:
- the page is a rounded card, inset 8 px, on a flat grey frame;
- the tab column and the address field sit on that same grey;
- tab rows are 28 px with faint grey fills and a close cross only on hover.

A two-finger swipe back on a tab a link opened closes it and returns to the opener.

**Architecture:**
- Chromium 159 already draws an inset, rounded, shadowed page (the "shadow box": `ShadowOverlayView`), but only while a side panel is open. It already lays the toolbar over the page column alone in vertical mode.
- M3b-1 turns the card on for vertical mode with Search's numbers, adds Search's greys with one colour mixer, and adjusts the vertical tab row constants.
- Swipe back adds an optional hook from `content` to the browser.
- All of it is edits in `scripts/edits.py`, generated into a new `look.patch`.

**Tech Stack:** C++ edits via `edits.py` + `make_patches.py`, with pytest for each edit. Changed files are compiled on their own before the full build. Tom checks it on screen, as for M3a.

**Spec:** `docs/specs/2026-12-11-windows-browser-design.md` 6.1 ("the identity of the product"; swipe back). Search's numbers come from `Sources/Search/Design.swift`, as mapped on 13 Dec 2026 (frame grey, card, tab rows).

## Search's numbers used here

| What | Search | Tranduil |
|---|---|---|
| Frame ground (around the card, behind column and toolbar) | white 0.955 light / 0.075 dark | same, as `kColorFrameActive`, `kColorFrameInactive`, `kColorToolbar` |
| Card inset | top 8, right 8, bottom 8, left = column edge | same |
| Card radius | window radius − 8, else 10 | 10 |
| Card edge and shadow | 1 px `primary` 0.08; shadow black 0.07, r 6, y 1 | Chromium's shadow box shadow, always on in vertical mode (alpha not tuned) |
| Tab row | 28 high, radius 9 | `kVerticalTabHeight` 28, `kVerticalTabCornerRadius` 9 |
| Live row fill | wash 0.063 light / 0.073 dark (black/white alpha) | `kColorTabBackgroundActiveFrame*` |
| Hover fill | 0.035 / 0.045 | `kColorTabBackgroundInactiveHoverFrame*` |
| Other rows | no fill | `kColorTabBackgroundInactiveFrame*` transparent |
| Close cross | on hover only | `TabViewVerticalLayout::IsChildVisible` → hovered or focused only |

## Global Constraints

- **Vertical mode only, and not in full screen:** the card and the column changes apply only there. With tabs on top, only the greys apply.
- **Themes:** a custom theme the user installs still wins. The grey mixer runs before `key.custom_theme`.
- **High contrast:** Windows high-contrast mode keeps Chromium's colours. The mixer skips when `key.forced_colors` is set.
- **Anchors:** every edit fails loudly when its anchor moves.
- **No window tests while Tom may be using the PC:** headless only; Tom looks at the result himself.
- **Commits:** messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Full screen and kiosk:** no inset and no rounding; the page fills the screen. Test: Task 1 checks the edit is gated on vertical and not fullscreen.
2. **A side panel open in vertical mode:** the card must still lay out correctly, with Chromium's side-panel inset not added twice. Test: Task 1 checks the vertical inset replaces the side-panel padding rather than adding to it.
3. **Dark mode:** the frame is 0.075 white, the live row is white at 7.3%. Test: Task 2 checks both branches.
4. **Split view in vertical mode:** two pages side by side inside the card. Upstream's split insets still apply. Checked by Tom on screen.
5. **A custom theme or high contrast:** these override or skip the greys. Test: Task 2 checks the mixer's position and its forced-colours skip.

---

### Task 1: The page as a card in vertical mode

**Files:** `scripts/edits.py` (`look_card_*`), `scripts/make_patches.py` (`look.patch`, last in `patches/series`), `tests/unit/test_look_patch.py`. Fixtures copied from the 159 tree:
- `browser_view_tabbed_layout_impl.cc`;
- `shadow_overlay_view.cc`;
- `multi_contents_view.cc` (read only, for the radii call).

Edits:
- [ ] **`CalculateSeparatorInfo`:** in kNormal/kMaximized with a vertical tab strip, `shadow_box = true` and `multi_contents_separator = false`.
  - Test: the edited function body contains a vertical-tab clause that sets both, and leaves the fullscreen branch unchanged.
- [ ] **Shadow-box insets:** the block at the `shadow_overlay_insets` computation uses a fixed `kTranduilCardInset = 8` for top, trailing and bottom, and 0 for leading, when vertical and not fullscreen. Otherwise it keeps upstream's side-panel expression.
  - Test: the constant exists with value 8; the vertical branch replaces, not adds to, `side_panel_padding`.
- [ ] **`ShadowOverlayView`:** `GetShadowValue()` returns 1 in vertical mode, and both radius sites use `kTranduilCardRadius = 10`.
  - Test: both radius call sites use the constant; the vertical early-return is present.
- [ ] **Clipping:** in `DoPostLayoutVisualAdjustments`, vertical mode, not fullscreen, calls `multi_contents_view->SetBackgroundRadii(gfx::RoundedCornersF(kTranduilCardRadius))`, so the page itself is clipped, not masked. Glass mode's lower-corner call is kept.
  - Test: the call is present and gated.
- [ ] Implement. Compile the two changed `.cc` files on their own. Commit.

### Task 2: Search's greys

**Files:** `scripts/edits.py` (`look_greys`), tests. The edited file is `chrome/browser/ui/color/chrome_color_mixers.cc`, with a new `AddTranduilColorMixer(provider, key)` defined at the top of the same file.

- [ ] Test:
  - the function is called after `AddMaterialChromeColorMixer` and before `key.custom_theme`'s mixers;
  - it returns at once when `key.forced_colors` is not `kNone`;
  - it sets:
    - `ui::kColorFrameActive`, `ui::kColorFrameInactive` and `kColorToolbar` to `SkColorSetRGB(244, 244, 244)` light (0.955 × 255 ≈ 244) or `(19, 19, 19)` dark (0.075 × 255 ≈ 19);
    - `kColorTabBackgroundActiveFrameActive/Inactive` to black alpha 16 light (0.063) or white alpha 19 dark (0.073);
    - `kColorTabBackgroundInactiveHoverFrameActive/Inactive` to alpha 9 light (0.035) or 11 dark (0.045);
    - `kColorTabBackgroundInactiveFrameActive/Inactive` to transparent.
- [ ] Implement. Compile on its own. Commit.

### Task 3: Search's tab rows

**Files:** `scripts/edits.py` (`look_rows_*`), tests. The edited files are `chrome/browser/ui/layout_constants.cc` and `chrome/browser/ui/views/tabs/common/tab_view_vertical_layout.cc`.

- [ ] Test:
  - `kVerticalTabHeight` becomes 28;
  - `kVerticalTabCornerRadius` becomes 9;
  - `kVerticalTabPinnedHeight` is unchanged;
  - in `TabViewVerticalLayout::IsChildVisible`, the close button's final `return TabView().active_ || hovered_or_focused;` becomes `return hovered_or_focused;`, and ungoogled's `hide-tab-close-buttons` switch still wins.
- [ ] Implement. Compile on its own. Commit.

### Task 4: Swipe back closes a tab a link opened

**Files:** `scripts/edits.py` (`swipe_*`), tests. The edited files:
- `content/public/browser/web_contents_delegate.h`/`.cc`;
- `content/browser/web_contents/aura/gesture_nav_simple.cc`;
- `chrome/browser/ui/browser_web_contents_delegate.h`/`.cc` (check the exact path in 159).

**Interfaces:**
- `virtual bool CanGoBackFromSwipe(WebContents* source)`, defaulting to `false`.
- `virtual void GoBackFromSwipe(WebContents* source)`, defaulting to empty.
- The browser's delegate implements them with `back_to_opener::BackToOpenerController::CanGoBackToOpener(source)` and `chrome::GoBack(source)`.

Steps:
- [ ] Test: in `gesture_nav_simple.cc`:
  - `ShouldNavigateBack` also answers true when the controller can't go back but the delegate's `CanGoBackFromSwipe` says yes;
  - on completion, a swipe that can't go back in history calls `GoBackFromSwipe`.

  The browser delegate's overrides call the two functions above.
- [ ] Implement. Compile the changed files on their own (content and chrome targets). Commit.

### Task 5: Build and ship

- [ ] Regenerate patches. All unit tests are green, and the committed patches regenerate exactly.
- [ ] Revision 3 (159.0.8154.5803), so it upgrades Tom's 5802. Edit `chrome/VERSION` in the tree, then run `tbuild.py --resume`; it clears the midl placeholders itself now.
- [ ] Headless suites green, fresh review, then install for Tom.
- [ ] **Tom checks:**
  - the card and grey frame, in light and dark;
  - tab rows and the hover cross;
  - split view inside the card;
  - a two-finger swipe back on a tab a link opened.
- [ ] PR and merge.

---

## Still to plan after M3b-1

- **M3b-2, Spaces:** sets of tabs and pins with a name, colour and icon. Ctrl+1–9 and a swipe over the column. The colour washes the frame. Off by default.
- **M3b-3, Pin folders,** with Search's pinned rows. Off by default.
- **M3b-4, Off-by-default windows:** glass (Mica), peek at a link, links from other apps in a small window.
