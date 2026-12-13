# Tranduil M3a: the window. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Tranduil opens as a Search-style window: tabs in a column on the left that folds to icons, a toolbar that is only the address field, pinned tabs as icons or letters, and the side/top switch on a key.

**Architecture:**
- Chromium 159 already ships the vertical tab column (collapse to icons, resizable width, expand on hover, pinned-tab grid), the side/top switch (`IDC_TOGGLE_VERTICAL_TABS`) and split view. M3a builds on them, as spec 6.1 asks ("If upstream Chromium has shipped vertical tabs, build on it rather than replace it").
- Each change is a small edit in `scripts/edits.py`, generated into a new `window.patch` the same way as M1's and M2's patches.
- Spaces, pin folders and the default-off features become M3b (below).

**Tech Stack:** C++ edits to Chromium 159 via `scripts/edits.py` + `make_patches.py`; pytest for the edits; the M2 browser harness and Windows screenshots for checking the built window.

**Spec:** `docs/specs/2026-12-11-windows-browser-design.md`, section 6.1 (and 7: "M3, the window: column, pins, side/top toggle, one-field window, then spaces").

## What Chromium 159 already has (checked in `E:\tw\ucw\build\src`, 13 Dec 2026)

| Spec 6.1 | Chromium 159 | M3a |
|---|---|---|
| Tab column that folds to icons | Vertical tab strip, pref `vertical_tabs.enabled` (default **false**); collapse to a 56 px icon column (`IDC_TOGGLE_VERTICAL_TABS_COLLAPSE`, Ctrl+Shift+L); width 126–400; expand on hover | Make it the default |
| Tabs on side or top | `IDC_TOGGLE_VERTICAL_TABS`, menus only, no key | Ctrl+Shift+S |
| Pins as letter or icon | Pinned grid at the top of the column; a tab with no favicon gets Chromium's generic globe | A letter instead of the globe |
| One-field window | `browser.show_forward_button`, `browser.show_home_button`; nothing hides back or reload | Hide back, forward, reload, home |
| Split view | Shipped: Alt+Shift+N, link and tab menus, drag a tab onto the page | Nothing to do |
| Swipe back closes a tab a link opened | `tabs::kBackToOpener` (disabled) closes the tab on Back; the touchpad swipe doesn't go through it | Turn it on; the swipe is M3b |
| Spaces, pin folders | Not present | M3b |
| Glass, peek, links-from-other-apps window | Not present (glass frame is Mac-only) | M3b (all default off) |

## Global Constraints

- Defaults follow Search (spec 6): tabs on the side; the column folds to icons; one field. Search's own ⌘S hides the column; Tranduil's fold key turns it to icons, which is Search's "⌘S makes the column icons only" option.
- Shortcuts: ⌘ becomes Ctrl; where Ctrl collides, the builder proposes (spec 8). Ctrl+S is Chromium's Save Page, so fold stays on Chromium's Ctrl+Shift+L. Ctrl+Shift+S (free in Chromium 159) switches side/top, as Search's ⇧⌘S.
- Every edit fails loudly when its anchor moves (`FieldNotFound`), as in M1/M2.
- Back, forward and reload stay reachable by keyboard (Alt+Left, Alt+Right, F5, Ctrl+R) and the page's right-click menu (spec 6.1, one-field window).
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A profile that already chose top tabs.** Changing the registered default must not override a user's explicit choice. Test: Task 1 checks the edit changes only the default registration.
2. **Right-to-left languages.** Chromium mirrors the column to the right. Nothing in M3a may assume left.
3. **Pinned tab with an address but no host** (`file:`, `chrome://`, `data:`). The letter must come from something, never crash. Test: Task 3's monogram tests.
4. **One-field window with a page that fails to load.** Reload must still work by key and menu. Test: Task 4's screenshot check presses F5 on an error page.
5. **Tom's own profile.** It never set `vertical_tabs.enabled`, so the new default applies to it on upgrade. Expected and wanted.

---

### Task 1: Tabs on the side by default

**Files:** `scripts/edits.py` (`window_vertical_default`), `scripts/make_patches.py` (new `window.patch`, last in `patches/series`), `tests/unit/test_window_patch.py`.

- [ ] Test: `window_vertical_default(text)` on `chrome/browser/ui/tabs/tab_strip_prefs.cc` turns `RegisterBooleanPref(prefs::kVerticalTabsEnabled, false)` into `true`, leaves the other `vertical_tabs.*` lines unchanged, and raises `FieldNotFound` when the line is missing.
- [ ] Implement, pass, commit.

### Task 2: Ctrl+Shift+S switches tabs between side and top

**Files:** `scripts/edits.py` (`window_side_top_key`), same patch, tests.

- [ ] Test: the edit adds `{ui::VKEY_S, ui::EF_SHIFT_DOWN | ui::EF_PLATFORM_ACCELERATOR, IDC_TOGGLE_VERTICAL_TABS},` to `kDesktopOnlyAcceleratorMap`, right after the Ctrl+Shift+L entry, and nothing else maps `VKEY_S` with shift+control.
- [ ] Implement, pass, commit.

