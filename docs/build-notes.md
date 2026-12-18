# Build notes

What building Tranduil actually takes on Tom's PC. Measured numbers go here as each build runs.

## Machine

- AMD Ryzen 7 5800X (8 cores, 16 threads), 32 GB RAM, Windows 11 Pro.
- Build drive E: has 110 GB free (11 Dec 2026).

## Zen (from 15 Dec 2026)

Tranduil now builds on Zen Browser 1.26b (Firefox 162), pinned in `upstream/zen.pin`. Everything
lives on E:; C: is nearly full. The paths below are this PC's: on another PC the work folder is
whatever `TRANDUIL_WORK` says (see [other-machines.md](other-machines.md)).

| What | Where |
|---|---|
| Zen checkout (`python scripts/fetch_zen.py`) | `E:\tw\zen` |
| Firefox source (unpacked by surfer) | `E:\tw\zen\engine` |
| MozillaBuild 4.2.1 (extracted with 7-Zip, no installer, no UAC) | `E:\mozilla-build` |
| Mozilla toolchains (`MOZBUILD_STATE_PATH`) | `E:\tw\mozbuild` |
| Rust (`RUSTUP_HOME`, `CARGO_HOME`) | `E:\tw\rustup`, `E:\tw\cargo` |
| Temp, uv, pip and npm caches | `E:\tw\tmp`, `E:\tw\cache` |
| Environment for every command | `E:\tw\zen-env.cmd` |

Visual Studio 2026 Build Tools (MSVC 14.51.36231) was already installed; it's the version Zen's
own CI uses.

What went wrong on the first night, and the fix:

- **Surfer couldn't move the unpacked source** (`EPERM` on rename): a disk-size check was reading
  the folder at that moment. Don't touch `.surfer/engine` while surfer runs.
- **Rust's linker wrote temp files to `C:\WINDOWS`** (`LNK1104`) inside MozillaBuild's shell:
  its profile sets `TMP=/tmp`, and MozillaBuild's `msys2\tmp` folder didn't exist after
  extracting with 7-Zip. Fix: create `E:\mozilla-build\msys2\tmp`.
- **mach couldn't read the mozconfig** ("could not find /tmp"): the same missing folder.
- **`npm run init` and `surfer bootstrap/build` call `mach` through cmd**, which can't run it.
  Run the steps directly in MozillaBuild's shell instead: `E:\tw\zen-prep.sh` (prefs, dumps,
  import, en-US), `E:\tw\zen-boot.sh` (`mach bootstrap`), `E:\tw\zen-build.sh` (surfer writes the
  mozconfig, then `mach build`).
- **pyyaml 6.0.3 vs 6.0.4** during bootstrap: harmless; mach falls back to its vendored pyyaml.
- **`mach bootstrap` asks to add Microsoft Defender exclusions** for the source, MozillaBuild and
  mozbuild folders, through a UAC prompt. On 15 Dec it ran while Tom was asleep, so nobody
  answered it and most likely no exclusion was added. It won't ask again unless
  `E:\tw\mozbuild\.ANTIVIRUS_EXCLUSIONS_DONE` is deleted. Builds work without exclusions, only
  slower.

Tranduil's layer goes on with `python scripts/zapply.py` before `npm run import` (or the
`ffprefs` step): it changes Zen's own pref values in place, adds `prefs/tranduil/tranduil.yaml`,
and ships `zen/tranduil-look.css` linked after Zen's UI stylesheet.

## The update rehearsal (Z1 Task 8, 15 Dec 2026)

`scripts/zen-shell/rehearse-both.ps1`, run from the Terminal panel, outside the Claude app's
package:

| Run | Result |
|---|---|
| 1.26b-t1 installed per-user, 1.26b-t2 offered, signed with Tranduil's MAR key | Downloaded, verified, staged ("applied"), swapped in at the next start: **1.26b-t2** |
| The same 1.26b-t2 signed with a throwaway key | Downloaded, refused, discarded: **stayed 1.26b-t1** |

Each install and uninstall took under a minute, and the check, download and staging about 20 s.

What it took to get there:

- **Updates switched off:** Marionette sets `app.update.disabledForTesting`, so a test-driven
  browser never updates. The rehearsal switches it back on.
- **BITS download stalled:** Windows BITS can hold the download in its queue. The rehearsal uses
  Firefox's own downloader.
- **Policy ignored:** Windows PowerShell 5.1's `utf8` writes a byte-order mark, and Firefox then
  ignores `distribution\policies.json` and asks the built-in update server. The policy is written
  without one.
- **Wrong port:** the policy only moves the feed. The MAR's address is in `update.xml`, so the
  server must be on the port the release was made for.
- **Staging:** staging runs after the download, in the background. Wait for "applied" before
  restarting.
- **Swap needs an ordinary start:** an ordinary start swaps a staged update in; a Marionette-driven
  start doesn't.
- **Don't apply from inside the app's package:** run from inside the Claude app's package, the
  updater's swap and its registry writes go to the package's private storage, and the real
  install disappears. Install, update and uninstall only from the Terminal panel.
- **Uninstall returns early:** the uninstaller hands off to a copy of itself and returns at once,
  and leaves `update_telemetry.json` (local only) behind.
- **Zen's update server contacted:** while the policy wasn't being read, the installed test copy
  asked **`updates.zen-browser.app`** for an update, because Zen bakes that host into
  `application.ini`. zbrand now replaces it with `updates.tranduil.invalid` until Tom's site is
  set. The N and N+1 rehearsal builds predate that fix.

## Editing one of Zen's patches (16 Dec 2026)

