# Tranduil on Zen: design

Date: 15 Dec 2026. Replaces the Chromium base in `2026-12-11-windows-browser-design.md` (that document stays as the record of M1–M3b-1).

## 1. Intent

Tranduil is Tom's public Windows browser. It should look, feel and behave like the macOS browser Search (driceroland/Search, MIT) "every bit": the same layout, the same interactions, the same animations. Mac-only parts get their closest Windows equivalent.

Three milestones on ungoogled-chromium showed that restyling Chromium's native window can't get there. Chromium's window is built from C++ widgets with their own layout and motion. Search's window is a different structure: a column that holds the window buttons and back, forward and reload; no toolbar; a floating address field; peek; spaces washing the column. Tom chose (15 Dec 2026) to rebuild on **Zen Browser** (https://github.com/zen-browser/desktop).

## 2. Why Zen

Checked in Zen's repository on 15 Dec 2026:
- **The UI is already web technology.** Firefox's window is HTML, CSS and JS, so Search's layout, numbers and spring curves can be matched exactly in CSS and JS, without a C++ bridge.
- **Zen already has much of Search's model.** Modules under `src/zen/`:
  - `spaces`, `glance` (= peek), `split-view`, `compact-mode` (no toolbar);
  - `folders`, `live-folders`, `little-window` (= links from other apps in a small window);
  - `boosts` (= per-site styling), `kbs` (shortcuts), `urlbar`, `tabs`, `window-drag`.
- **Licence:** MPL 2.0, compatible with a public release. Search's code (MIT) can be reused with its notice.
- **Active:** release 1.26b on 10 Dec 2026, on Firefox 162 (`surfer.json`).
- **Fast UI work:** `npm run build:ui` rebuilds only the UI.

Accepted costs:
- **Engine:** Gecko, not Chromium. A few Chrome-only sites may misbehave.
- **Extensions:** Firefox add-ons, not the Chrome Web Store.
- **Old pipeline retired:** the ungoogled-chromium pipeline (M1) is retired.

## 3. Goals, non-goals, anti-goals

**Goals:**
- Search's window, pixel for pixel at the same sizes (from `Sources/Search/Design.swift`: palette, metrics, motion), on Windows 10/11 x64:
  - the column (width 232, min 120, max 440; folds to a 52-px icon strip);
  - the window buttons and helm at the top of the column;
  - pins as squares (34, max 4 per row) with letters;
  - 28-px tab rows with the cross on hover;
  - the faint "+ New tab" row;
  - the page as a card (inset 8, radius window − 8);
  - the floating address field on Ctrl+L (560 wide);
  - tabs on top as Search's strip;
  - spaces with Search's colours and strengths;
  - peek (82% × 86%);
  - split view (2–4 pages);
  - the small window for links from other apps (900 × 640);
  - glass, as Mica on Windows 11.
- **Search's interactions:**
  - hover-out of the folded column, the edge band and grace times;
  - drag to resize and to narrow to icons;
  - space switching by Ctrl+1–9 and two-finger swipe;
  - pin and folder drag;
  - the swipe that closes a tab a link opened;
  - Search's address bar commands and near-matches.
- **Search's animations:** glide, settle, quick, turn and fold springs; reduce-motion support.
- **Search's in-page features** (M2's list): blocker, hide anything, site CSS, reading mode, tab search, closing idle tabs, new-tab wall, darken pages, capture. Each comes from Zen/Firefox's own feature where one exists and can be made to behave like Search; otherwise from M2's extension, ported to a built-in Firefox add-on (same WebExtension API).
- **Kept from before:**
  - updates from Tom's site;
  - the 7-day security clock;
  - the network rule, with a published "what leaves your PC" table;
  - no contact with Office Commun;
  - the name Tranduil, never Search's name or icon in the product.

**Non-goals (v1):**
- Search's iPhone app;
- iCloud features;
- AppleScript;
- Search's AI engine (off in Search).

