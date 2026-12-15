# Build notes

What building Tranduil actually takes on Tom's PC. Measured numbers go here as each build runs.

## Machine

- AMD Ryzen 7 5800X (8 cores, 16 threads), 32 GB RAM, Windows 11 Pro.
- Build drive E: has 110 GB free (11 Dec 2026).

## Upstream pin

- `upstream/ucw.pin` holds ungoogled-chromium-windows' tag and commit. Run
  `python scripts/fetch_upstream.py` to clone it into `upstream/ucw/`, which git ignores.
- It isn't a git submodule: this repo uses SHA-256 object IDs (as GitHub created it) and upstream
  uses SHA-1, and git can't link the two.
- Current pin: `158.0.8127.107-1.1` (Chromium 158.0.8127.107). This is the rehearsal's "old"
  version. Task 9 moves it to `159.0.8154.58-1.1`.

## Machine setup: still to do (Tom)

`python scripts/check_env.py` on 11 Dec 2026:

| Check | State | Fix |
|---|---|---|
| C: free space | 2 GB, needs 15 | Free space on C: first. Visual Studio puts shared parts there whatever drive you choose |
| Visual Studio 2022 | Missing | Install VS 2022 Build Tools with the C++ desktop workload, plus the components `VC.Tools.x86.x64`, `VC.ATLMFC` and `Windows11SDK.26100` |
| Debugging Tools for Windows | Missing | In Settings, Apps, Windows Software Development Kit, Modify: tick "Debugging Tools for Windows" |
| `python3.exe` | Only the Microsoft Store alias | Turn off the `python3.exe` alias (Settings, Apps, Advanced app settings, App execution aliases), and put a copy of `C:\Python315\python.exe` named `python3.exe` beside it |
| Go | Missing | Install Go 1.23 or later (needed for the updater, Task 6) |

Already done: long paths on, 7-Zip, Git, Windows SDK 10.0.26100, and Python modules `httplib2 0.22.0`
and `clang 21.1.7`.

## Builds

### 11 Dec 2026, Chromium 158.0.8127.107, attempt 1 (stopped at gn gen)

- Unpacking, upstream's 110 ungoogled patches and 25 Windows patches, and all five Tranduil patches
  (branding, coexist, crlset, update-launch, version → PATCH=10701) applied cleanly. Wall time to that
  point: about 14 minutes.
- `gn gen` failed: Chromium 158 needs **Windows SDK 10.0.28000** (`build/vs_toolchain.py` SDK_VERSION),
  not 26100. Upstream's CI builds with Visual Studio 2022 and installs SDK 28000 on top
  (`.github/actions/prepare/action.yml`), so Visual Studio 2022 Build Tools 17.14 stays.
- The build is pinned to VS 2022 Build Tools by `E:\tw\build-158.cmd` (`vs2022_install`,
  `GYP_MSVS_VERSION=2022`, `DEPOT_TOOLS_WIN_TOOLCHAIN=0`). The PC also has VS 2022 Community 17.9 and
  VS 2026 Build Tools 18.10, which Chromium could otherwise pick.

### 11 Dec 2026, Chromium 158.0.8127.107, attempt 2 (stopped at V8 metagen)

- With SDK 28000 installed and build temp files on `E:\tw\tmp`, `gn gen` passed and ninja reached
  step 19,142 of 58,805 in 77 minutes.
- V8's `run_metagen` failed: it looks for `gn.exe` under `buildtools\win\` or on PATH, but upstream's
  `build.py` bootstraps gn into `out\Default\`. `tbuild.build_env` now puts `out\Default` first on PATH.
- `tbuild.py --resume` keeps the patched, generated tree and runs only the final ninja step, so a
  failure late in the compile no longer costs the steps already built. Launcher:
  `E:\tw\build-158-resume.cmd`. Attempt 3 resumed with 39,664 steps left and passed metagen.

### 11 Dec 2026, Chromium 158.0.8127.107, attempt 3 (finished)

- `tbuild.py --resume` compiled the remaining 39,664 steps in 4 h 59 min (05:34 to 10:33). With
  attempt 2's 77 minutes, a full build of this machine's 58,805 steps takes about 6 h 15 min.
- The longest single step is linking `chrome.dll`, which runs for a long time with no new log lines.
- `out\Default` holds 14 GB after the build.
- Output: `E:\tw\release\158.0.8127.10701\` with a 139 MB installer, `stable.json`, its signature and
  `SHA256SUMS`. The installer, `chrome.exe` and `tranduil_update.exe` carry the test signature.
- End-to-end install tests pass (version, install paths, signature, shared registry keys).

### 12 Dec 2026, Chromium 159.0.8154.58, attempt 2 (finished)

- Attempt 1 stopped in `clean_source`: `shutil.rmtree` could not delete read-only git pack files
  under `third_party\rust-toolchain-intermediate`. Fixed in `tbuild.py` (commit 20db3a4).
- Attempt 2 ran the full build from scratch, start to finish, in 6 h 58 min (00:24 to 07:22), with
  58,951 ninja steps.
- Output: `E:\tw\release\159.0.8154.5801\` with a 139 MB installer, `stable.json`, its signature and
  `SHA256SUMS`, test-signed.
- The 158 to 159 update rehearsal (`tests/e2e/test_update.py`, run with `E:\tw\run-e2e-159.ps1`)
  passes all 5 tests in 4 min 38 s: plain update, update staged while the browser runs, no update
  when the feed offers the installed version, install and update under a non-ASCII profile path,
  and the browser starting the updater.

### 13 Dec 2026, Chromium 159.0.8154.58 with the built-in extension (M2, local test build)

- The 159 tree from 12 Dec was reused: `extension.patch` applied to it by hand, then `tbuild.py
  --resume`. Only `component_loader.cc` recompiled and `chrome.dll` relinked: about 10 minutes.
  After the review fixes, a `--no-chromium-build` repack took the new extension in about 3 minutes.
- Both runs skipped `check_env`: C: had 6.6 GB free and the check wants 8. Everything the build
  writes is on E:. C: had about 16 GB free on 11 Dec; what used the rest isn't this build's.
- Kept the version 159.0.8154.5801, to avoid recompiling the tree for a new `chrome/VERSION`. The
  12 Dec build without the extension is in `E:\tw\release\159.0.8154.5801-m1`.
- `out\Default\chrome.exe` now carries the extension built in. The browser tests
  (`tests/ext`) run against it with the repo's copy loaded unpacked and the built-in copy kept out
  (`--disable-component-extensions-with-background-pages`), except `builtin.test.js`, which tests
  the built-in copy itself.

### Running the end-to-end tests from Claude's desktop app

The desktop app is a packaged Windows app, so anything it writes under `%LOCALAPPDATA%` or
`%APPDATA%` goes into the app's private copy of those folders. Two things break because of that:

- A Tranduil installed from the app's own shell won't start (side-by-side error 14001): Windows
  resolves `chrome.exe`'s version-folder manifest outside the package and can't see the files.
- Python packages installed with `pip --user` are invisible outside the app.

So run the end-to-end tests from a normal terminal: `E:\tw\run-e2e-158.ps1` (Python packages from
`E:\tw\pydeps`, installed with `pip install --target E:\tw\pydeps -r requirements-dev.txt`).

## Zen (from 15 Dec 2026)

Tranduil now builds on Zen Browser 1.26b (Firefox 162), pinned in `upstream/zen.pin`. Everything
lives on E:; C: is nearly full.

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
