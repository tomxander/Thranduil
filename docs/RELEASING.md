# Releasing Tranduil

The rule: a Tranduil release follows each Zen release that carries Firefox security fixes within
**7 days**. Security beats features. If one of Tranduil's edits won't apply to a new Zen, the
edit's name says which; fix it or ship without it and fix it in the next build.

## On Zen (from 15 Dec 2026)

1. **Look:** https://github.com/zen-browser/desktop/releases. Note the tag (for example `1.26b`)
   and its commit: `git ls-remote https://github.com/zen-browser/desktop.git refs/tags/<tag>`.
2. **Bump the pin:** put the tag and commit in `upstream/zen.pin`, then
   `python scripts/fetch_zen.py`. It checks the commit.
3. **Apply and build:**
   - `python scripts/zapply.py`
   - `python scripts/zbrand.py --version <tag>-t<n>`
   - `python scripts/zbuild.py build`

   A failed edit names itself (`FieldNotFound`).

   `zbuild.py build`, `package` and `sign` make the **release build**: Zen's own release settings
   (`ZEN_RELEASE`: `MOZILLA_OFFICIAL`, `--enable-release`, optimised, thin LTO, no tests, no crash
   reporter) through `scripts/zen-shell/mozconfig-release`, in its own objdir,
   `engine\obj-release`. Copy `scripts\zen-shell\*` to the work folder first. A clean release
   build takes hours (see `docs/build-notes.md`); a rebuild after a small change is much shorter.
   `--dev` builds the developer build in the dev objdir instead; never ship one. The quick
   rebuilds (`zen-ui.cmd`, `zen-prefs.cmd`), `zshot.py` and the probes use the dev objdir; set
   `TRANDUIL_RELEASE=1` to point `zshot.py` or `znetaudit.py` at the release build.
4. **Package and sign:**
   - `python scripts/zbuild.py package`
   - `python scripts/zbuild.py sign`

   Test certificate until Azure Trusted Signing is set up.
5. **Release folder:** `python scripts/zrelease.py make <version> https://<site>/tranduil/update <dest>`.

   It refuses a build that isn't official (`MOZILLA_OFFICIAL` missing from `obj-release`). It signs the full MAR with the MAR key in `%USERPROFILE%\.tranduil-keys\mar`, checks it
   against `branding/mar/tranduil-mar.der`, and writes the feed where the browser asks for it
   (`updates/browser/WINNT_x86_64-msvc-x64/tranduil/update.xml`) and `SHA256SUMS`. It refuses a folder holding key material.
6. **Publish:** upload the folder's contents to the site, MAR first, then `update.xml`.
7. **Scoop:** once the portable zip (`dist\tranduil-<version>.en-US.win64.zip`) is up too,
   `python scripts/zrelease.py scoop <version> https://<site>/tranduil/<zip name> <zip>` writes
   `bucket/tranduil.json` with its hash; commit it. Scoop's copy has Tranduil's own updater off
   (Firefox's `distribution/policies.json`), so `scoop update` is what updates it.

**The MAR key** (`%USERPROFILE%\.tranduil-keys\mar`) must be backed up somewhere safe. Every
installed copy only accepts updates signed with it, so without it they can't be updated. It is
never committed; only its public certificate is.

## Keys

| Key | Where | If lost |
|---|---|---|
| Update-signing (MAR) key | `%USERPROFILE%\.tranduil-keys\mar` (`private_key.pem` and its NSS database); the public certificate is `branding/mar/tranduil-mar.der` | Installed copies can't update any more. Make a new key and ship a build that people must install by hand. **Keep an offline backup.** |
| Code-signing (Azure Trusted Signing) | Azure account; `TRANDUIL_AZURE_METADATA`, `TRANDUIL_AZURE_DLIB`, `TRANDUIL_RELEASE_SUBJECT` (the certificate subject exactly as Windows shows it, for example from `Get-AuthenticodeSignature`) | Azure renews the certificate itself about daily, which is fine. Not set up yet. |
| Test code-signing | `%USERPROFILE%\.tranduil-keys\test-codesign.pfx` | `python scripts/zbuild.py sign` makes a new one. Test builds only; never added to Windows' trust store. |

## Build machine

`python scripts/check_zen_env.py` lists what's missing. Build times and disk use are in
`docs/build-notes.md`.
