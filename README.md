# Tranduil

Tranduil is a Windows browser built on [Zen Browser](https://github.com/zen-browser/desktop), a
Firefox-based browser. It follows the design of Search, a macOS browser: tabs in a column on the
left, no toolbar, an address field that floats over the page, spaces, peek, and no telemetry.

It is a new product, not a port. Search is built on WebKit in Swift; Tranduil carries its design,
behaviour and numbers over to Zen's web-technology interface, and reuses some of Search's in-page
JavaScript and CSS where it fits.

## Status

Pre-release. There is no public download yet. Builds so far are signed with a test certificate
only, for local testing.

Tranduil moved from ungoogled-chromium to Zen on 15 Dec 2026: restyling Chromium's native window
couldn't reach Search's look. The Chromium pipeline is kept at the git tag
[`chromium-final`](https://github.com/tomxander/Thranduil/tree/chromium-final).

| Milestone | What it covers | State |
|---|---|---|
| Z1 | Zen built here as Tranduil: build, branding, privacy prefs, signed installer, signed updates, a rehearsed update | In progress: the rehearsal and the network audit remain |
| Z2 | Search's window: the column, the floating field, pins, spaces' wash, peek, motion | First pass done |
| Z3 | Search's settings, with an Advanced page; Zen and Firefox UI Search lacks hidden or removed | Not started |
| Z4 | The built-in extension's features (blocking, hiding, reading mode and the rest), ported from the Chromium build | Not started |
| Z5 | Importers and folder sync | Not started |

The design is in
[docs/specs/2026-12-15-tranduil-on-zen-design.md](docs/specs/2026-12-15-tranduil-on-zen-design.md),
the plans in [docs/superpowers/plans/](docs/superpowers/plans/).

Target platform: Windows 10 and 11, x64. Per-user install, no admin rights needed.

## What it looks like now

The window follows Search's numbers, taken from Search's source (`Design.swift` and friends) and
measured in the built browser:

- A 232 px tab column with the window buttons drawn as Search's traffic lights, then back,
  forward and reload.
- No toolbar. Ctrl+L opens the address field floating over the page, 560 px wide, with the page
  dimmed behind it.
- The page as a card inset 8 px from one flat frame grey, light or dark with Windows.
- 28 px tab rows; the selected row's fill glides between rows on Search's spring.
- Pinned sites as Search's rows of squares, with the site's letter when there is no icon.
- A space with a colour tints the column and frame, never the page.
- Shift-click a link to peek at it in a panel over the page.
- Search's timings for rows opening and closing, space switches and the column folding away.

Each is checked headless by `scripts/zshot.py` and the measurements in the commit messages.

## Privacy defaults

- Telemetry, studies, Pocket and Firefox Accounts are off and locked.
- No captive-portal or connectivity checks. DNS over HTTPS is off unless you turn it on.
- Safe Browsing is off, with a switch.
- No update server is contacted until updates are published from Tranduil's own site.

The "what leaves your PC" table in [docs/network.md](docs/network.md) was measured on the
Chromium build. It will be re-measured for Zen before release.

## Building from source

Building needs Windows and about 60 GB free on the build drive. On the development machine
(Ryzen 7 5800X), a full build takes about 47 minutes.

Requirements:

- MozillaBuild 4.2 or later (extracted to `E:\mozilla-build`).
- Visual Studio 2026 Build Tools with the C++ workload (MSVC 14.51, as Zen's own CI uses).
- Python 3, Node 21 or later, Git, 7-Zip, and Rust (installed by Mozilla's bootstrap).

The scripts expect the work folder at `E:\tw` and keep every toolchain, cache and temp folder on
E:. Copy [scripts/zen-shell/](scripts/zen-shell/) to `E:\tw` first.

```
python scripts/check_zen_env.py          # the machine has what it needs
python scripts/fetch_zen.py              # Zen at the pinned release, to E:\tw\zen
python scripts/zapply.py                 # Tranduil's prefs, look and edits on Zen
python scripts/zbrand.py                 # the name, ids and icon
python scripts/zbuild.py build           # import and mach build
python scripts/zbuild.py package         # the zip and the installer
python scripts/zbuild.py sign            # sign the binaries and the installer
python scripts/zrelease.py make VERSION BASE_URL DEST   # a signed update release folder
```

The first-time setup, and every problem it took to get Zen building on this PC, are in
[docs/build-notes.md](docs/build-notes.md). The release runbook is in
[docs/RELEASING.md](docs/RELEASING.md).

## Running the tests

| Suite | Command |
|---|---|
| Python unit tests (layer, branding, build, release) | `python -m pytest tests/unit` |
| Extension unit tests | `node --test "extension/test/*.test.js"` |

Some unit tests use the Zen checkout and the built tools when they are present (they check every
edit against Zen's real files, and sign and verify a real MAR), and skip otherwise.

## How it relates to upstream

Tranduil builds on Zen, pinned in [upstream/zen.pin](upstream/zen.pin) (currently `1.26b`, on
Firefox 162). It is not a fork: Tranduil's changes live in this repository and are applied to a
fresh Zen checkout.

| Where | What |
|---|---|
| [scripts/zapply.py](scripts/zapply.py) | Prefs, a handful of single-match edits to Zen's source, the stylesheet and window scripts |
| [zen/](zen/) | `tranduil-look.css` (Search's look), `tranduil-glide.js`, `tranduil-pins.js` |
| [scripts/zbrand.py](scripts/zbrand.py) | Names, ids, profile folder and icons |
| [branding/](branding/) | The logo, and the public certificate the updater checks updates against |

Every edit must find Zen's exact text, or it stops with the edit's name, so a Zen update can't
leave Tranduil half-applied. Updating means: move the pin, fetch, apply, build.

Versions are Zen's, then Tranduil's build: `1.26b-t1`.

## Credits and licence

Tranduil's own code is released under the MIT licence. See [LICENSE](LICENSE).

- [Zen Browser](https://github.com/zen-browser/desktop), which Tranduil is built on, under the
  Mozilla Public License 2.0.
- Firefox, the engine, under the Mozilla Public License 2.0 and third-party licences.
- Search, the macOS browser whose design Tranduil follows. Tranduil's look takes its numbers from
  Search's source, and some features reuse its JavaScript and CSS. Search is MIT-licensed,
  Copyright (c) 2026 Office Commun. Its notice is in [LICENSES/search.txt](LICENSES/search.txt).

Tranduil is not affiliated with Office Commun, Zen or Mozilla. "Search" and its icon belong to
Office Commun and are not used as Tranduil's name or branding.
