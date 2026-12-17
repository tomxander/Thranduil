# Zen build shell scripts

The stages `scripts/zbuild.py` and `scripts/zrelease.py` run. Each `.cmd` sets the environment
(`zen-env.cmd`: every toolchain, cache and temp folder on E:) and runs its `.sh` in MozillaBuild's
shell. They are run from `E:\tw\`, so copy them there first:

    copy scripts\zen-shell\* E:\tw\

| Script | Does |
|---|---|
| zen-init | first setup: npm, Firefox's source, Zen's patches (superseded by zen-prep after the first night) |
| zen-prep | Zen's prefs, service dumps, import of Zen's patches and ours, en-US strings |
| zen-boot | Mozilla's `mach bootstrap` |
| zen-fix | makes the Firefox source a git repo (without the objdir), then import and build |
| zen-build / zen-rebrand | select the Tranduil brand, import, write the mozconfig, `mach build` |
| zen-ui | import and `mach build faster` (front-end files only) |
| zen-package | `mach package`: the zip and the installer |
| zen-mar | Mozilla's `make_full_update.sh`: a full update MAR (zrelease signs it) |
| mozconfig-release | not a script: the release build's mozconfig (Zen's `ZEN_RELEASE` settings, objdir `obj-release`) |

`zen-rebrand`, `zen-package` and `zen-mar` build the release build when `TRANDUIL_RELEASE=1`
(zbuild.py and zrelease.py set it): `MOZCONFIG` points at `mozconfig-release`, and the objdir is
`obj-release`. `zen-ui` and `zen-prefs` always rebuild the dev build in
`obj-x86_64-pc-windows-msvc`.

Why they look as they do is in `docs/build-notes.md` (MozillaBuild's missing /tmp, Git's msys
tools on the system PATH, surfer calling mach through cmd).
