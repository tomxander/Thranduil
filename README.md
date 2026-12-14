# Tranduil

Tranduil is a Windows browser built on ungoogled-chromium.
It follows the design of Search, a macOS browser: one address field, tabs in a folding column on
the left, built-in blocking and reading tools, and no telemetry.

It is a new product, not a port. Search is built on WebKit in Swift; Tranduil carries over its
design, behaviour and principles onto Chromium, and reuses some of Search's in-page JavaScript and
CSS where it fits.

## Status

Pre-release. There is no public download yet. Builds so far are signed with a test certificate
only, for local testing.

| Milestone | What it covers | State |
|---|---|---|
| M1 | Shipping pipeline: build, branding, signed installer, auto-updater, a rehearsed security update | Done |
| M2 | The built-in extension: blocking, hiding, reading mode and the other in-page features | Done |
| M3a | The window, on Chromium's own vertical tabs: tabs on the side, one-field toolbar, letter pins | Done |
| M3b | Search's look, spaces, pin folders, swipe back, and the default-off window features | In progress |
| M4 | Importers, Chrome Web Store installs, folder sync, peek, agents | Not started |

The design and milestones are in
[docs/specs/2026-12-11-windows-browser-design.md](docs/specs/2026-12-11-windows-browser-design.md).
What each milestone delivered is in [docs/superpowers/plans/](docs/superpowers/plans/).

Target platform: Windows 10 and 11, x64. Per-user install, no admin rights needed.

## Features

What exists in the code today. Anything marked "off" has a switch in Settings.

### Window

- Tabs in a column on the left by default, using Chromium 159's vertical tab strip.
- The column folds to icons, and Ctrl+Shift+S moves tabs between the side and the top.
- A pinned tab without an icon shows the first letter of its site.
- The toolbar is the address field. Back, forward, reload and home are hidden; they still work by
  keyboard and from the page's right-click menu.
- Pressing Back in a tab that a link opened takes you back to the tab you came from.
- Split view comes from Chromium as it is.

### Built-in features

These ship inside the browser as a component extension. It can't be removed and updates with the
browser.

| Feature | Default |
|---|---|
| Ad and tracker blocker, with a per-site off switch | On |
| Hide anything on a page, kept per site, with a list of what's hidden | On |
| Your own CSS per site | On (no effect until used) |
| Reading mode | On |
| Tab search by name | On |
| Close tabs you leave alone (after 12 hours, a day, a week or a month) | Off |
| New-tab background: colour, gradient or your own picture | Off |
| Darken pages that stay light (when Windows is in dark mode) | Off |
| Address bar commands, such as `> history` or `> settings` | On |
| Capture a page, an area or an element as an image | On |

The blocker's list is built in and updates with the browser. It downloads no filter lists.

### Privacy defaults

- No telemetry, analytics or crash upload. ungoogled-chromium removes them, along with Google
  services.
- Address-field suggestions come from your own history. Nothing you type is sent to your search
  engine until you press Enter.
- Safe Browsing is off.
- The built-in extension makes no network request at startup or on a timer.

## Keyboard shortcuts

Tranduil follows Search's shortcuts with Ctrl in place of ⌘, except where Chromium keeps a key for
itself. The full table, with the reason for each difference, is in
[docs/shortcuts.md](docs/shortcuts.md).

| Action | Keys |
|---|---|
| Move tabs between the side and the top | Ctrl+Shift+S |
| Fold the tab column to icons | Ctrl+Shift+L |
| Hide elements on the page | Ctrl+Shift+H |
| List what's hidden on this site | Ctrl+Shift+U |
| Reading mode | Alt+R |
| Search tabs | Alt+K |
| Address bar commands | Type `>` and a space in the address field |
| Back, forward, reload | Alt+Left, Alt+Right, F5 or Ctrl+R |

Darkening, site styles and capture are in the page's right-click menu. The built-in extension's
keys can't be changed yet.

## Privacy

Nothing contacts a server in the background except:

- the CRLSet certificate revocation check and download;
- Tranduil's own update check (test builds use a local feed; the public host is not chosen yet);
- updates to extensions you installed yourself.

Everything else waits for you: a page you open, or a search after you press Enter. The full
"what leaves your PC" table, with how each row is measured, is in
[docs/network.md](docs/network.md). An end-to-end test (`tests/e2e/test_network_audit.py`)
starts a fresh install, leaves it idle and records every connection.

## Building from source

Building needs Windows and a lot of disk. On the development machine, a full build of Chromium
159 took about 7 hours.

Requirements:

