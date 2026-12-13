# Tranduil M2: the built-in extension. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ship Search's in-page features (spec section 6.3) as a Manifest V3 extension built into Tranduil, plus the Chromium defaults of section 6.4, in an installer that passes the existing end-to-end tests.

**Architecture:**
- The extension source lives in `extension/` in this repo.
- `tbuild.py` copies it to `out\Default\resources\tranduil\` before the installer is packed.
- A new patch, `extension.patch`, changes three things:
  - `ComponentLoader` loads that folder as a component extension, so it can't be removed and updates with the browser.
  - `chrome.release` puts the folder and `initial_preferences` in the installer.
  - The patch also adds those defaults.
- Feature code is ported from Search's Swift-embedded JavaScript where it lifts. Search source is cloned at `E:\tw\search-src\Search`, paths below under `Sources/Search/`.

**Tech Stack:**
- Plain JavaScript ES modules, Manifest V3: `declarativeNetRequest`, `scripting`, `webNavigation`, `storage`, `tabs`, `alarms`, `commands`, `omnibox`, `downloads`, `offscreen`, `debugger`.
- Node 24's built-in `node --test` for unit tests. Browser tests drive `chrome.exe --headless=new` over the DevTools protocol, using Node's built-in WebSocket. Nothing to install.
- Python and pytest for patches and the build, as in M1.

**Spec:** `docs/specs/2026-12-11-windows-browser-design.md`. Sections 6.3, 6.4, 7 (M2), 8; the network rule in section 4.

## Global Constraints

- The network rule (spec section 4):
  - Nothing leaves the PC unless the user triggered it.
  - The extension makes no request of its own at startup or on a timer.
  - `docs/network.md` gets a row for anything new.
- Defaults follow Search where Search says (spec 6, "Default"). Every off-by-default feature has a switch in Settings (spec 8).
- Reused Search code keeps Search's MIT notice ("Copyright (c) 2026 Office Commun") in the shipped licence file (spec 6, "Reuse"). Never use the name "Search" or its icon in the product.
- Shortcuts: ⌘ becomes Ctrl. Where Ctrl collides with a Chromium default, the builder proposes the mapping (spec 8).
- Tests run on this PC with no installs.
  - Python: `python -m pytest tests` from Git Bash.
  - Extension unit tests: `node --test "extension/test/*.test.js"`.
  - Browser tests: `node --test --test-concurrency=1 "tests/ext/*.test.js"`, driving `E:\tw\ucw\build\src\out\Default\chrome.exe` headless with `--load-extension`. Headless, so no windows appear.
- Files keep their own line endings: new files CRLF (the Write tool's default), existing files as they are.
- Commit messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **A site with a strict Content-Security-Policy.** Hidden elements, user CSS and the ad hiding rules must still apply. Inject through `chrome.scripting.insertCSS` or `adoptedStyleSheets`, never a `<style>` an inline-CSP would block. Test: Task 4 serves a page with `Content-Security-Policy: style-src 'none'`.
2. **Hosts that differ only by `www.` or case.** Search keys per-site data by the lowercased host without `www.`. Test: Task 2's `siteKey` tests.
3. **Per-site "off" for the blocker covering subdomains.** Search matches by suffix. Test: Task 3 turns it off for `example.test` and checks that `news.example.test` loads `doubleclick.net`.
4. **Pages that are not http(s).** `chrome://`, the new-tab page, `file:` and the Web Store refuse scripting. Features must fail quietly, not throw into the service worker. Test: Task 2's `canScript` tests, used by every feature.
5. **The service worker restarting.** MV3 workers stop after 30 s idle, so no state may live only in worker memory. Test: Task 7's idle-close test restarts the worker between alarm ticks.

---

## Rulings made while planning (Tom was asleep; listed again in the morning report)