**Anti-goals:**
- **Looking "like" Search but not being it.** Every Search measurement in Design.swift is matched or listed as a deliberate difference.
- **Falling behind on Firefox security fixes:** never more than 7 days after the Zen release that carries them.
- **A fork that can't follow Zen.** Changes are kept in a form that rebases on each Zen release (section 6).

## 4. Constraints

- **Windows x64; this PC builds.** Firefox's Windows build needs MozillaBuild, VS 2022 Build Tools (installed), Rust, and roughly 40–60 GB of disk [VERIFY against Zen's and Mozilla's current build docs before M1]. E: has the space.
- **Security clock:** Firefox ships monthly with dot releases for security fixes, and Zen follows. Tranduil ships within 7 days of each Zen release that carries a Firefox security fix.
- **Network rule (unchanged):**
  - user-triggered contact is fine;
  - certificate revocation updates stay on (Firefox's CRLite/OneCRL via Remote Settings) [VERIFY which hosts];
  - Safe Browsing is off but available as a switch;
  - telemetry, studies, Pocket and recommendations are off and removed where possible;
  - everything that remains is listed in the published table and checked by the network audit.
- **Licences:** MPL 2.0 files stay MPL. Search-derived code keeps Search's MIT notice. The repo's own code stays MIT where it isn't MPL-covered.

## 5. Approaches considered (chosen in conversation, 14–15 Dec 2026)

| | Approach | Trade-off |
|---|---|---|
| 1 | Keep patching Chromium's native window | Looks "like" Search, never is; patches grow and break every Chromium update. Rejected. |
| 2a | ungoogled-chromium plus our own web shell and C++ bridge | Chrome engine and extensions; months more work building the shell and bridge from nothing. |
| **2b** | **Zen (Firefox) with its web-tech UI, reshaped to Search** | **Chosen.** Fastest to an exact match; Gecko engine and Firefox add-ons. |
| 3 | WebKit on Windows | Not a practical public browser base. Rejected. |
| 4 | Electron or WebView2 | Slower security updates or Microsoft's engine. Rejected. |

## 6. Shape of the work (decided here)

- **Repository:** this repo (`tomxander/Thranduil`) becomes the Zen-based Tranduil. The Chromium work (M1–M3b-1) stays reachable on a branch and tag, `chromium-final`. Zen's repository is tracked as an upstream remote, and Tranduil is a fork of Zen's `desktop` repo with our changes on top.
- **Where changes live:**
  - **Look:** Search's design tokens, layout and CSS, as a Tranduil theme layer over Zen's `tokens` and styles. One place holds Search's numbers.
  - **Behaviour:** Zen's modules (`spaces`, `glance`, `split-view`, `compact-mode`, `folders`, `live-folders`, `little-window`, `kbs`, `urlbar`) are reshaped to Search's behaviour. Changes go into Zen's own files where they must, and into new Tranduil modules where they can, so rebases on Zen stay small.
  - **In-page features:** Firefox/Zen equivalents where they can match Search (reader view, screenshots, boosts for site CSS); otherwise M2's extension as a built-in system add-on.
- **Updates:** Firefox's own updater (MAR packages) pointed at Tom's site with Tranduil's own signing keys, or M1's `tranduil_update` approach. Decided in the M1 plan, within the network rule.
- **Tests:**
  - UI behaviour through Firefox's own test harness (`mach test` / Zen's `npm test`), headless where possible;
  - a visual check against Search's screenshots and numbers;
  - no window tests while Tom may be using the PC (opt-in, as before).

## 7. Milestones

1. **Z1: build and ship Tranduil-on-Zen unchanged but rebranded.**
   - Toolchain; Zen builds on this PC.
   - Branding.
   - Network audit and a privacy prefs layer.
   - Signed installer and updates from Tom's site.
   - One rehearsed security update.
2. **Z2: Search's window.**
   - Tokens, the column, helm and window buttons, pins, rows, the card.
   - The floating address field.
   - Tabs on top.
   - All motion.
3. **Z3: Search's interactions.**
   - Hover-out, resize and narrow.
   - Spaces and switching.
   - Pins, folders and live folders.
   - Peek, split, the small window, swipes.
