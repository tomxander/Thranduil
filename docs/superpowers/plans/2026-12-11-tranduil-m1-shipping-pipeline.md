# Tranduil M1: Shipping Pipeline Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Produce a rebranded, signed, auto-updating Tranduil build from ungoogled-chromium-windows on this PC, and rehearse one real upstream security update end to end (158 → 159).

**Architecture:** Our repo pins ungoogled-chromium-windows as a submodule. `prepare_tree.py` copies it into a short-path work folder and appends our own patch series to its `patches/series`, then upstream's `build.py` and `package.py` do the build. Our additions are deliberately few:
- C++ patches for branding, versioning, CRLSet updates and starting the updater;
- `signer.py` for code signing;
- a small Go updater, `tranduil_update.exe`;
- `make_release.py`, which writes the static update feed for Tom's website.

**Tech Stack:**
- Build: ungoogled-chromium-windows `159.0.8154.58-1.1` (Chromium 159.0.8154.58), and `158.0.8127.107-1.1` for the rehearsal's first build.
- Scripting and tests: Python 3.15 with pytest.
- Updater: Go 1.23 or later, standard library only.
- Signing: Windows SDK `signtool.exe`, and Azure Trusted Signing once Tom funds it.

**Spec:** `docs/specs/2026-12-11-windows-browser-design.md` (approved 11 Dec 2026). This plan covers milestone **M1** only. M2, M3 and M4 each get their own plan once this one ships.

## Global Constraints

- **Product name:** `Tranduil`. Use it in every user-visible string, the install folder and the user data folder. Never "Search", and never Search's icon.
- **User-agent:** unchanged from Chromium. Don't add a Tranduil token.
- **Network rule:** nothing contacts any server in the background except:
  - the daily update check to Tom's website;
  - certificate revocation list (CRLSet) updates;
  - updates to extensions the user installed;
  - ad-block filter-list updates (M2).

  No telemetry, no crash upload, no Google services. Safe Browsing stays off; its Settings switch comes in M2.
- **Updates:** check once a day, download, verify the signature, and swap in on the next launch. Never restart the browser.
- **Security clock:** a release ships within 7 days of each upstream ungoogled-chromium-windows release. Every Tranduil patch must be droppable: removing it from `patches/series` still builds.
- **Ownership:** Tom personally, with no Acsia or Office Commun names anywhere. The installer ships Chromium's and ungoogled-chromium's licence notices (`about:credits`, plus `LICENSE` files in the release folder).
- **Platform:** Windows 10/11 x64 only. Per-user install, no admin needed.
- **Version scheme:** `MAJOR.MINOR.BUILD.(upstreamPATCH*100 + tranduilRev)`.
  - Example: upstream `159.0.8154.58` with Tranduil revision 1 becomes `159.0.8154.5801`.
  - `tranduilRev` starts at 1 and resets to 1 on each new upstream version.
