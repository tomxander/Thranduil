<p align="center">
  <img src="docs/images/icon.png" alt="Tranduil" width="96" height="96">
</p>

<h1 align="center">Tranduil</h1>

<p align="center">
  A quiet, private web browser for Windows.<br>
  Your tabs in a column, the page in the middle, nothing else in the way.
</p>

<p align="center">
  <img src="docs/images/window-light.png" alt="Tranduil's window: a column of tabs on the left, the page on the right" width="760">
</p>

> **Not released yet.** Tranduil is in development and there is no download yet. Watch this
> repository to hear when the first version is out.

## What it's like to use

**Tabs live in a column on the left.** Each tab is one quiet row. The one you're on is softly
highlighted, and the highlight glides to the next tab when you switch. New tabs slide into place;
closed ones slide away.

**There's no toolbar.** The page gets the whole window. Press **Ctrl+L** and the address field
floats over the page, with the page dimmed behind it. Type, press Enter, and it gets out of the
way again.

<p align="center">
  <img src="docs/images/address-field.png" alt="The address field floating over a dimmed page" width="760">
</p>

**Pin the sites you live in.** Pinned sites sit as small squares at the top of the column, in tidy
rows. A site without an icon shows its first letter instead.

**Keep work and life apart with spaces.** Each space has its own tabs. Give a space a colour and
the frame around the page takes on a faint tint of it, so you always know where you are. The spaces
sit at the foot of the column. Spaces is off until you turn it on in Settings, Spaces & Pins. A pin
can stay in every space or only in the one you're in.

**Peek at links without leaving the page.** Shift-click a link and it opens in a panel over the
page you're reading. Close it and you're exactly where you were.

**Links from other apps open as a tab** in the window you're using, not in a window of their own.

**Ads and trackers blocked before the page asks for them.** Companies whose only job is to watch or to
sell are stopped as a page loads, and the boxes ads leave behind are hidden. The list is part of
Tranduil, so nothing is downloaded. If a site breaks, right-click its tab and turn off Block Ads and
Trackers for that site.

**A wall behind the blank tab, if you want one.** A colour, a gradient or a picture of your own, in
Settings, Themes. Off until you choose.

**Coming from Arc?** The welcome on first start brings your things over and offers Set Up Like Arc:
tabs on the left, spaces, Shift-click to peek and tabs that close after 12 hours, with Undo.

**Settings you can read.** A small panel with a handful of sections and plain switches: how the window looks,
how tabs behave, privacy, passwords and keys. Type to find a setting. Firefox's full settings are one click
away under About.

**Tabs you leave alone go to sleep** after half an hour, so a pile of tabs doesn't slow your PC. They keep
their place and wake when you go back. You can also have Tranduil close tabs you haven't looked at in a day,
a week or a month. Right-click a tab and choose Keep This Site Awake, and that site is never slept or
closed on its own.

**Closed a tab by mistake?** Press **Ctrl+Z** straight away and it comes back. Ctrl+Shift+T works too.

**See what's playing.** A tab playing sound out of sight shows at the foot of the column, with a
pause button. Click it to go to the tab. If you like, a video can float in its own small window when
you leave its tab (Settings, Browsing).

**Your spaces, pins and bookmarks on every PC, without an account.** Turn on "Sync through a folder"
(Settings, General, Advanced) and pick a folder your computers already share, in OneDrive or Dropbox for
example. Tranduil keeps small files there and that service carries them. Settings follow you too. History,
passwords and open tabs stay on each PC.

**Light or dark, to match Windows.**

<p align="center">
  <img src="docs/images/address-field-dark.png" alt="Tranduil in dark mode" width="760">
</p>

## Private by default

- **No telemetry.** Tranduil doesn't collect usage data, run studies, or report back, and these
  settings are locked off.
- **No accounts.** There's nothing to sign in to.
- **Passwords wait to be asked for.** A saved password is offered when you click a sign-in box, not
  filled in as the page opens.
- **Nothing on first start.** No welcome page from a website, no analytics, no location lookup.
- **Quiet in the background.** No connectivity checks, no captive-portal pings, no push service.
  Secure DNS is off unless you turn it on.
- **Updates come from Tranduil's own site, and are signed.** An update that isn't signed with
  Tranduil's key is refused; that has been tested.

Every connection a fresh copy makes while left alone is measured and published in
[What leaves your PC](docs/network.md): certificate revocation lists, the video plugins that make
protected video and video calls work, and Tranduil's own update check. Nothing else.

## Keys worth knowing

| What | Keys |
|---|---|
| Open the address field | Ctrl+L |
| New tab | Ctrl+T |
| Close tab | Ctrl+W |
| Reopen a closed tab | Ctrl+Z (just after closing it) or Ctrl+Shift+T |
| Peek at a link | Shift-click it |
| Hide or show the column | Ctrl+S |
| Open a page beside this one | Ctrl+Alt+N |
| Reader view | Ctrl+Shift+R |
| Settings | Ctrl+, |
| Back, forward | Alt+Left, Alt+Right |
| Reload | F5 or Ctrl+R |

## System requirements

Windows 10 or 11, 64-bit. Tranduil is designed to install just for you, without administrator
rights.

## Built on

