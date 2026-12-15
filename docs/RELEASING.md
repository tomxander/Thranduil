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

The rest of this file is the Chromium runbook, kept for the history at tag `chromium-final`.

## Chromium (until 15 Dec 2026)

### When upstream tags a release

1. **Look:** https://github.com/ungoogled-software/ungoogled-chromium-windows/tags. Note the tag (for
   example `159.0.8154.58-1.1`) and its commit:
   `git ls-remote https://github.com/ungoogled-software/ungoogled-chromium-windows.git refs/tags/<tag>`
2. **Bump the pin:** put the tag and commit in `upstream/ucw.pin`, then run
   `python scripts/fetch_upstream.py`.
3. **Regenerate Tranduil's patches:** run `python scripts/make_patches.py`. It reads Chromium's own
   files for the new version from chromium.googlesource.com, applies only the upstream patches that
   touch them, and rewrites every file in `patches/tranduil/`. Never regenerate or hand-edit a
   patch against `E:\tw\ucw\build\src`: by then domain substitution has run and Tranduil's patches
   may already be applied, so the result won't apply. If an edit's anchor has moved, the script
   stops and names it; update the matching function in `scripts/edits.py` or `scripts/rebrand.py`.
   Then run `python -m pytest tests/unit`.
4. **If a patch can't be fixed in time:** only `crlset.patch` may be dropped (`--drop crlset.patch`).
   Without it, upstream keeps the component updater blocked, so the release loses certificate
   revocation updates and gains no traffic. Note it in the changelog and restore it next revision.
   `branding.patch`, `coexist.patch`, `update-launch.patch` and `extension.patch` can't be dropped:
   fix them.
5. **Build:** from an x64 Developer Command Prompt for VS 2022:

   ```
   python scripts/tbuild.py --rev 1 --sign azure --base-url https://<site>/tranduil/update
   ```

   Use `--rev 1` for a new Chromium version. For a Tranduil-only fix on the same Chromium, use the
   next number (2, 3, ...). The version becomes `MAJOR.MINOR.BUILD.(PATCH*100 + rev)`.
   The build's `copy_extension` stage stops if the blocker's rules (`node extension/shield/build.mjs`)
   or the code lifted from Search (`python scripts/lift_search.py`) are out of date; rerun the one it
   names and commit the result.
6. **Test:**
   - `python -m pytest tests/unit` must be all green;
   - `node --test "extension/test/*.test.js"` and, against the new `out\Default\chrome.exe`,
     `node --test --test-concurrency=1 "tests/ext/*.test.js"` (set `TRANDUIL_CHROME` for another
     build);
   - then the e2e tests, with `TRANDUIL_INSTALLER` set to the new installer;
   - and the update rehearsal, with `TRANDUIL_OLD_INSTALLER` and `TRANDUIL_NEW_RELEASE` set.
7. **Network audit:** if `test_network_audit.py` shows a new host, the website's "what leaves your
   PC" table (drafted in `docs/network.md`) must change before the release goes out, or the host must be removed.
8. **Publish:** upload everything in `E:\tw\release\<version>\` to the site's `tranduil/update/`
   folder. Upload `stable.json` and `stable.json.sig` **last**, so no copy ever sees a manifest
   for an installer that isn't there yet.

## Keys

| Key | Where | If lost |
|---|---|---|
| Update-signing key (Ed25519) | `%USERPROFILE%\.tranduil-keys\update_priv.key`, made once by `python scripts/keys.py new` | Installed copies can't update any more. Make a new key and ship a build that people must install by hand. **Keep an offline backup.** |
| Code-signing (Azure Trusted Signing) | Azure account; `TRANDUIL_AZURE_METADATA`, `TRANDUIL_AZURE_DLIB`, `TRANDUIL_RELEASE_SUBJECT` (the certificate subject exactly as Windows shows it, for example from `Get-AuthenticodeSignature`) | Azure renews the certificate itself about daily, which is fine: installed updaters check the subject and a trusted chain, not the thumbprint. If the validated identity (so the subject) ever changes, ship one release that accepts both subjects before switching. |
| Test code-signing | `%USERPROFILE%\.tranduil-keys\test-codesign.pfx` | Run `tbuild.py --sign test` and it makes a new one. Test builds only. |

## Build machine

`python scripts/check_env.py` lists what's missing. Build times and disk use are in
`docs/build-notes.md`.