`zapply.py` can edit a Zen `.patch` file in `src/` (the Zen Mods store's entry, for one). Surfer applies
patches on top of the Firefox file as it stands and doesn't reset it first, so the next import fails with
"patch does not apply" on the file the old patch already changed. Reset that one file and import again:

```
git -C E:\tw\zen\engine checkout -- browser/components/preferences/preferences.xhtml
```


## Release builds (17 Dec 2026)

Until 17 Dec 2026 every Tranduil build, the installers and update MARs included, was a developer
build. Zen's `configs/common/mozconfig` sets its release options only inside
`if test "$ZEN_RELEASE"`, and nothing of ours set `ZEN_RELEASE`. Zen's own CI sets it
(`.github/workflows/src/release-build.sh`).

Now `zbuild.py build`, `package` and `sign` make the release build, and `zrelease.py make` refuses
anything else. `scripts/zen-shell/mozconfig-release` sets `ZEN_RELEASE=1`, reads surfer's
`engine/mozconfig`, and moves the objdir to `engine/obj-release`. The scripts point `MOZCONFIG` at it
when `TRANDUIL_RELEASE=1`. The dev objdir (`obj-x86_64-pc-windows-msvc`) stays a developer build, so
`zen-ui` and `zen-prefs` stay quick. Keeping two objdirs matters: Zen's release block sets
`AUTOCLOBBER=1`, so switching one objdir between the two would wipe it each time.

What `ZEN_RELEASE` changes, read from Firefox 162 and Zen 1.26b's source:

| | Developer build (dev objdir) | Release build (obj-release) |
|---|---|---|
| `MOZILLA_OFFICIAL` | off | on |
| Release mode, optimisation | already on: Firefox 162.0 counts as release, `-O2` | the same |
| LTO | off (Rust-only LTO) | thin, across C++ and Rust (`-flto=thin`, lld) |
| Rust SIMD | off | on (faster text decoding in `encoding_rs`) |
| Tests, crash reporter | built | not built |
| Clang plugin | off | on (compile-time checks only) |
| `browser-development-helpers.js` | loaded | not shipped |

What `MOZILLA_OFFICIAL` changes for the user:

- **Glean uploads become real.** A non-official build fakes every Glean upload
  (`toolkit/library/rust/gkrust-features.mozbuild`, `glean_disable_upload`). An official build
  doesn't, and the usage-reporting ping follows `datareporting.usage.uploadEnabled`, not the health
  report pref. zapply now locks it off. Legacy telemetry stays off because the mozconfig empties
  `MOZ_TELEMETRY_REPORTING`.
- **Zen's start-up fade** (`zen.watermark.enabled`) and **OS prompts that ASRouter may show
  unasked** (`browser.bypassAutoTriggerActions` false) come on in official builds. zapply keeps
  both as in the dev build.
- **A startup update check** for any build more than 6 days old (`app.update.checkInstallTime.days`
  in Zen's prefs). It asks Tranduil's own update host.
- **Developer tools** go to Firefox's normal defaults: the Browser Toolbox needs
  `devtools.chrome.enabled`, and `dump()` no longer prints to the console.
- **Widevine:** the official build asks the CDM to verify its host files. Without Mozilla's `.sig`
  files the check fails, which on a release channel is only logged. A dev build doesn't ask at all,
  so nothing is lost.
- **Unchanged:** Marionette and the remote agent (our headless checks), add-on signing, update
  channel and MAR checks, about:config.

Toolchains: `mach configure` with the release mozconfig works with what `mach bootstrap` put in
`E:\tw\mozbuild` (clang 22.1.8 with its plugin headers, lld, the Windows SDK). The `--enable-bootstrap`
in Zen's release block may download a newer Mozilla toolchain when Firefox's pins move; that is
the build machine, not the browser.

Measured on Tom's PC, 17 Dec 2026:

| Step | Time |
|---|---|
| `mach configure`, release mozconfig, new objdir | 2 min |
| First release build, clean `obj-release` | 50 min |
| `zbuild.py build` again after `zbuild.py layer` (the import touches most of the tree) | 58 min |
| `zbuild.py package` | 3 min |

`obj-release` takes 5.4 GB (the dev objdir, with debug info and tests, 16 GB). Both run on one PC at once; a
release build slows the quick rebuilds while it runs.

Checked headless on the packaged release build (`dist\tranduil\tranduil.exe`, Marionette in a
throwaway profile): `AppConstants.MOZILLA_OFFICIAL` true, no crash reporter,
`browser-development-helpers.js` absent from `omni.ja`, Ctrl+Alt+R is Tranduil's reload-without-cache
(not restart), `datareporting.usage.uploadEnabled` false and locked, `zen.watermark.enabled` false,
`browser.bypassAutoTriggerActions` true. `TRANDUIL_RELEASE=1 python scripts/znetaudit.py 180` found the
same hosts as the dev build, nothing more: no telemetry host, no crash-report host.

## Blank pages in a dev build: MOZ_DEVELOPER_REPO_DIR (18 Dec 2026)

A dev build's `dist/bin` is mostly links into `E:\tw\zen\engine` (about 8,000). The web pages'
processes run in a sandbox that may read `dist/bin` but not where those links point, unless
`MOZ_DEVELOPER_REPO_DIR` names the engine folder (`sandboxBroker.cpp`, AddDeveloperRepoDirToConfig);
`mach run` sets it, but Tranduil started from the Start menu or a script didn't have it. Anything a
page's process loads through a link then failed: a page that didn't load stayed a blank tab, with no
error page at all, and Marionette's own page-side actor couldn't load, so its content side timed out.

`MOZ_DEVELOPER_REPO_DIR=E:\tw\zen\engine` is set for Tom's Windows account (18 Dec, with his OK).
Headless checks run from a shell opened before that, or on another machine, need it in their own
environment. An installed Tranduil has real files (`dist/tranduil` holds no links) and needs nothing.