Tranduil is built on [Zen Browser](https://github.com/zen-browser/desktop), which is built on
Firefox. Its design follows [Search](https://github.com/driceroland/Search), a browser for the
Mac, brought to Windows. Tranduil is an independent project, not affiliated with Zen, Mozilla or
Search's makers.

---

## For power users and contributors

### Status

| Milestone | What it covers | State |
|---|---|---|
| Z1 | Zen built as Tranduil: build, branding, privacy prefs, signed installer, signed updates, a rehearsed update, the network audit | Done; Remote Settings fetches only the security lists (17 Dec 2026) |
| Z2 | Search's window: the column, the floating field, pins, spaces' tint, peek, motion, find on page, menus | Done, measured against Search's own sizes, spacing and colours; every icon centred to within half a pixel |
| Z3 | Search's settings and interactions: the Settings panel, column dragging and narrowing, tab sleeping and closing, keys; Zen extras Search lacks hidden | Done; see [the plan](docs/plans/2026-12-16-finish-z2-to-z5.md) for the rest |
| Z4 | Search's page features: blocking, reader view, capture, and per-site darkening, hiding and styling (Zen's Boosts) | Done. The ad blocker uses Search's own built-in list, so nothing is downloaded |
| Sync | Search's "Sync through a folder": spaces, pins, pin folders, bookmarks and settings, through a folder you choose | Done; tested with two profiles sharing one folder |
| Z5 | Release: importing, a real signing certificate, downloads from Tom's site, a [name check](docs/trademark-check.md) | Importing is in Settings; the rest needs Tom |
| Z6 | Closing the gap with Search's latest version: welcome, the wall, spaces at the column's foot, Ctrl+Z, what's playing, Keep This Site Awake, the Bookmarks menu | In progress; what's still missing is in [the gap list](docs/search-map/gaps-2026-12-18.md) |

Builds so far are signed with a test certificate only. The design is in
[docs/specs/2026-12-15-tranduil-on-zen-design.md](docs/specs/2026-12-15-tranduil-on-zen-design.md).

### How Tranduil is made

Tranduil is not a fork of Zen. It's a layer applied to a fresh Zen checkout, pinned to one Zen
release in [upstream/zen.pin](upstream/zen.pin) (currently `1.26b`, on Firefox 162).

| Where | What |
|---|---|
| [scripts/zapply.py](scripts/zapply.py) | Privacy and look prefs, a few small edits to Zen's source, and loading Tranduil's stylesheet and window scripts |
| [zen/](zen/) | `tranduil-look.css` (the look), `tranduil-glide.js` (the gliding highlight), `tranduil-pins.js` (letters on pins), `tranduil-room.js` (centres the field over the page) |
| [scripts/zbrand.py](scripts/zbrand.py) | The name, ids, profile folder and icons |
| [scripts/zmotion.py](scripts/zmotion.py) | Search's animation springs, turned into curves Firefox can run |
| [branding/](branding/) | The logo, and the public certificate updates are checked against |

Every edit must find Zen's exact text, or it stops and names itself, so a new Zen release can't
leave Tranduil half-applied. Following a Zen release means: move the pin, fetch, apply, build.

The look's numbers come from Search's own source and are checked in the built browser with
headless screenshots and measurements, so no window ever opens on screen during checks:
[scripts/zshot.py](scripts/zshot.py) takes pictures, [scripts/zalign.py](scripts/zalign.py)
measures how far every icon, glyph and label sits from the centre of its box, and
[scripts/zreadme.py](scripts/zreadme.py) remakes the screenshots on this page.

Versions are Zen's, then Tranduil's build number: `1.26b-t1`.

### Building from source

You need Windows, about 60 GB free, and:

- [MozillaBuild](https://wiki.mozilla.org/MozillaBuild) 4.2 or later;
- Visual Studio 2026 Build Tools with the C++ workload (MSVC 14.51, as Zen's own builds use);
- Python 3, Node 21 or later, Git and 7-Zip. Rust comes with Mozilla's bootstrap.

The scripts keep every toolchain, cache and temporary file in one work folder, `E:\tw` unless
you set `TRANDUIL_WORK` (and `MOZILLABUILD`, if it isn't at `E:\mozilla-build`). Copy
[scripts/zen-shell/](scripts/zen-shell/) into the work folder first. A full build takes about 47
minutes on a Ryzen 7 5800X. Setting up another PC, and what you can do from a Mac, are in
[docs/other-machines.md](docs/other-machines.md).

```
python scripts/check_zen_env.py       # check the machine
python scripts/fetch_zen.py           # Zen at the pinned release, into the work folder
python scripts/zapply.py              # Tranduil's layer
python scripts/zbrand.py              # name, ids, icons
python scripts/zbuild.py build        # build
python scripts/zbuild.py package      # the zip and the installer
python scripts/zbuild.py sign         # sign the program files and the installer
python scripts/zrelease.py make VERSION BASE_URL DEST   # a signed update, ready to publish
```

First-time setup, and every snag on the way, are in [docs/build-notes.md](docs/build-notes.md).
Releasing, signing keys and the 7-day rule for following Firefox security releases are in
[docs/RELEASING.md](docs/RELEASING.md).

### Tests

| Suite | Command |
|---|---|
| Python unit tests | `python -m pytest tests/unit` |
| Icon and label centring, headless | `python scripts/zalign.py light`, `dark --fold`, `--state field`, `--state find` |

With a Zen checkout and a build present, some tests also check every edit against Zen's real
files and sign and verify a real update package. Without them, those tests are skipped.

### Licence and credits

Tranduil's own code is MIT-licensed; see [LICENSE](LICENSE).

- [Zen Browser](https://github.com/zen-browser/desktop) and Firefox, under the Mozilla Public
  License 2.0 and their third-party licences.
- [Search](https://github.com/driceroland/Search), whose design Tranduil follows. Tranduil's look
  takes its numbers from Search's source, and some features reuse its JavaScript and CSS. Search
  is MIT-licensed, Copyright (c) 2026 Office Commun; its notice is in
  [LICENSES/search.txt](LICENSES/search.txt).

"Search" and its icon belong to Office Commun and are not used as Tranduil's name or branding.
