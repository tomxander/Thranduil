# Working on Tranduil from another machine

Everything that makes Tranduil is in this repository. What isn't here is either rebuilt by the
scripts or kept private on purpose. Pull before you start, and push when you stop, on every
machine.

## What lives where

| What | Where | On a new machine |
|---|---|---|
| Code, look, scripts, tests, docs | This repository | `git clone https://github.com/tomxander/Thranduil` |
| Zen's checkout, toolchains, caches, builds (about 60 GB) | The work folder, `TRANDUIL_WORK` (`E:\tw` on Tom's PC) | Made again by the scripts below |
| The private update-signing key (MAR) | `%USERPROFILE%\.tranduil-keys\mar`, or `TRANDUIL_KEYS` | Copy it by hand, and only to a PC that makes releases |
| The test code-signing certificate (`test-codesign.pfx`) | The same keys folder | Made again by `scripts/signer.py`; it's for testing only |

**Never put a private key in git, email or an unencrypted cloud folder.** Carry the MAR key
on a USB stick or in a password manager. Only its public half,
[branding/mar/tranduil-mar.der](../branding/mar/tranduil-mar.der), is in the repository. If the MAR
key is lost, installed copies can't take updates from a new key, so keep a backup.

## Another Windows PC: everything works

Tranduil builds and runs on Windows only. On a second Windows PC (a laptop, say):

1. Install what [the README](../README.md#building-from-source) lists: MozillaBuild, Visual Studio
   Build Tools with C++, Python 3, Node 21+, Git, 7-Zip. Leave about 60 GB free on one drive.
2. Clone the repository, and install the Python tools:
   `python -m pip install -r requirements-dev.txt`.
3. Tell the scripts where things are, once, if they aren't at Tom's PC's places:

   ```powershell
   setx TRANDUIL_WORK D:\tw
   setx TRANDUIL_REPO C:\Code\Thranduil
   setx MOZILLABUILD C:\mozilla-build
   setx TRANDUIL_PYTHON /c/Python312/python.exe
   ```

   `TRANDUIL_PYTHON` is the Python with Pillow installed, as MozillaBuild's shell sees it. Open a
   new terminal afterwards, so the settings take.
4. Copy [scripts/zen-shell/](../scripts/zen-shell/) into the work folder, then follow the README's
   build steps from `python scripts/check_zen_env.py` on.

The first build takes about an hour; after that, `zen-ui.cmd` rebuilds the look in a few minutes.

## A Mac: write and test, but build on Windows

A Mac can't build or run Tranduil, because it's a Windows browser built with Windows' compiler.
On a Mac you can:

- edit the look (`zen/`), the scripts and the docs;
- run the unit tests: `python3 -m pip install -r requirements-dev.txt`, then
  `python3 -m pytest tests/unit`. The tests that need Windows, a Zen checkout or a build skip
  themselves;
- work with Claude Code in the repository, as on the PC.

Then push, pull on the Windows PC, rebuild there and look. The same goes for a phone or a
browser: [claude.ai/code](https://claude.ai/code) can work on the repository, and the Windows PC
builds and checks it.

## Claude on other machines

Claude's notes on Tom's PC stay on that PC. The rules that matter for this project travel with
the repository, in [CLAUDE.md](../CLAUDE.md), so Claude on any machine starts with them.