### Task 3: A pinned tab without an icon shows a letter

As Search: the first letter of the host without `www.`, uppercased (Search's `tab.monogram`, Browser.swift:2699). For an address with no host, the title's first letter; with neither, no letter (the default icon stays).

**Files:**
- `scripts/edits.py` (`window_pin_letter_*`);
- `tests/unit/test_window_patch.py`;
- the edited Chromium files: the tab icon (`chrome/browser/ui/views/tabs/tab/tab_icon.cc`/`.h`) and where it gets the tab's pinned state and URL (`TabRendererData`).

**Interfaces:**
- A free function in the patched tab icon file, `std::u16string TranduilMonogram(const GURL& url, const std::u16string& title)`. It returns one uppercase character or empty.
- When the tab is pinned and its favicon is Chromium's default, the icon paints the letter centred on a rounded square. Text is 56% of the icon size, medium weight; the background is the text colour at 6%; radius is 22% of the size (Search's `Mark`, Icons.swift 797–846).

Steps:
- [ ] The C++ function has no runnable unit test here (Chromium's unit tests aren't built). The edit carries `TranduilMonogram`'s body verbatim, so its logic can be tested in Python. Test `tests/unit/test_window_patch.py::test_monogram_rules` runs a Python mirror, `monogram(url, title)`, with these cases:
  - `https://www.example.com/` gives `E`;
  - `http://news.test:8080/` gives `N`;
  - `file:///C:/notes.txt` with title `notes.txt` gives `N`;
  - `chrome://settings` with title `Settings` gives `S`;
  - `data:text/html,x` with title empty gives empty.

  A second test asserts the C++ in the edit implements the same steps in the same order: host, else title, uppercase first letter.
- [ ] Edit tests: the edits anchor on `TabIcon::GetNonDefaultFavicon` and the paint path, and fail loudly when the anchors move.
- [ ] Implement, pass, commit.

### Task 4: The toolbar is the address field

Hide back, forward, reload and home in `ToolbarView` (they stay as commands and keys). The omnibox, extensions, avatar, split and app menu stay.

**Files:** `scripts/edits.py` (`window_one_field`), tests.

- [ ] Test: after `ToolbarView::Init`'s `InitLayout();`, the edit adds visibility-off calls for `back_`, `forward_`, `reload_`, `home_`, each null-checked. `SetForwardButtonVisibility` and `OnShowHomeButtonChanged` are edited so a pref change can't show them again.
- [ ] Implement, pass, commit.

### Task 5: Back from a tab a link opened goes back to where you were

**Files:** `scripts/edits.py` (`window_back_to_opener`), tests.

- [ ] Test: the edit flips `BASE_FEATURE(kBackToOpener, base::FEATURE_DISABLED_BY_DEFAULT)` to `ENABLED`.
- [ ] Implement, pass, commit. (The touchpad swipe going through the same path is in M3b.)

### Task 6: Build, look, ship

- [ ] Regenerate patches (`make_patches.py`); all unit tests green, and the committed patches regenerate exactly.
- [ ] Build:
  - **Version:** bump the revision to 2 (159.0.8154.5802), so the installer upgrades Tom's 5801 in place. `chrome/VERSION` is edited by hand in the existing tree, then `tbuild.py --resume` (skip `check_env` if C: is still under 8 GB, as in M2). Expect a long rebuild: the version header touches much of the tree.
- [ ] Browser test (`tests/ext/window.test.js`, built-in mode): on a fresh profile, `chrome://prefs-internals` shows `vertical_tabs.enabled` true.
- [ ] Screenshots: `tests/ext/screenshot.ps1` starts the built browser windowed with a fresh profile and three tabs, two of them pinned (one with an icon, one without), then saves window captures to `E:\tw\shots\m3a\` in four states:
  - side;
  - folded (Ctrl+Shift+L);
  - top (Ctrl+Shift+S);
  - an error page after F5.

  Check them by eye, then send them to Tom.
- [ ] Unit, extension and browser suites green; fresh review of the branch; PR; merge.

---

## M3b (its own plan, after M3a ships)

In spec order, with Search's numbers from `Sources/Search` (mapped 13 Dec 2026):
1. **Spaces:** sets of tabs and pins, each with a name, a colour (None, Blue, Green, Orange, Red, Violet) and an icon. Switched with Ctrl+1–9 (Search's ⌃1–⌃9) and a two-finger swipe over the column. The colour washes the column and frame, never the page. Off by default ("Spaces").
2. **Pin folders,** with Search's pinned rows (`pins.list`, off by default; folders on inside it).
3. **The Search look:**
   - the page as a card, inset 8 with rounded corners on a grey frame (`layout.cards`, on);
   - Search's grey palette;
   - 28 px tab rows with the close cross on hover only.
4. **Swipe back closes a tab a link opened,** through the touchpad gesture.
5. **Default off:**
   - glass (Mica);
   - peek at a link (Shift-click, panel 82% × 86%);
   - links from other apps in a small window (900 × 640).
