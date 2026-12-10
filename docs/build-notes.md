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

_(none yet)_