4. **Z4: Search's in-page features,** from Zen/Firefox or the ported add-on.
5. **Z5: release.** Translations, signing, website, trademark check.

## 7a. Scope decisions (from Tom's words, 15 Dec 2026: "every bit … all the UI and UX features it has, including all the interactions and animations")

- **Search's options, all of them:** every setting Search has that changes the window (compact strip, helm doors, toolbar row mode, slide timings, reduce animations, contrast, light/dark/system) is in scope, not only the defaults. Defaults first in Z2; the options follow in Z3.
- **Settings looks like Search's Settings:** its sections, labels and layout, built over Firefox's preferences, where Firefox settings Search has no equivalent for stay reachable under an "Advanced" page.
- **Zen and Firefox UI that Search lacks is not shown:** Essentials, the Zen Mods store and theme store, workspace emoji, web panels, Zen onboarding, toolbar customisation and the bookmarks toolbar by default. It is hidden where hiding keeps rebases small and removed where it would contact a server (the Mods store fetches from Zen's servers, so it is removed).
- **Feature defaults follow Search, as in the Chromium design's section 6:** spaces, split, peek and glass are off until switched on. Importers, folder sync and agent access stay planned after Z4; translation stays after v1.
- **The network rule stays a closed allowlist:** everything not in the published table is blocked. Remote Settings keeps only security collections (CRLite, OneCRL, intermediate certificates, the add-on blocklist). Captive-portal and connectivity checks are off. DoH is off unless the user turns it on. Firefox Accounts and Sync are removed in favour of folder sync. On-device translation models download only when the user asks to translate, which counts as user-triggered.

## 8. Left to the builder

- **Upstream merges:** how to structure the fork for easy Zen merges (patches vs branch).
- **Updates:** Firefox's MAR updater or a port of `tranduil_update`.
- **Privacy prefs:** which prefs and patches to borrow, with credit (LibreWolf and arkenfox are reference points).
- **Windows equivalents for Mac-only details:**
  - Windows window buttons drawn in Search's style where the traffic lights sit;
  - Segoe UI Variable for SF;
  - the Windows touchpad's gestures for Mac swipes.

  Each is listed as a deliberate difference.

## 9. Open (for Tom)

- **Engine:** Gecko means a few Chrome-only sites may misbehave; Chrome Web Store extensions don't install. Accepted by choosing Zen; listed here so it's on record.

## 9a. Answered by Tom (15 Dec 2026)

- **No Mac.** Behaviour is matched to Search's source as read (pinned to commit 258ef5b, version 1.0.28; a later re-sync is a deliberate step, not drift) and checked against Search's screenshots (its repository's `.github/screenshot.png` and searchbrowser.app). Each Z2/Z3 task's acceptance names the Swift file and lines it follows.
- **DRM video is allowed.** Widevine and OpenH264 download in the background so Netflix-type sites work; both hosts are rows in the "what leaves your PC" table.

## VERIFICATION LIST

| Claim | Source | Confidence | Check before |
|---|---|---|---|
| Zen is MPL 2.0, default branch `dev`, release 1.26b on 2026-12-10 | GitHub API for zen-browser/desktop, read 15 Dec 2026 | High | – |
| Zen is on Firefox 162 | `surfer.json` in Zen's repo, read 15 Dec 2026 | High | Z1 |
| Zen modules: spaces, glance, split-view, compact-mode, folders, live-folders, little-window, boosts, kbs, urlbar | `src/zen/` listing in Zen's repo, 15 Dec 2026 | High (names); Medium (that each matches Search's feature) | Z2/Z3 |
| `npm run build:ui` rebuilds only the UI | `package.json` script `surfer build --ui` | Medium | Z1 |
| Firefox Windows build needs MozillaBuild, VS 2022, Rust, ~40–60 GB | General knowledge | Low | Z1 |
| Firefox releases monthly with security dot releases | General knowledge | Medium | Z1 |
| CRLite/OneCRL via Remote Settings for revocation | General knowledge | Low | Z1 |
| Search's numbers (Design.swift) | Search source, mapped 13 Dec 2026 | High | Z2 |
