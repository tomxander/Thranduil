# Windows browser on ungoogled-chromium: design

Date: 11 Dec 2026 · Status: approved by Tom, 11 Dec 2026 · Name: **Tranduil** (Tom, 11 Dec 2026; icon to come)

**Ownership.** Tranduil is Tom's personal project, published on Tom's own website. It has nothing
to do with Acsia Technologies: no Acsia name, brand, budget or review. It is not affiliated with
Office Commun, and Office Commun will not be contacted (Tom's decision).

**Team.** Tom and Claude. That means one part-time human, so the plan automates builds early
and keeps the patch set small enough for one person to rebase.

## 1. Intent and the why

Tom wants a public Windows browser that keeps what makes **Search** what it is, built on
**ungoogled-chromium**.

- **Search** is a macOS browser by Office Commun (`github.com/driceroland/Search`, MIT licence,
  version 1.0.28, 9 Dec 2026). It is built on WebKit and written in Swift.
- The Windows browser is a new product. It is **not** a port: none of Search's Swift code can run
  on Chromium. What carries over is Search's design, behaviour and principles.
- It is for **public release**. That means signed installers, an auto-updater, and shipping
  Chromium security updates quickly for as long as the browser is offered.

## 2. What "what makes Search, Search" means

These are taken from Search's README, CONTRIBUTING.md and searchbrowser.app (read 11 Dec 2026).

- **Nothing in the way.** One address field, a row of tabs and the page. No start page, no
  suggestion sidebars, no account, nothing asking for attention.
- **Tabs in a folding left column**, or across the top if the user prefers. Pins show as a letter
  or an icon. Spaces are sets of tabs, each with its own colour.
- **Built-in, not installed:** ad blocking, hide anything, reading mode and floating video work
  from the first launch.
- **Quiet:** no telemetry, no analytics, no crash reports, no AI by default, no server of ours.
- **New features are off by default** (Search's CONTRIBUTING.md). Anything that changes how the
  browser looks or behaves is the smallest version that does the job, off until the user turns
  it on in Settings, and mentioned on the welcome screens if it is a big feature.

## 3. Goals, non-goals, anti-goals

**Goals**

1. A signed, auto-updating Windows 10/11 x64 browser, rebranded from ungoogled-chromium.
2. Search's look: a folding left column with spaces, pins and a top/side tab toggle, and a
   stripped-down window with one address field.
3. Search's built-in features (section 6, groups 1 and 2), on by default where Search has them
   on, off by default otherwise.
4. Security updates shipped within **7 days** of each upstream ungoogled-chromium-windows
   release (Tom, 11 Dec 2026). Security beats features: a release may ship with a feature
   switched off to meet the deadline, so every patch is built to be droppable behind a switch.

**Non-goals**

- Matching Search's size or memory claims (16 MB, 42 MB). A Chromium browser cannot. For
  reference, searchbrowser.app measures Helium (also built on ungoogled-chromium) at 353 MB on
  disk and 276 MB of memory at rest.
- macOS, Linux, ARM64 Windows and mobile, in this design.
- iCloud, Handoff, Apple Passwords and AppleScript (see 6.5).
- Widevine DRM. ungoogled-chromium cannot license it, so Netflix-type DRM video will not play.
  This must be stated plainly on the download page.

**Anti-goals (a failure even if the browser works)**

- Anything that phones home: telemetry, analytics, crash upload, or Google services coming back
  in through a patch.
- Falling behind on Chromium security releases. A stale public browser is worse than none.
- Using Search's name or icon. Its README reserves "Search" and the icon to Office Commun.
- A patch set so large that each Chromium update takes more than a day of human work.

## 4. Constraints

- **Licences:** Search is MIT, so its copyright notice must be kept wherever its code or assets
  are reused. Chromium and ungoogled-chromium are BSD-3-Clause plus third-party licences, and the
  installer must ship their notices. "Chromium" may describe the engine but must not be the
  product name.
- **Build machine (checked 11 Dec 2026):** Ryzen 7 5800X (16 threads), 32 GB RAM.
  - Free disk: C: 3 GB, D: 41 GB, E: 111 GB, F: 7 GB.
  - C: does not have room to install the Visual Studio build tools; that needs freeing space
    first.
  - E: is the only drive with room for a Chromium checkout and build, and even that is tight.
    [UNVERIFIED: exact disk need for ungoogled-chromium-windows; Chromium generally needs about
    100 GB.]
  - Full build time is estimated at 6 to 10 hours. [UNVERIFIED]
- **Toolchain:** whatever ungoogled-chromium-windows's README requires at the chosen version.
  [VERIFY: Visual Studio 2022 version, Windows SDK version; SDK 10.0.26100 is already
  installed.] Python 3.15, Node and Git are present; Ninja and clang-cl are fetched by the
  build.
- **Code signing:** Windows SmartScreen will warn on unsigned or new-reputation installers.
  Azure Trusted Signing (about $10 a month [UNVERIFIED current price]) or an OV/EV certificate is
  needed, in Tom's own name. Tom holds the updater's signing key.
- **Budget:** not yet set. Before M1 Tom needs to fund code signing and probably more build disk
  (a new drive or cloud builds), because E: is tight.

### Network rule (Tom, 11 Dec 2026)

Nothing contacts any server in the background except what this list allows:

- **User-triggered contact is allowed.** Examples: installing an extension from the Chrome Web
  Store, or a page the user asks for.
- **Allowed in the background:**
  - the daily update check to Tom's website;
  - certificate revocation list updates (restored from Chromium, because a public browser needs
    them);
  - updates to extensions the user installed;
  - ad-block filter-list updates.
- **Safe Browsing:** off by default, offered as a switch in Settings.
- **Everything else is blocked**, including telemetry, crash upload and Google services.
- **The website publishes a "what leaves your PC" table**, modelled on Search's README privacy
  table, and it is kept accurate on every release.

## 5. Approaches considered

| | Approach | Trade-off |
|---|---|---|
| A | Full patch set on ungoogled-chromium-windows | Total control. Every feature lives in C++, so each Chromium update means rebasing a large patch set. |
| B | Repackage the stock ungoogled-chromium builds with an extension and policies | Ships in weeks, but can't change the window frame or tab strip, so it can't look like Search. Ruled out. |
| **C** | **Thin patches plus a built-in extension (chosen by Tom, 11 Dec 2026)** | C++ patches only for what Chromium alone can change (window, tab column, spaces, branding, updater). Everything else lives in a bundled extension that survives Chromium updates. |

**Why C:** it gets Search's look (which B can't) while keeping the per-update rebase small
(which A can't).

## 6. Feature map

**Scope (Claude's call):** a snapshot of Search 1.0.28. This section is the complete v1 list.
New Search features are considered only after v1 ships.

**Reuse (Claude's call):** where Search's JavaScript or CSS fits the built-in extension (ad
blocker rules, hide-anything, reading mode, darken pages), reuse it and keep Search's MIT
copyright notice in the shipped licence file.

Each feature is placed in one layer:

- **P**: a C++ patch on Chromium.
- **E**: the built-in extension.
- **D**: Chromium defaults, policies or branding.

**Default** is on or off at first launch, following Search where Search says.

### 6.1 Window and tabs (P). This is the identity of the product.

| Feature | Notes | Default |
|---|---|---|
| Tab column on the left that folds to icons (Ctrl+S) | Vertical tab strip. If upstream Chromium has shipped vertical tabs, build on it rather than replace it. [VERIFY upstream status] | On |
| Tabs on the side or on top (Ctrl+Shift+S) | Toggle between the column and Chromium's normal strip | Side |
| Pins as a letter or an icon, pin folders | Pinned tabs live at the top of the column | On |
| Spaces: sets of tabs, each with a colour; switching spaces | New model, not in Chromium. The largest patch. Spaces persist across restarts | Off (a switch in Settings, as in Search) |
| One-field window | Hide the toolbar except the address field; back, forward and reload by keyboard and right-click | On |
| Glass window | Mica or acrylic on Windows 11 | Off |
| Split view | Use upstream's if it exists [VERIFY]; otherwise a patch | Off (a switch, as in Search) |
| Peek at a link | Link opens in a panel over the page | Off |
| Links from other apps open in a small window | Off |
| Swipe back closes a tab a link opened | Touchpad only | On |

### 6.2 Shipping (P and D)

| Item | Notes |
|---|---|
| Branding | Name, icons, About page, user-agent product token unchanged from Chromium (for site compatibility) |
| Auto-updater | Checks once a day, downloads, verifies the signature, swaps in on the next launch, never restarts on its own (as Search does). Mechanism left to the builder. Must make no other network requests |
| Chrome Web Store installs | ungoogled-chromium blocks these by default. Make "Add to [NAME]" work from the store page |
| Installer | Signed per-user installer, plus winget and Scoop manifests (in place of Homebrew) |
| Importers | Chromium already imports from Chrome, Edge and Firefox. Add Arc, Dia, Zen and Brave where they store data on Windows [VERIFY which exist on Windows], with Arc's spaces, pins and folders mapping to ours |

### 6.3 Built-in extension (E)

Ships inside the browser as a component extension, can't be removed, and is updated with the
browser.

| Feature | Shortcut | Default |
|---|---|---|
| Ad and tracker blocker, before the page loads, off per site | | On |
| Hide anything, kept per site, applied before first paint | Ctrl+Shift+H, Ctrl+Shift+U to list | On |
| Your own CSS per site | | On (no effect until used) |
| Reading mode, including a site's own Markdown | Ctrl+Shift+R | On |
| Tab switcher by name | Ctrl+K | On |
| Close tabs left alone after a chosen time | | Off |
| Live folders (pin folder filled from a site's feed) | | Off |
| Unread counts on pins | | Off |
| New-tab wall: painting, colour, gradient or own picture | | Off |
| Darken pages that stay light | | Off |
| Address bar commands | | On |
| Capture a page as an image | | On |

### 6.4 Already in Chromium (D: settings or preset defaults)

Tab groups, profiles, private windows, passkeys (Windows Hello), the password manager with
Windows Hello before filling, per-site zoom, site keywords, any search engine, HTTPS-first,
third-party cookie blocking, find on page, history, downloads, bookmarks bar, DevTools, reopen
closed tab, sleeping tabs and keeping a site awake (Memory Saver and its exceptions), media
controls, picture-in-picture, light and dark.

To change from Chromium's behaviour to match Search:

- Address-field suggestions come from local history only by default. Nothing typed is sent
  until Enter.
- Video floats automatically when you leave a playing tab. [VERIFY how far upstream auto-PiP
  goes; patch only if it falls short.]

### 6.5 Needs a service or a decision

| Item | Proposal |
|---|---|
| Translate | ungoogled-chromium removes Google Translate. **Not in v1** (Claude's call, following the earlier suggestion). Later: on-device translation, so nothing leaves the PC |
| Default search engine | A choice screen on first launch, with no default chosen for the user (Claude's call). Nothing typed reaches the engine before Enter |
| Sync | Instead of iCloud, sync tabs, pins, spaces and bookmarks through a folder the user picks (OneDrive, Dropbox), matching Search's "Sync Macs through a folder". No server of ours |
| Let coding agents use the browser | Chromium's remote debugging plus a permission prompt and an "agent connected" pill with Stop. Off; developer setting |
| AI ("On this Mac" engine in Search) | Out of v1 (Search ships it off by default) |

**Dropped:** iCloud, Handoff, Apple Passwords, AppleScript, the iPhone app. DevTools replaces
Web Inspector.

## 7. Release order

Each milestone ends in something that can ship.

1. **M1, can we ship at all:** a toolchain on this PC, an ungoogled-chromium-windows build
   reproduced, branding, a signed installer, the auto-updater, and one end-to-end security
   update rehearsed. Nothing Search-like yet. This proves the anti-goal "falling behind" can be
   avoided.
2. **M2, the built-in extension:** section 6.3 plus the 6.4 defaults. Shippable as a public beta.
3. **M3, the window:** section 6.1 (column, pins, side/top toggle, one-field window), then
   spaces.
4. **M4, the rest:** importers, Chrome Web Store installs, folder sync, peek, agents.
   Translate comes after v1.

## 8. Left to the builder

- Patch format and layout. Follow ungoogled-chromium's own `patches/` and `series` convention.
- Updater mechanism and update-feed hosting, within section 6.2's rules.
- Which ad-block engine and filter lists the extension uses, as long as blocking happens before
  requests are made and lists update without any other phone-home.
- Build automation: this PC first; paid CI only if M1 shows it is needed.
- Settings UI structure, as long as every off-by-default feature has a switch.
- Windows shortcut mapping: ⌘ becomes Ctrl throughout. Where Ctrl collides with a Windows or
  Chromium default (for example Ctrl+S save, Ctrl+K search), the builder proposes the mapping.

## 9. Open (for Tom)

1. The icon (to be created later).
2. The M1 budget: code signing and build disk.
3. The name's spelling and clearance. Tom wrote "Tranduil", but the project folder is
   "Thranduil". "Thranduil" is a Tolkien character, so check the name for trademark conflicts
   before launch. [VERIFY]

---

## VERIFICATION LIST

| Item | Source | Confidence | Human check before external use? |
|---|---|---|---|
| Search is MIT, © 2026 Office Commun | LICENSE in the cloned repo (commit 258ef5b, 9 Dec 2026) | High | No |
| "Search" name and icon reserved; rename forks | Search README | High | No |
| Search v1.0.28, 9 Dec 2026 | Repo VERSION, DMG Info.plist, searchbrowser.app | High | No |
| ~314,000 lines of Swift (README says ~42,000) | `wc -l` on the repo's .swift files, 11 Dec 2026 | High | No |
| Search 16 MB / 42 MB memory; Helium 353 MB / 276 MB | searchbrowser.app compare section (their measurement, M3 Pro, 25–27 Nov 2026) | Medium (third-party claim) | Yes, if quoted publicly |
| Feature list in section 6 | searchbrowser.app feature section and README, read 11 Dec 2026 | High | No |
| "New features off by default" principle | Search CONTRIBUTING.md | High | No |
| Build PC specs and free disk | Checked on this PC, 11 Dec 2026 | High | Recheck before M1 |
| Chromium build ~100 GB, 6–10 h | General knowledge | Low | Yes |
| Azure Trusted Signing ~$10/month | General knowledge | Low | Yes |
| ungoogled-chromium blocks Chrome Web Store installs and removes Translate | General knowledge of the project | Medium | Yes |
| Widevine unavailable to ungoogled-chromium forks | General knowledge | Medium | Yes |
| Upstream Chromium split view, vertical tabs and auto-PiP status | Not checked (knowledge to June 2026) | Low | Yes, before M3 |
| Arc, Dia, Zen and Brave data locations on Windows | Not checked | Low | Yes, before M4 |
| Tom's decisions (name, ownership, team, 7-day clock, network rule, no Office Commun contact) | Tom in chat, 11 Dec 2026 | High | No |
| "Thranduil" is a Tolkien character name with possible trademark exposure | General knowledge | Medium | Yes, a trademark search before launch |
