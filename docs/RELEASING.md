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
4. **Package and sign:**
   - `python scripts/zbuild.py package`
   - `python scripts/zbuild.py sign`

   Test certificate until Azure Trusted Signing is set up.
5. **Release folder:** `python scripts/zrelease.py make <version> https://<site>/tranduil/update <dest>`.

   It signs the full MAR with the MAR key in `%USERPROFILE%\.tranduil-keys\mar`, checks it
   against `branding/mar/tranduil-mar.der`, and writes the feed where the browser asks for it
   (`updates/browser/WINNT_x86_64-msvc-x64/tranduil/update.xml`) and `SHA256SUMS`. It refuses a folder holding key material.
6. **Publish:** upload the folder's contents to the site, MAR first, then `update.xml`.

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
