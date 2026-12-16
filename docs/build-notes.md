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