- **Ad blocker scope = Search's built-in list.**
  - Included: the 52 domains, the hiding selectors, the per-site slots, the Reddit rules, and the YouTube and SoundCloud rules.
  - Not included: "Use my own filters" and filter subscriptions. They're off by default in Search, and the spec's 6.3 row doesn't name them. They're a follow-up.
  - Cost if wrong: one more task later; nothing to undo.
- **Reading mode's site-Markdown is left out.** Search took it out on 27 Nov 2026 and defaults it to off. It needs a Markdown renderer (Search's is 1,176 lines of Swift).
  - Cost if wrong: one task to port a renderer.
- **Live folders and unread counts on pins move to M3.** In Search both live on pins, which come with the window (spec 6.1).
  - Cost if wrong: none; they have nothing to attach to before M3.
- **New-tab wall:** Search's paintings were removed on 27 Nov 2026, so we ship Off, colour, gradient and own picture, the same as Search 1.0.28 does now. The extension overrides the new-tab page. With Off it shows a blank page in the theme's colour, as Search's blank tab does.
- **Address bar commands:** Chrome's extension omnibox API only hears text after a keyword. Commands run as `> settings`, `> history` and so on: type `>`, then a space or Tab.
  - Cost if wrong: an omnibox C++ patch in M3.
- **Ctrl+K for tab search:** asked for as Ctrl+K. If Chromium refuses it for an extension (it's the omnibox search shortcut), fall back to Alt+K and say so in `docs/shortcuts.md`.
- **Capture "Whole page"** uses the `debugger` permission's `Page.captureScreenshot` with `captureBeyondViewport`. Chromium shows a short "is debugging this browser" bar while it runs.
  - Cost if wrong: switch to scroll-and-stitch.
- **Local test build keeps version 159.0.8154.5801.** Changing `chrome/VERSION` would recompile much of the tree. The no-extension 5801 release is moved aside to `E:\tw\release\159.0.8154.5801-m1`. The next public build gets a new version anyway.

---

### Task 1: Patches that touch the same file in sequence

`extension.patch` and `update-launch.patch` both edit `chrome/installer/mini_installer/chrome.release`. Today `make_patches.make_all` diffs every edit against the pristine file, so the second patch would not apply after the first.

**Files:** Modify `scripts/make_patches.py`. Test `tests/unit/test_make_patches.py`.

**Interfaces:**
- Produces: `make_all(...)` returns, per patch, a diff whose "before" is the file as the previous patches in `patches/series` leave it.

- [ ] Write `test_second_patch_on_same_file_diffs_against_first`. Two fake patches A and B both edit `x.txt` (A appends `a\n`, B appends `b\n`). Applying A's diff, then B's, to the pristine text gives `pristine + "a\nb\n"`. B's diff must not contain `+a`.
- [ ] Run it: FAIL. B's "before" is pristine, so the hunk carries `a` as missing context.
- [ ] Implement: process patches in `series` order, keeping the current text per file.
- [ ] Run the whole of `tests/unit/test_make_patches.py`: PASS. The committed 158 fixtures and 159 patches still regenerate exactly.
- [ ] Commit.

### Task 2: Extension scaffold, settings and test harness

**Files:**
- Create:
  - `extension/manifest.json`, `extension/sw.js`;
  - `extension/lib/settings.js`, `extension/lib/site.js`;
  - `extension/settings/settings.html`, `extension/settings/settings.js`, `extension/settings/settings.css`;
  - `extension/icons/` (placeholder, a plain letter T; the real icon comes later);
  - `extension/test/settings.test.js`, `extension/test/site.test.js`;
  - `tests/ext/harness.js`, `tests/ext/scaffold.test.js`;
  - `scripts/ext_key.py` (makes the manifest key once; the private half is not kept: component extensions are not signed).

**Interfaces (produced, used by every later task):**
- `lib/settings.js`:
  - `DEFAULTS`: a frozen object mapping each key to its default.
  - `get(key) -> Promise<any>`, `set(key, value) -> Promise<void>`, `onChange(key, fn)`.
  - Stored in `chrome.storage.local` under `setting.<key>`.
- `lib/site.js`:
  - `siteKey(url: string) -> string | null`: lowercased host without a leading `www.`; `null` for non-http(s).
  - `matchesSite(host: string, site: string) -> boolean`: exact or dot-suffix.
  - `canScript(url: string) -> boolean`: http(s) only, not `chrome.google.com/webstore` or `chromewebstore.google.com`.
- `tests/ext/harness.js`:
  - `launch({extensionDir, args}) -> Promise<Browser>`, where `Browser` has `newPage(url)`, `evaluate(page, expr)`, `extensionWorker()`, `close()`.
  - `serve(routes) -> Promise<{origin, close}>`: a local HTTP server.
  - All hosts map to it with `--host-resolver-rules="MAP * 127.0.0.1"`.
  - The chrome path comes from `TRANDUIL_CHROME`, defaulting to `E:\tw\ucw\build\src\out\Default\chrome.exe`.
  - The profile is a fresh temporary folder.
  - Each test file skips when chrome is missing.

`DEFAULTS` (keys and values from Search unless marked):

| key | default | Search source |
|---|---|---|
| `shield` | `true` | `Prefs.swift` 2202 |
| `shield.paused` | `[]` | `Shield.swift` 83–119 |
| `hiding` | `true` | spec 6.3 |
| `hiding.shapes` | `false` | Curtain |
| `styles` | `true` | `sites.styles` |
| `reader` | `true` | spec 6.3 |
| `reader.look` | `"system"` | Reader |
| `tabs.search` | `true` | spec 6.3 |
| `tabs.close.after` | `0` (hours; choices 0, 12, 24, 168, 720) | `Prefs.swift` 55–71 |
| `home.theme` | `"off"` (off, colour, gradient, image) | `HomeTheme.swift` |
| `home.colour` | `"#E8DFD0"` | |
| `home.gradient` | `["#E9B8A0", "#8E86B8", 150]` | |
| `pages.dusk` | `false` | |
| `commands` | `true` | |
| `pages.capture` | `true` | |
| `pages.capture.copyOnly` | `false` | |

Tests:
- [ ] `extension/test/site.test.js`:
  - `siteKey("https://WWW.Example.com/a")` is `"example.com"`;
  - `siteKey("chrome://settings")` is `null`;
  - `matchesSite("news.example.test", "example.test")` is true;
  - `matchesSite("badexample.test", "example.test")` is false;
  - `canScript("https://chromewebstore.google.com/x")` is false;
  - `canScript("file:///c:/a")` is false.
- [ ] `extension/test/settings.test.js`, using a stub `chrome.storage.local` with an in-memory map:
  - `get` returns `DEFAULTS[key]` when nothing is stored;
  - `set` then `get` round-trips;
  - `DEFAULTS` is frozen;
  - every key in the table above is present with the value shown.
- [ ] `tests/ext/scaffold.test.js`:
  - the extension loads (`extensionWorker()` resolves);
  - the settings page at `chrome-extension://<id>/settings/settings.html` shows one switch per boolean default, and a select for `tabs.close.after` and `home.theme`.
- [ ] Watch each fail, implement, watch each pass. Commit.

Manifest:
- name "Tranduil", `manifest_version` 3;
- `key` from `ext_key.py`;
- `options_ui.page` = `settings/settings.html`, `open_in_tab` true;
- permissions grow per task;
- `host_permissions` `["<all_urls>"]`.

### Task 3: Ad and tracker blocker

Port of `Shield.swift`, `YouTubeAds.swift`, `SoundCloudAds.swift` and `AdWalls.swift`.

**Files:**
- Create:
  - `extension/shield/lists.js`: the domains, `slots`, `slotsBySite` and `reddit` copied verbatim from `Shield.swift` 161–228, plus the YouTube and SoundCloud rule data;
  - `extension/shield/build.mjs`: writes `extension/shield/rules.json` (DNR static ruleset) and `extension/shield/cosmetic.json`;
  - `extension/shield/shield.js`: per-site off and cosmetic injection;
  - `extension/shield/youtube.js`, `extension/shield/adwalls.js`: MAIN-world scripts lifted from Search;
  - `extension/test/shield.test.js`, `tests/ext/shield.test.js`.

**Interfaces:**
- `toDnr(domain: string, id: number) -> Rule`:
  - `{id, priority: 1, action: {type: "block"}, condition: {requestDomains: [domain], domainType: "thirdParty"}}`.
  - `requestDomains` covers subdomains, which matches Search's `([^/]+\.)?`.
- `pausedRule(site, id)`:
  - `{priority: 2, action: {type: "allowAllRequests"}, condition: {requestDomains: [site], resourceTypes: ["main_frame", "sub_frame"]}}`, as a dynamic rule.
- `cosmeticFor(host) -> string`: the CSS for a host. Generic slots plus matching `slotsBySite` and Reddit, as `sel { display: none !important }`.

Tests:
- [ ] Unit:
  - `rules.json` has exactly one block rule per domain in `lists.js` (52 plus YouTube and SoundCloud);
  - `build.mjs` run twice gives identical bytes, and the committed `rules.json` equals a fresh build;
  - `cosmeticFor("www.cnn.com")` contains `.ad-slot-header__wrapper`;
  - `cosmeticFor("example.com")` doesn't.
- [ ] Browser (local server, all hosts mapped to it):
  - a page on `site.test` loads `https://doubleclick.net/x.js` (served over http by the harness: use `http://` URLs throughout); the server records no request for it;
  - the same page's `<div class="adsbygoogle">` computes `display: none`;
  - with `site.test` paused, through the settings function `shield.pause(site)`, the request reaches the server, including from `news.site.test` (Review Focus 3);
  - with `shield` off, nothing is blocked.
- [ ] Implement, pass, commit. Static ruleset `shield` is enabled when the setting `shield` is true, via `updateEnabledRulesets`.

### Task 4: Hide anything and your own CSS per site

Port of `Curtain.swift` (`Veiling` 267–888) and `SiteStyles.swift` 74–97.

**Files:**
- Create:
  - `extension/hide/picker.js`: content script, lifted from `picker` 416–887; `postMessage` becomes `chrome.runtime.sendMessage`;
  - `extension/hide/marks.js`: lifted from 320–412, the print/family re-check;
  - `extension/hide/hidden.html`, `extension/hide/hidden.js`: the "Hidden on this site" list;
  - `extension/styles/editor.html`, `extension/styles/editor.js`;
  - `extension/lib/inject.js`;
  - tests.

**Interfaces:**
- `veilCss(veils: Veil[]) -> string`: one rule per veil, `:is(sel):not(#office-veiled):not(#office-veiled):not(#office-veiled) { display: none !important }` (Search's specificity trick). Rename the marker to `#tranduil-veiled`.
- Storage: `hidden.<siteKey>` holds a `Veil[]`; `style.<siteKey>` holds a CSS string.
- `inject.js`:
  - on `webNavigation.onCommitted`, for frame 0 where `canScript`, `chrome.scripting.insertCSS({target: {tabId, frameIds: [0]}, css, origin: "USER"})`;
  - this covers hidden elements, user CSS and cosmetic ad rules (Task 3 uses this too);
  - user CSS goes in with origin `AUTHOR`, so it behaves like the site's own sheet, as in Search.
- Commands:
  - `hide-pick` Ctrl+Shift+H;
  - `hide-list` Ctrl+Shift+U;
  - "Edit Site Style…" is in the extension's context menu (no default key, as in Search).

Tests:
- [ ] Unit:
  - `veilCss([{selector: "#a"}])` gives the rule above;
  - an empty list gives `""`.
- [ ] Browser:
  - store a veil for `site.test` and load the page; `#ad` is hidden before `load` fires (checked in a `DOMContentLoaded` listener);
  - the same on a page served with `Content-Security-Policy: style-src 'none'` (Review Focus 1);
  - user CSS `body { color: rgb(1, 2, 3) }` applies;
  - the picker, started by sending the `hide-pick` command message and given a click at `#ad`'s centre, stores a veil whose selector is `#ad`.
- [ ] Implement, pass, commit.

### Task 5: Reading mode

Port of `Reader.swift` 18–456 and 560–622.

**Files:** Create `extension/reader/extract.js` (the extraction function, lifted), `extension/reader/reader.css` (from 18–82) and tests.

**Interfaces:**
- `extract(doc: Document) -> {title, byline, html} | null`.
- Search's rules:
  - candidates `article, main, [role=main], .post, .entry, .article, .content, #content, div, section`;
  - score = sum of `<p>` text length × (1 − link-text ratio);
  - at least 2 paragraphs and 400 letters;
  - the inner element wins unless the outer one scores over 1.25× higher.
- Command `reader` Ctrl+Shift+R. It toggles; leaving reloads the page.
- Look: `reader.look`; `system` follows `prefers-color-scheme`.

Tests:
- [ ] Browser:
  - a fixture article (5 paragraphs, a nav of 20 links, a footer) gives `html` containing every paragraph and no nav link;
  - a page with one 100-letter paragraph returns `null`, and the command leaves the page alone.
- [ ] Implement, pass, commit.

### Task 6: Tab search by name

From `Browser.swift` 9990–10020 and 10403–10425.

**Files:** Create `extension/tabs/search.js` (pure ranking), `extension/tabs/switcher.html` and `extension/tabs/switcher.js` (a small popup window), and tests.

**Interfaces:**
- `findTabs(tabs, query, currentId) -> Tab[]`.
- Matching: lowercased substring on title and on the URL without scheme and `www.`.
- Excluded: the current tab and `about:blank`, `chrome://newtab` tabs.
- Order: `lastAccessed`, newest first.
- 6 results when the query is empty, otherwise 3.
- A last row "Open “query”" opens a new tab. The first result is preselected.
- Command `tabs-search` Ctrl+K (fallback Alt+K; see rulings).

Tests:
- [ ] Unit:
  - the ranking and limits as listed;
  - `findTabs(..., "MAIL")` matches the title "Inbox - Mail".
- [ ] Browser:
  - `chrome.commands.getAll()` shows `tabs-search` with a non-empty shortcut. Record which one in `docs/shortcuts.md`.
- [ ] Implement, pass, commit.

### Task 7: Close tabs left alone

From `Closing.swift`.

**Files:** Create `extension/tabs/idle.js` and tests.

**Interfaces:**
- `toClose(tabs, now, afterHours) -> number[]`. A tab stays if any of these holds:
  - `afterHours` is 0;
  - it's active;
  - it's pinned;
  - it's grouped (`groupId !== -1`);
  - it's audible;
  - it's incognito;
  - its URL is blank.
- Otherwise a tab closes when `now - lastAccessed >= afterHours h`.
- An alarm `idle-close` runs every 5 minutes, only while the setting is non-zero. All state lives in storage or comes from `chrome.tabs`, never in worker memory (Review Focus 5).
- Settings label: "Close tabs you leave alone". Choices: Never, After 12 hours, After a day, After a week, After a month.

Tests:
- [ ] Unit:
  - each exemption;
  - an 11 h-idle tab stays at 12 h;
  - a 13 h-idle tab goes.
- [ ] Browser:
  - with the setting at 12 and a tab whose `lastAccessed` is faked old (the test hook `idle.closeNow(now)` takes `now`), the tab closes;
  - the same after the worker is stopped and restarted (Review Focus 5).
- [ ] Implement, pass, commit.

### Task 8: New-tab wall

From `HomeTheme.swift`.

**Files:** Create `extension/newtab/newtab.html`, `extension/newtab/newtab.js`; `chrome_url_overrides.newtab`.

**Interfaces:**
- `background(theme, colour, gradient, image) -> string`: a CSS `background` value.
  - off: `""` (the page uses the browser's light or dark background colour);
  - colour: the colour;
  - gradient: `linear-gradient(<deg>deg, a, b)`;
  - image: `url(<data URL>) center / cover`.
- The image is stored as a data URL in `storage.local`. The `unlimitedStorage` permission allows that.
- Presets for gradients: Dusk, Sea, Peach, Mint, Mono. The values are in `HomeTheme.swift`.

Tests:
- [ ] Unit: each theme's output.
- [ ] Browser:
  - a new tab shows the extension page;
  - with `home.theme` = colour, `body` background is `rgb(232, 223, 208)`.
- [ ] Implement, pass, commit.

### Task 9: Darken pages that stay light

Port of `Dusk.swift` 167–735 and `DuskColours.swift`.

**Files:** Create `extension/dusk/dusk.js` (page script, lifted; Search's `config` comes from the worker), `extension/dusk/colours.js` (lifted colour engine) and tests.

**Interfaces:**
- `isLight(pixels: Uint8ClampedArray) -> boolean`: over half the pixels have relative luminance above 0.35.
- Measurement uses `chrome.tabs.captureVisibleTab`, scaled to 48 px wide in an `OffscreenCanvas`.
- It runs only when `pages.dusk` is on and `prefers-color-scheme: dark`.
- `docs.google.com` is left alone.
- Commands: "Darken This Site", "Pause Darkening" (no default key; Ctrl+Shift+D is Chromium's bookmark-all).

Tests:
- [ ] Unit:
  - `isLight` on all-white is true;
  - on all-black, false;
  - a 50/50 split is false (over half, not half);
  - the text, background and border lightness formulas at l = 0, 0.5, 1 match `DuskColours.swift`'s formulas.
- [ ] Browser:
  - with `--force-dark-mode` and the switch on, a white page's `html` gets a computed background darker than `rgb(128,128,128)`;
  - with the switch off, it stays white.
- [ ] Implement, pass, commit.

### Task 10: Address bar commands

From `AddressCommands.swift`.

**Files:** Create `extension/omni/commands.js` and tests.

**Interfaces:**
- `COMMANDS`: the word table from `AddressCommands.swift`.

| Words | Opens |
|---|---|
| settings, preferences | `chrome://settings` |
| new tab | new tab |
| new private tab, private tab | new incognito window |
| bookmarks | `chrome://bookmarks` |
| history | `chrome://history` |
| downloads | `chrome://downloads` |
| passwords | `chrome://password-manager` |

- `new space` and `toggle sidebar` wait for M3.
- `suggest(text) -> {content, description}[]`: up to 4, by prefix, then abbreviation, then edit distance ≤ 1 from 3 letters.
- `run(text)`: only an exact word runs.
- `omnibox.keyword` is `>`.

Tests:
- [ ] Unit:
  - `suggest("hist")` first is history;
  - `suggest("histroy")` offers history;
  - `run("histroy")` does nothing;
  - `run("history")` opens `chrome://history`.
- [ ] Implement, pass, commit.

### Task 11: Capture a page as an image

From `Snap.swift`.

**Files:** Create `extension/capture/overlay.js` (lifted, 223–498), `extension/capture/capture.js` and `extension/capture/offscreen.html` (clipboard), plus tests.

**Interfaces:**
- Area and element: `captureVisibleTab` cropped to the rectangle times `devicePixelRatio`.
- Whole page: `chrome.debugger` `Page.captureScreenshot {captureBeyondViewport: true}`, capped at 30,000 CSS px tall.
- Saved with `chrome.downloads.download` as `Capture YYYY-MM-DD at HH.MM.SS.png`, unless `pages.capture.copyOnly`. Always copied to the clipboard through the offscreen document.
- `captureName(date) -> string`.

Tests:
- [ ] Unit: `captureName(new Date(2026, 11, 13, 9, 5, 7))` is `"Capture 2026-12-13 at 09.05.07.png"`.
- [ ] Browser: whole-page capture of a 3,000 px tall page gives a PNG whose height is 3,000 × the device pixel ratio.
- [ ] Implement, pass, commit.

### Task 12: Build it in: extension.patch, tbuild stage, Chromium defaults

**Files:**
- Modify:
  - `scripts/edits.py`: `extension_component_loader(text)`, `extension_release(text, dirs)`;
  - `scripts/make_patches.py`;
  - `patches/series`: add `extension.patch` last;
  - `scripts/tbuild.py`: stage `copy_extension` after `build_updater`.
- Create:
  - `branding/initial_preferences.json`;
  - tests in `tests/unit/test_extension_patch.py`, `tests/unit/test_tbuild.py`.

**Interfaces:**
- `extension_component_loader`: at the end of `AddDefaultComponentExtensionsWithBackgroundPages`, after the anchor `  AddContextualTasksExtension();\n`, add a line that loads the folder:

```cpp
  // Tranduil: the built-in extension, shipped in <version>\resources\tranduil.
  AddOrReplace(TranduilExtensionDir());
```

  Here `TranduilExtensionDir()` returns `DIR_RESOURCES/tranduil`.
- `extension_release(text, dirs)`: one line per folder of the extension, `resources\tranduil\<dir>\*.*: %(VersionDir)s\resources\tranduil\<dir>\`, plus `initial_preferences: %(ChromeDir)s\`. `dirs` is computed from `extension/`.
- `stage_copy_extension(args)`:
  - runs `node extension/shield/build.mjs --check`;
  - mirrors `extension/` minus `test/` into `OUT/resources/tranduil`;
  - copies `branding/initial_preferences.json` to `OUT/initial_preferences`.
- `initial_preferences.json`, spec 6.4 and 6.5. Each key is checked against Chromium 159's pref names before use; any that don't exist are dropped and noted.
  - `search.suggest_enabled` false;
  - `https_only_mode_enabled` true;
  - `profile.cookie_controls_mode` 1;
  - `performance_tuning.high_efficiency_mode.state` 1 (Memory Saver);
  - auto picture-in-picture: check `chrome://flags` in 159 and set if a pref exists.

Tests:
- [ ] Unit:
  - `extension_component_loader` adds one `AddOrReplace` after the anchor and fails with `FieldNotFound` when the anchor is missing;
  - `extension_release` lists every folder;
  - `plan_stages` puts `copy_extension` before `repack_installer`;
  - the stage leaves no `test` folder in the copy.
- [ ] Regenerate patches with `make_patches.py`. `test_committed_patches_regenerate_exactly` passes.
- [ ] Build:
  1. move `E:\tw\release\159.0.8154.5801` to `...-m1`;
  2. apply `extension.patch` to `E:\tw\ucw\build\src`;
  3. run `tbuild.py --rev 1 --sign test --base-url http://127.0.0.1:8765 --resume`;
  4. expect `release ready`.
- [ ] Commit.

### Task 13: Ship checks and docs

**Files:**
- Modify `docs/network.md`, `docs/build-notes.md`, `docs/RELEASING.md`, and the licence file the installer ships, adding Search's MIT notice.
- Create `docs/shortcuts.md` and `tests/e2e/test_extension.py`.

Tests:
- [ ] `test_extension.py`, run from the Terminal panel with `run-e2e-159.ps1`:
  - after install and one launch, `<VersionDir>\resources\tranduil\manifest.json` exists;
  - the profile's `Preferences` shows the extension's ID under `extensions.settings` with location 5 (component);
  - the `initial_preferences` values are in the new profile.
- [ ] Re-run `test_install.py`, `test_network_audit.py` and `test_update.py` against the new build. The network audit still allows only the hosts in `docs/network.md`; the extension adds none.
- [ ] Full suites: `python -m pytest tests`, `node --test "extension/test/*.test.js"`, `node --test --test-concurrency=1 "tests/ext/*.test.js"`.
- [ ] Final whole-branch review by a fresh reviewer. Fix Critical and Important findings test-first.
- [ ] PR, merge, and update local main.