- **Paths:**
  - repo root `E:\Claude\Thranduil`;
  - build work folder `E:\tw` (short, to stay under `MAX_PATH`);
  - signing keys `%USERPROFILE%\.tranduil-keys\`, never inside the repo.

## Review Focus

1. **An existing Chromium, ungoogled-chromium or Chrome install.** Tranduil installs and runs alongside it with its own install folder, user data, registry keys and COM CLSIDs. Uninstalling one leaves the other untouched. Test: Task 5, `test_coexists_with_ungoogled_chromium`.
2. **An update arriving while Tranduil is open.** Nothing closes or restarts. The new version takes over on the next launch. Test: Task 9, `test_update_staged_while_running`.
3. **A bad update.** If the signature is wrong, the hash doesn't match, the download is truncated, an older version is offered, or the feed is offline, nothing changes and one log line is written. Test: Task 6, `TestRejects*`.
4. **A fresh profile left idle.** It contacts no host outside the network rule. Test: Task 8, `test_idle_fresh_profile_contacts_only_allowed_hosts`.
5. **A Windows user name with spaces and non-ASCII characters** (for example `C:\Users\José Ñ`). Install, first run and update all work. Test: Task 9, `test_install_and_update_under_unicode_profile_path`.

---

## File Structure

```
E:\Claude\Thranduil\
  .gitignore                     Search.dmg, build/, __pycache__, *.pfx, keys
  upstream\ucw\                  git submodule: ungoogled-chromium-windows (pinned tag)
  patches\
    series                       our patches, in apply order, applied after upstream's
    tranduil\branding.patch      BRANDING, install modes, strings, icons
    tranduil\version.patch       chrome/VERSION PATCH field = upstreamPATCH*100+rev
    tranduil\crlset.patch        lets only the CRLSet component through
    tranduil\update-launch.patch browser starts tranduil_update.exe once a day
  branding\
    BRANDING                     product values copied into chrome/app/theme/chromium/BRANDING
    install_modes.json           Tranduil's app GUID, registry and CLSID values
    icons\                       placeholder icon set (Tom's icon replaces it later)
  scripts\
    check_env.py                 build machine prerequisites
    prepare_tree.py              copy upstream to E:\tw and merge our series
    rebrand_strings.py           Chromium to Tranduil in user-visible .grd/.grdp strings
    signer.py                    signs binaries with a test cert or Azure Trusted Signing
    make_release.py              installer, manifest, signature and sums for the website
    keys.py                      makes the Ed25519 update-signing keypair
    tbuild.py                    one command: prepare, build, sign, package, release
  updater\                       Go module tranduil/updater
    cmd\tranduil_update\main.go
    update\manifest.go           fetch and verify the feed
    update\version.go            compare versions
    update\install.go            download, check hash and Authenticode, run the installer
    update\*_test.go
  tests\                         pytest
    unit\...                     fast, no Chromium build needed
    e2e\...                      need a built or installed Tranduil; marked @pytest.mark.e2e
  docs\
    build-notes.md               measured build time, disk use, versions
    RELEASING.md                 the 7-day security-update runbook
```

---

### Task 1: Repo, pinned upstream and build-machine check

**Files:**
- Create: `.gitignore`, `scripts/check_env.py`, `tests/unit/test_check_env.py`, `docs/build-notes.md`
- Create: submodule `upstream/ucw` at tag `158.0.8127.107-1.1`. The first build is the rehearsal's "old" version; Task 9 moves to `159.0.8154.58-1.1`.

**Interfaces:**
- Produces: `check_env.run_checks(probe: Probe) -> list[CheckResult]` where `CheckResult = (name: str, ok: bool, detail: str)` and `Probe` is a small class whose methods read the real machine (`free_gb(drive)`, `long_paths_enabled()`, `vs_components()`, `sdk_versions()`, `python_module_version(name)`, `which(exe)`). Tests pass a fake `Probe`.
- CLI: `python scripts/check_env.py` exits 0 when every check passes and prints one line per check.

- [ ] **Step 1:** In `E:\Claude\Thranduil`, run `git init`, add `.gitignore` (it must list `Search.dmg`), and add the submodule: `git submodule add https://github.com/ungoogled-software/ungoogled-chromium-windows.git upstream/ucw`, then `git -C upstream/ucw checkout --recurse-submodules 158.0.8127.107-1.1`.
- [ ] **Step 2: Write failing tests** in `tests/unit/test_check_env.py`. With a fake `Probe` reporting:
  - E: free 80 GB → the `disk_e` check fails, and its detail names the shortfall against `MIN_FREE_GB = 110`;
  - LongPathsEnabled 0 → the `long_paths` check fails;
  - `httplib2` at `0.21.0` → fails; `0.22.0` passes;
  - `clang` at `21.1.7` passes;
  - SDK list without `10.0.26100.0` → fails;
  - VS components missing `Microsoft.VisualStudio.Component.VC.ATLMFC` → fails;
  - all good → every result is ok.
- [ ] **Step 3: Run** `pytest tests/unit/test_check_env.py -v` and expect FAIL (module missing).
- [ ] **Step 4: Implement** `run_checks` and the real `Probe`:
  - VS: `vswhere -products * -requires Microsoft.VisualStudio.Workload.NativeDesktop -property installationPath`, plus `-requiresAny` for components.
  - Long paths: registry `HKLM\SYSTEM\CurrentControlSet\Control\FileSystem\LongPathsEnabled`.
  - Required: 7-Zip, `git`, `python3.exe` on PATH (not the Store alias).
  - Required VS components: `VC.Tools.x86.x64`, `VC.ATLMFC`, `Windows11SDK.26100`, and the Debugging Tools for Windows SDK feature.
- [ ] **Step 5: Run** the unit tests and expect PASS.
- [ ] **Step 6: Tom does (manual):**
  - free at least 15 GB on C:;
  - install VS 2022 Build Tools with the components above;
  - install 7-Zip and Go;
  - `pip install httplib2==0.22.0 clang==21.1.7`;
  - enable long paths.

  Then run `python scripts/check_env.py`. Expected: every line `OK`, except `disk_e` while E: is under 110 GB. That one is the open budget item, and the build can be attempted anyway.
- [ ] **Step 7: Commit:** `chore: repo skeleton, pinned upstream 158.0.8127.107-1.1, env check`.

### Task 2: Patch overlay and a stock upstream build

**Files:**
- Create: `scripts/prepare_tree.py`, `patches/series` (empty at first), `tests/unit/test_prepare_tree.py`
- Modify: `docs/build-notes.md`

**Interfaces:**
- Produces: `prepare_tree.prepare(upstream: Path, ours: Path, work: Path) -> Path`. It returns `work/ucw`, a copy of upstream whose `patches/series` ends with our series lines prefixed `tranduil/`, and whose `patches/tranduil/` holds our patch files. If `work/ucw/build/download_cache` exists, it is kept: re-runs must not re-download the Chromium source.
- CLI: `python scripts/prepare_tree.py --work E:\tw`

- [ ] **Step 1: Write failing tests**, using small fixture folders:
  - **`test_appends_our_series_after_upstream`:** upstream series `a.patch\nb.patch\n` plus ours `x.patch\n` gives `a.patch\nb.patch\ntranduil/x.patch\n`.
  - **`test_copies_patch_files`:** our patch files appear under the work copy's `patches/tranduil/`.
  - **`test_keeps_download_cache`:** a file in `build/download_cache` survives a second `prepare`.
  - **`test_rerun_is_idempotent`:** running `prepare` twice gives no duplicate series lines.
  - **`test_missing_patch_file_errors`:** a series entry with no file raises `FileNotFoundError` naming it.
- [ ] **Step 2: Run** them and expect FAIL. **Step 3: Implement.** **Step 4: Run** them and expect PASS.
- [ ] **Step 5: Stock build.** With our series empty, run in a VS 2022 x64 Developer Command Prompt (admin):
  - `python scripts/prepare_tree.py --work E:\tw`
  - `cd E:\tw\ucw && python3 build.py && python3 package.py`

  Expected: `build\ungoogled-chromium_158.0.8127.107-1.1_installer_x64.exe` exists, and `build\src\out\Default\chrome.exe --version` prints `Chromium 158.0.8127.107`.
- [ ] **Step 6:** In `docs/build-notes.md`, record the wall-clock time, peak disk use of `E:\tw`, and any upstream README step that differed in practice.
- [ ] **Step 7: Commit:** `feat: patch overlay; stock upstream build reproduced`.

### Task 3: Branding

**Files:**
- Create: `branding/BRANDING`, `branding/install_modes.json`, `branding/icons/` (placeholder), `scripts/rebrand_strings.py`, `patches/tranduil/branding.patch`, `tests/unit/test_rebrand_strings.py`
- Modify: `patches/series`

**Interfaces:**
- Produces: `rebrand_strings.rebrand(text: str) -> str`. It replaces `Chromium` with `Tranduil` in message text of `chrome/app/chromium_strings.grd` and `chrome/app/settings_chromium_strings.grdp`. It leaves untouched message `name=` attributes, `desc=` attributes, URLs, and the phrase `Chromium open source project` (the credits must keep naming the engine).
- `branding/BRANDING` values:
  - `COMPANY_FULLNAME=Tranduil`
  - `COMPANY_SHORTNAME=Tranduil`
  - `PRODUCT_FULLNAME=Tranduil`
  - `PRODUCT_SHORTNAME=Tranduil`
  - `PRODUCT_INSTALLER_FULLNAME=Tranduil Installer`
  - `PRODUCT_INSTALLER_SHORTNAME=Tranduil Installer`
  - `COPYRIGHT=Copyright @LASTCHANGE_YEAR@ Tom and the Chromium Authors. All rights reserved.`
- `branding/install_modes.json`: newly generated GUIDs for the app GUID, toast activator CLSID and elevator CLSID/IID. Install folder `%LOCALAPPDATA%\Tranduil\Application`, user data `%LOCALAPPDATA%\Tranduil\User Data`, registry root `Software\Tranduil`. [VERIFY at 158/159: these live in `chrome/install_static/chromium_install_modes.cc` and `.h`.]
- `branding.patch` is generated from a source tree with `rebrand_strings.py` and the two branding files applied. It must apply cleanly to both 158 and 159.

- [ ] **Step 1: Write failing tests:**
  - **`test_replaces_in_message_text`:** `<message name="IDS_PRODUCT_NAME">Chromium</message>` becomes `…>Tranduil</message>`.
  - **`test_keeps_name_attribute`:** `name="IDS_CHROMIUM_X"` is unchanged.
  - **`test_keeps_engine_credit`:** `the Chromium open source project` is unchanged.
  - **`test_keeps_urls`:** `https://www.chromium.org/x` is unchanged.
  - **`test_counts`:** on the fixture copy of `chromium_strings.grd` (taken from 158), the number of replacements equals a fixed number recorded once in the test.
- [ ] **Step 2: Run** them and expect FAIL. **Step 3: Implement.** **Step 4: Run** them and expect PASS.
- [ ] **Step 5: Generate the patch.** In `E:\tw\ucw\build\src`:
  - apply `rebrand_strings.py` to both files;
  - copy `branding/BRANDING` over `chrome/app/theme/chromium/BRANDING`;
  - set the values from `install_modes.json`;
  - copy the placeholder icons over `chrome/app/theme/chromium/win/` and `chrome/app/theme/default_100_percent/chromium/`;
  - save the result with `git diff > patches/tranduil/branding.patch`;
  - add `branding.patch` to `patches/series`.
- [ ] **Step 6: Commit:** `feat: Tranduil branding patch`. It is verified on a build in Task 5.

### Task 4: Version scheme and CRLSet-only component updates

**Files:**
- Create: `patches/tranduil/version.patch`, `patches/tranduil/crlset.patch`, `scripts/version.py`, `tests/unit/test_version.py`
- Modify: `patches/series`

**Interfaces:**
- Produces: `version.tranduil_version(upstream: str, rev: int) -> str`. For example `("159.0.8154.58", 1)` returns `"159.0.8154.5801"`. It raises `ValueError` if `rev` is not between 1 and 99, or if upstream doesn't have 4 parts.
- Also: `version.write_version_patch(src: Path, rev: int)` rewrites `chrome/VERSION`'s `PATCH=` line in the source tree. `tbuild.py` calls it; the patch file holds no hard-coded number.
- `crlset.patch` does two things:
  - it stops domain substitution from rewriting the component-updater update URL;
  - it registers only the CRLSet component (`crl_set_component_installer`), so no other component ever fetches.

  [VERIFY at 158: the update URL is in `components/component_updater/configurator_impl.cc`, and component registration is in `chrome/browser/component_updater/registration.cc`. Add the URL's file to `upstream`'s `domain_substitution.list` exclusions with a line in `prepare_tree.py`, covered by a new unit test `test_excludes_component_updater_from_domsub`.]

- [ ] **Step 1: Write failing tests:**
  - `test_tranduil_version_examples`: `("158.0.8127.107",1)` → `"158.0.8127.10701"`, and `("159.0.8154.58",1)` → `"159.0.8154.5801"`.
  - `test_rev_bounds`: `rev=0` and `rev=100` raise.
  - `test_newer_after_upstream_bump`: as tuples of ints, `"158.0.8127.10701"` < `"159.0.8154.5801"`.
  - `test_excludes_component_updater_from_domsub` (in `test_prepare_tree.py`).
- [ ] **Step 2: Run** them and expect FAIL. **Step 3: Implement.** **Step 4: Run** them and expect PASS.
- [ ] **Step 5:** Make `crlset.patch` against 158 and add both patches to `patches/series`.
- [ ] **Step 6: Commit:** `feat: Tranduil version scheme; CRLSet-only component updates`. It is verified on a build in Tasks 5 and 8.

### Task 5: Signing, a branded build and coexistence

**Files:**
- Create: `scripts/signer.py`, `tests/unit/test_signer.py`, `tests/e2e/test_install.py`, `tests/e2e/conftest.py`
- Modify: `docs/build-notes.md`

**Interfaces:**
- Produces: `signer.sign(paths: list[Path], backend: Literal["test","azure"]) -> None` and `signer.verify(path: Path) -> bool`. Both wrap `signtool sign /fd SHA256 /tr <timestamp> /td SHA256` and `signtool verify /pa`.
  - The `test` backend uses a self-signed certificate made once by `signer.make_test_cert()`, saved in `%USERPROFILE%\.tranduil-keys\test-codesign.pfx` and trusted only in the current user's store.
  - The `azure` backend uses Trusted Signing's `/dlib` and `/dmdf` options. Its metadata file path comes from env `TRANDUIL_AZURE_METADATA`. Until Tom funds it, calling it raises `RuntimeError("Azure Trusted Signing not configured")`.
- Build order (so inner binaries are signed before the installer packs them): ninja `chrome chromedriver`, then sign `chrome.exe`, `chrome_proxy.exe`, `chrome.dll`, `chrome_elf.dll`, `elevation_service.exe`, `notification_helper.exe` and `setup.exe` in `out\Default`, then ninja `mini_installer`, then sign `mini_installer.exe`. `tbuild.py` (Task 9) runs it in this order; for this task, run it by hand.
- e2e fixture `installed_tranduil(installer: Path) -> Path` (in `conftest.py`): runs `installer --do-not-launch-chrome`, waits, yields the `chrome.exe` path under `%LOCALAPPDATA%\Tranduil\Application`, and uninstalls after (`setup.exe --uninstall --force-uninstall`). [VERIFY flag names against `chrome/installer/util/util_constants.cc` at 158.]

- [ ] **Step 1: Write failing unit tests:**
  - `test_test_backend_signs_and_verifies` (signs a copied tiny exe, then `verify` is True);
  - `test_verify_false_for_unsigned`;
  - `test_azure_backend_unconfigured_raises`.
- [ ] **Step 2: Run** them and expect FAIL. **Step 3: Implement.** **Step 4: Run** them and expect PASS.
- [ ] **Step 5: Write e2e tests:**
  - **`test_version_string`:** installed `chrome.exe --version` prints `Tranduil 158.0.8127.10701`.
  - **`test_install_paths`:** `%LOCALAPPDATA%\Tranduil\Application\chrome.exe` exists, `HKCU\Software\Tranduil` exists, and nothing new appears under `HKCU\Software\Chromium`.
  - **`test_signed`:** `signer.verify` is True for the installed `chrome.exe` and `chrome.dll`.
  - **`test_coexists_with_ungoogled_chromium`:**
    - install stock `ungoogled-chromium_158.0.8127.107-1.1_installer_x64.exe` (from Task 2), then Tranduil;
    - launch both with `--user-data-dir` unset for 10 s;
    - both processes are alive and each profile folder is its own;
    - uninstall Tranduil; ungoogled-chromium's `chrome.exe` still exists and still launches.
- [ ] **Step 6: Build.** Run `prepare_tree.py`, apply `write_version_patch(rev=1)`, then the build order above with `backend="test"`, then `package.py`.
- [ ] **Step 7: Run** `pytest tests/e2e/test_install.py -v -m e2e` and expect 4 passed.
- [ ] **Step 8: Commit:** `feat: signing (test backend), first branded signed build`.

### Task 6: Updater core (Go)

**Files:**
- Create: `updater/go.mod` (`module tranduil/updater`), `updater/update/manifest.go`, `updater/update/version.go`, `updater/update/install.go`, `updater/update/*_test.go`

**Interfaces:**
- Feed (static files on Tom's website, under `https://<tom-site>/tranduil/update/`). The real host is a constant set by Tom in `updater/cmd/tranduil_update/main.go`'s `defaultFeed`; tests use `httptest`.
  - `stable.json`: `{"version":"159.0.8154.5801","url":"https://…/Tranduil_159.0.8154.5801_installer_x64.exe","sha256":"<hex>","size":<bytes>}`
  - `stable.json.sig`: the raw 64-byte Ed25519 signature of the exact bytes of `stable.json`.
- `func FetchManifest(ctx context.Context, feed string, pub ed25519.PublicKey) (Manifest, error)`. It verifies the signature before parsing.
- `func Newer(installed, offered string) (bool, error)`. It compares 4-part dotted ints.
- `func Download(ctx context.Context, m Manifest, dir string) (string, error)`. It returns the installer path only if the size and SHA-256 match, and deletes the file otherwise.
- `func VerifyAuthenticode(path string, wantSubject string) error`. It calls `WinVerifyTrust` (`golang.org/x/sys/windows` is the one allowed dependency) and checks that the signer subject contains `wantSubject`.
- `func Stage(installer string) error`. It runs the installer with `--do-not-launch-chrome` and returns when it exits. Chromium's installer leaves `new_chrome.exe` when the browser is running and swaps it in on the next launch. [VERIFY at 158: in-use update behaviour of `setup.exe`.]

- [ ] **Step 1: Write failing tests** (`go test ./...`, httptest feeds, keys made in the test):
  - **`TestAcceptsValidFeed`:** returns the manifest.
  - **`TestRejectsBadSignature`:** a flipped byte in `stable.json` gives `ErrSignature`.
  - **`TestRejectsMissingSig`:** a 404 on `.sig` gives `ErrSignature`.
  - **`TestRejectsOlderOrSame`:** `Newer("159.0.8154.5801","159.0.8154.5801")` and `Newer("159.0.8154.5801","158.0.8127.10701")` are both false.
  - **`TestRejectsHashMismatch`:** `Download` returns `ErrHash` and the file is gone.
  - **`TestRejectsTruncated`:** the server closes the connection mid-body; `Download` returns an error and the file is gone.
  - **`TestFeedOffline`:** a closed port gives a network error and no panic.
  - **`TestRejectsWrongSigner`:** an exe signed by another cert fails `VerifyAuthenticode` with `ErrSigner`.
- [ ] **Step 2: Run** `go test ./...` in `updater/` and expect FAIL. **Step 3: Implement.** **Step 4: Run** it and expect PASS.
- [ ] **Step 5: Commit:** `feat(updater): signed feed, version compare, verified download`.

### Task 7: Updater executable, daily launch and release feed

**Files:**
- Create: `updater/cmd/tranduil_update/main.go`, `updater/cmd/tranduil_update/main_test.go`, `scripts/keys.py`, `scripts/make_release.py`, `tests/unit/test_make_release.py`, `patches/tranduil/update-launch.patch`
- Modify: `patches/series`, `scripts/signer.py` (add `tranduil_update.exe` to the signed list)

**Interfaces:**
- `tranduil_update.exe --check [--feed URL] [--state DIR]`:
  - Default state folder: `%LOCALAPPDATA%\Tranduil\Update\`.
  - It exits 0 without any network call if `last_check` in `state.json` is under 24 h old.
  - Otherwise it runs `FetchManifest`, `Newer` against the installed version (read from the `Application\<version>\` folder names), then `Download`, `VerifyAuthenticode` and `Stage`.
  - It writes one line per run to `update.log` (time, result, versions), keeping the last 200 lines.
  - Errors never show UI.
  - The public key is embedded with `//go:embed update_pub.key`; that file is written by `keys.py`.
- `keys.py new`: writes `%USERPROFILE%\.tranduil-keys\update_priv.key` (refuses to overwrite) and `updater/cmd/tranduil_update/update_pub.key`.
- `make_release.make(installer: Path, version: str, base_url: str, out: Path, priv_key: Path) -> None`. It writes:
  - `out/stable.json` with sha256 and size computed;
  - `out/stable.json.sig`;
  - `out/SHA256SUMS`;
  - a copy of the installer as `Tranduil_<version>_installer_x64.exe`;
  - `out/LICENSES/` (ungoogled-chromium's `LICENSE`, plus the build's `about_credits.html` from `out\Default\gen\components\resources\`). [VERIFY path at 158.]
- `update-launch.patch`: 60 s after browser startup, on the UI thread's post-startup task, the browser launches `<install dir>\tranduil_update.exe --check` detached with `base::LaunchProcess`, at most once per browser session. No IPC, no UI. It is placed next to the startup code in `chrome/browser/chrome_browser_main_win.cc` [VERIFY]. The installer must ship `tranduil_update.exe`: add it to `chrome/installer/mini_installer/chrome.release` [VERIFY].

- [ ] **Step 1: Write failing tests:**
  - **Go, `main_test.go`:**
    - `TestSkipsWithin24h`: no HTTP request is made.
    - `TestChecksAfter24h`: one request is made.
    - `TestLogCapped`: after 250 runs the log has 200 lines.
  - **Python, `test_make_release.py`:**
    - `test_manifest_matches_installer`: sha256 and size are right.
    - `test_signature_verifies`: checked with `cryptography`'s Ed25519 public key.
    - `test_refuses_unsigned_installer`: `make` raises if `signer.verify(installer)` is False.
- [ ] **Step 2: Run** them and expect FAIL. **Step 3: Implement.** **Step 4: Run** them and expect PASS.
- [ ] **Step 5:** Run `python scripts/keys.py new`. Make `update-launch.patch` and add `tranduil_update.exe` to the installer manifest.
- [ ] **Step 6: Commit:** `feat: updater exe, daily launch from browser, release feed tooling`.

### Task 8: Network audit and second branded build

**Files:**
- Create: `tests/e2e/test_network_audit.py`, `tests/e2e/netlog.py`

**Interfaces:**
- `netlog.hosts(path: Path) -> set[str]` returns every host in a Chromium NetLog JSON file that had a socket connect or a DNS resolve.
- Allowed hosts are the constant `ALLOWED = {<tom-site host>, <CRLSet update host after Task 4>}`. Any extension or filter-list hosts arrive in M2.

- [ ] **Step 1: Write the unit-level test** `test_hosts_parses_fixture` against a small saved NetLog fixture, and expect FAIL. **Step 2: Implement** `hosts`, and expect PASS.
- [ ] **Step 3: Write e2e tests:**
  - **`test_idle_fresh_profile_contacts_only_allowed_hosts`:**
    - launch the installed Tranduil with a new temp `--user-data-dir`, `--log-net-log=<tmp>/net.json` and `about:blank`;
    - wait 180 s, close, run `hosts()`;
    - `hosts - ALLOWED == set()`.
  - **`test_crlset_component_updates`:** after the same run, `<profile>\..\CertificateRevocation\` (crlset folder [VERIFY]) holds a non-empty CRLSet.
  - **`test_no_google_hosts`:** no host ends in `google.com`, `googleapis.com`, `gstatic.com` or `gvt1.com`, apart from the one CRLSet host if it is on that domain. If it is, record it in `docs/build-notes.md` for the website's "what leaves your PC" table.
- [ ] **Step 4:** Rebuild 158 with all four patches (`rev=1`), install it, and run `pytest tests/e2e -m e2e -v`. Expected: all pass.
- [ ] **Step 5: Commit:** `test: network audit on idle fresh profile; CRLSet restored`.

### Task 9: One-command build, runbook and the 158 → 159 rehearsal

**Files:**
- Create: `scripts/tbuild.py`, `tests/unit/test_tbuild.py`, `tests/e2e/test_update.py`, `docs/RELEASING.md`
- Modify: `upstream/ucw` (bump to `159.0.8154.58-1.1`), `patches/tranduil/*.patch` (rebase as needed), `docs/build-notes.md`

**Interfaces:**
- `tbuild.py --rev N --sign {test,azure} --base-url URL [--drop PATCH ...]` runs, in order:
  1. `check_env`;
  2. `prepare_tree`, minus any `--drop` patches;
  3. `write_version_patch`;
  4. upstream `build.py`, with ninja split as in Task 5;
  5. signing;
  6. `package.py`;
  7. `make_release` into `E:\tw\release\<version>\`.

  It stops at the first failure and prints the stage name.
- `tbuild.plan_stages(args) -> list[str]` returns the stage names. It is unit-tested without running anything.
- `--drop` is how a security release ships without a broken Tranduil patch (Global Constraints: droppable patches).
- `tests/e2e/test_update.py` uses a local feed served by `python -m http.server` from the release folder, passed with `--feed`.

- [ ] **Step 1: Write failing unit tests:**
  - `test_stage_order`;
  - `test_drop_removes_patch_from_series` (through `prepare_tree`);
  - `test_drop_unknown_patch_errors`;
  - `test_azure_without_config_stops_before_build`.
- [ ] **Step 2: Run** them and expect FAIL. **Step 3: Implement.** **Step 4: Run** them and expect PASS.
- [ ] **Step 5: Rehearsal, part one.** Keep the 158 `rev=1` installer and release from Task 8. Bump the submodule to `159.0.8154.58-1.1`. Run `tbuild.py --rev 1 --sign test --base-url http://127.0.0.1:8765`, rebasing our four patches with quilt per upstream's README "Updating patches" if any fail. In `docs/build-notes.md`, record every patch that needed rebasing and the human time it took. That number tests the design's "more than a day per update" anti-goal.
- [ ] **Step 6: Write e2e tests:**
  - **`test_update_158_to_159`:**
    - install 158;
    - serve the 159 release locally;
    - run `tranduil_update.exe --check --feed http://127.0.0.1:8765/`;
    - relaunch; `chrome.exe --version` reports `159.0.8154.5801`.
  - **`test_update_staged_while_running`:**
    - install 158 and launch it;
    - run the check;
    - 158's browser process is still running with the same PID 30 s later, and `new_chrome.exe` exists;
    - close the browser and relaunch; it is 159.
  - **`test_install_and_update_under_unicode_profile_path`:** run the two tests above with `LOCALAPPDATA` pointed at `C:\Users\Public\tw-test\José Ñ\AppData\Local` (a test-made folder) [VERIFY that the installer honours an overridden `LOCALAPPDATA`; if not, run it under a temporary local user named `José Ñ` created with `net user`].
  - **`test_no_update_when_feed_offers_same`:** with a feed offering 159 to 159, the log says "up to date" and nothing changes.
- [ ] **Step 7: Run** `pytest tests/e2e/test_update.py -m e2e -v` and expect 4 passed.
- [ ] **Step 8: Write `docs/RELEASING.md`.** It is the 7-day runbook:
  - watch ungoogled-chromium-windows tags;
  - bump the submodule;
  - `tbuild.py`, with `--drop` if a patch blocks;
  - `pytest -m e2e`;
  - upload `release\<version>\` to Tom's site;
  - update the "what leaves your PC" table if Task 8's host list changed.

  It also covers where the private key lives and what to do if it is lost: a new key means shipping a manually installed build.
- [ ] **Step 9: Commit:** `feat: one-command build; 158→159 update rehearsed; release runbook`.

---

## Not in M1 (tracked for later plans)

- **Before public release (Tom):**
  - Azure Trusted Signing (the `azure` backend raises until it is funded);
  - the real feed host;
  - Tom's icon;
  - a trademark check on the name.
- **M2:**
  - the built-in extension;
  - Chromium defaults per spec §6.4;
  - Safe Browsing's Settings switch;
  - filter-list update hosts added to `ALLOWED`;
  - the public "what leaves your PC" table.
- **M3:** the window patches (§6.1).
- **M4:**
  - winget and Scoop manifests;
  - importers;
  - Chrome Web Store installs;
  - folder sync, peek and agents.
- **CI:** GitHub Actions builds, like upstream's 6-stage `reusable-build.yml`. They are free only if the Tranduil repo is public; Tom decides that before M2.