- Visual Studio 2022 Build Tools with the C++ desktop workload, plus the components
  `VC.Tools.x86.x64`, `VC.ATLMFC` and the Windows SDK. Chromium 159 needs Windows SDK
  10.0.28000.
- Debugging Tools for Windows.
- Python, with the packages in [requirements-dev.txt](requirements-dev.txt).
- Go 1.23 or later, for the updater.
- Git and 7-Zip.
- Disk: `scripts/check_env.py` asks for 110 GB free on the build drive and 8 GB on C:.

The scripts currently expect the build work folder at `E:\tw`.

Steps:

1. Check the machine:

   ```
   python scripts/check_env.py
   ```

2. From an x64 Developer Command Prompt for VS 2022, build a test-signed release:

   ```
   python scripts/tbuild.py --rev 1 --sign test --base-url http://127.0.0.1:8765
   ```

   `tbuild.py` runs every stage from the pinned upstream to a signed release folder, and stops at
   the first stage that fails. Useful options:

   | Option | Effect |
   |---|---|
   | `--resume` | Keep the patched tree and carry on compiling where the last build stopped |
   | `--no-chromium-build` | Reuse the existing Chromium build; only rebuild the updater, sign and repack |
   | `--drop <patch>` | Leave a Tranduil patch out (only `crlset.patch` may be dropped) |
   | `--sign azure` | Sign with Azure Trusted Signing instead of a test certificate |

Measured build times, disk use and machine setup notes are in
[docs/build-notes.md](docs/build-notes.md). The release runbook, including the 7-day rule for
following upstream security releases and the signing keys, is in
[docs/RELEASING.md](docs/RELEASING.md).

## Running the tests

| Suite | Command |
|---|---|
| Python unit tests (patches, build, release) | `python -m pytest tests/unit` |
| Extension unit tests | `node --test "extension/test/*.test.js"` |
| Browser tests, against a built `chrome.exe` | `node --test --test-concurrency=1 "tests/ext/*.test.js"` |

Node's built-in test runner is used, so there is nothing to install for the JavaScript tests.

The browser tests run headless. Tests that open a real window are skipped unless you set
`TRANDUIL_WINDOW_TESTS=1`. Set `TRANDUIL_CHROME` to test a build other than the default one.

The end-to-end tests in `tests/e2e/` need a built installer (`TRANDUIL_INSTALLER`); see
[docs/RELEASING.md](docs/RELEASING.md), step 6.

## How it relates to upstream

Tranduil is built on
[ungoogled-chromium-windows](https://github.com/ungoogled-software/ungoogled-chromium-windows).
The version it builds on is pinned in [upstream/ucw.pin](upstream/ucw.pin) (currently
`159.0.8154.58-1.1`), and `python scripts/fetch_upstream.py` clones it.

Tranduil's own changes are a small set of patches in [patches/tranduil/](patches/tranduil/),
applied after upstream's:

| Patch | What it changes |
|---|---|
| `branding.patch` | Name, icons and About page |
| `coexist.patch` | Lets Tranduil install alongside Chromium, ungoogled-chromium or Chrome |
| `crlset.patch` | Allows certificate revocation list updates |
| `update-launch.patch` | Starts Tranduil's updater |
| `extension.patch` | Loads the built-in extension and its first-run defaults |
| `window.patch` | The window: side tabs by default, Ctrl+Shift+S, one-field toolbar, letter pins |

The patches are not edited by hand. `python scripts/make_patches.py` generates them from
Chromium's own files for the pinned version, and stops with the edit's name if an anchor has moved.
Everything that doesn't need a C++ change lives in the built-in extension in
[extension/](extension/), so most of Tranduil survives a Chromium update untouched.

Versions follow upstream: `MAJOR.MINOR.BUILD.(PATCH*100 + revision)`. For example, upstream
`159.0.8154.58` with Tranduil revision 1 is `159.0.8154.5801`.

## Credits and licence

Tranduil's own code is released under the MIT licence. See [LICENSE](LICENSE).

- ungoogled-chromium and
  [ungoogled-chromium-windows](https://github.com/ungoogled-software/ungoogled-chromium-windows),
  which Tranduil is built on.
- Chromium, the engine. Chromium and ungoogled-chromium are under
  BSD-3-Clause plus third-party licences, and the installer ships their notices.
- Search, the macOS browser whose design Tranduil follows. Some of the built-in extension's
  in-page features reuse JavaScript and CSS from Search, which is MIT-licensed,
  Copyright (c) 2026 Office Commun. Its notice is in [LICENSES/search.txt](LICENSES/search.txt).

Tranduil is not affiliated with Office Commun. "Search" and its icon belong to Office Commun and
are not used as Tranduil's name or branding.
