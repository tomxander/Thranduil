# Tranduil Z1: Zen built here, as Tranduil, locked down and updatable. Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Tranduil build of Zen 1.26b (Firefox 162) that builds on this PC, carries Tranduil's name and placeholder icon, contacts only the hosts in the published table, installs per user from a signed installer, and updates itself from a feed on Tom's site. One security update is rehearsed end to end.

**Architecture:**
- **Pin and overlay.** Tranduil pins a Zen release, as M1 pinned ungoogled-chromium.
  - `upstream/zen.pin` names the tag and commit.
  - `scripts/fetch_zen.py` checks it out to `E:\tw\zen`.
  - Tranduil's changes are applied on top, either as overlay files copied into the checkout (branding, a `prefs/tranduil/` folder) or as small edits generated into `patches/zen/*.patch`.
- **Build.** `scripts/zbuild.py` drives Zen's own commands (`npm run init`, `npm run build`, packaging), then signing, MAR packaging and release. It works like M1's `tbuild.py` and reuses its signer and release code where they fit.
- **No Zen history here.** The repo stays small, and each Zen update is "move the pin, regenerate, rebuild".

**Tech Stack:**
- Zen's `surfer` + Firefox `mach` on Windows: MozillaBuild, VS Build Tools, Rust, Node 24, Python 3, 7-Zip, sccache.
- Python and pytest for our scripts.
- Node for browser tests over WebDriver BiDi, which replaces Chromium's DevTools protocol (Firefox has no CDP).
- Firefox's MAR updater with our own signing key.

**Spec:** `docs/specs/2026-12-15-tranduil-on-zen-design.md` (sections 3, 4, 6, 7a, 9a).

## Facts this plan rests on (checked 15 Dec 2026)

| Fact | Source |
|---|---|
| Zen 1.26b is on Firefox 162; branch `dev`; MPL 2.0 | GitHub API; `surfer.json` |
| Native Windows build: MozillaBuild, 7-Zip, VS "Desktop development with C++", Git, Python 3, Node 21+, sccache, Rust/Cargo, 30 GB free; `npm i`, `npm run init`, `python3 ./scripts/update_en_US_packs.py`, `npm run build`, `npm start`; `npm run build:ui` for JS-only rebuilds | docs.zen-browser.app/contribute/desktop/building |
| Zen's own Windows CI cross-compiles on Ubuntu with MSVC 14.51 (VS 2026) from `get_vs.py vs2026.yaml` | `.github/workflows/windows-release-build.yml`, `configs/windows/mozconfig` |
| Prefs are YAML per area: `prefs/firefox`, `prefs/zen`, `prefs/privatefox` (Betterfox-derived) | `prefs/README.md` |
| Branding lives in `configs/branding/<brand>/`; app name, basename and distribution id are set in `configs/common/mozconfig` from surfer variables | `configs/` |
| Widevine is enabled for x86_64 (`--enable-eme=widevine,wmfcdm`) | `configs/windows/mozconfig` |
| MAR signing uses a self-generated key and NSS config (`scripts/mar_sign.sh`) | Zen repo |
| This PC: VS 2022 Build Tools, Node 24, Python 3.15, 7-Zip, Git present; no MozillaBuild; no Rust found yet; WSL present with no distro; C: about 6 GB free, E: about 200 GB | checked here |

## Global Constraints

- **Names.** Product name Tranduil, binary `tranduil.exe`, vendor "Tranduil". Never "Search" or its icon. Never "Zen" in user-facing branding; Zen's MPL notices stay.
- **Disk.** Mozilla's toolchain state goes to `E:\tw\mozbuild` (`MOZBUILD_STATE_PATH`), and all build temp to `E:\tw\tmp`. Nothing large on C:.
- **Network rule (spec 7a, 9a).** A closed allowlist:
  - Allowed:
    - the Tranduil update feed;
    - Remote Settings for security collections;
    - CRLite/OneCRL;
    - Widevine and OpenH264 downloads;
    - anything user-triggered.
  - Off:
    - telemetry, studies (Normandy), Pocket, recommendations, Firefox Accounts and Sync;
    - captive-portal and connectivity checks;
    - DoH (unless the user turns it on);
    - Safe Browsing (off, but switchable);
    - the Zen Mods store.
- **Signing.** Test-signed with the existing test certificate, as M1. The MAR key is Tranduil's own and is never committed (`C:\Users\USER\.tranduil-keys\`, as before).
- **Security clock.** Within 7 days of each Zen release that carries a Firefox security fix (`docs/RELEASING.md`).
- **Installs need Tom.** Anything that installs software (MozillaBuild, Rust, VS components) needs Tom's go-ahead; it may need administrator rights. Ask once with the full list.
- **No window tests while Tom may be using the PC.** Browser tests run `--headless`.
- **Commits.** Messages end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus

1. **Tom's existing Zen or Firefox profile.** Tranduil must use its own profile folder and app id, and never open or migrate Firefox's or Zen's. Test: Task 4 checks the app name, vendor and profile root.
2. **Mozilla's toolchain cache landing on C:.** `MOZBUILD_STATE_PATH` and TEMP must be set for every Zen command. Test: Task 1's `check_env` fails if they point at C:.
3. **A pref Firefox renamed in 162.** A pref Firefox no longer reads quietly does nothing. Test: Task 5 reads every Tranduil pref back from a built browser's `about:config` (via BiDi) and fails on any that don't exist.
4. **An update that isn't signed by Tranduil's key.** It must be refused. Test: Task 8's rehearsal includes a MAR signed with a different key and asserts no install.
5. **Zen moving its anchors.** A Zen release that moves a file a patch edits must fail loudly, as in M1. Test: Task 3's edits use the single-match helper and fail on a moved anchor.

---

### Task 1: Toolchain on this PC

**Files:** `scripts/check_env.py` (Zen mode), `tests/unit/test_check_env.py`.

- [ ] Ask Tom once to install:
  - MozillaBuild (latest, to `C:\mozilla-build`);
  - Rust via rustup (stable; `rust-toolchain.toml` in Zen pins the version);
  - sccache.

  If Firefox 162 refuses VS 2022 (step below), also ask for VS 2026 Build Tools with the C++ workload and Windows SDK.
- [ ] Test `check_env.check_zen(env)` reports one finding per requirement:
  - MozillaBuild at `C:\mozilla-build\start-shell.bat`;
  - `rustc`/`cargo`;
  - `node` ≥ 21; `python`; `7z`; `git`;
  - `sccache`;
  - VS with a C++ toolset;
  - E: free ≥ 60 GB;
  - `MOZBUILD_STATE_PATH` under `E:\`;
  - TEMP under `E:\`.

  The disk check fails at 59 GB, and a state path on C: fails.
- [ ] Implement, pass, commit.

### Task 2: Pin and fetch Zen

**Files:** `upstream/zen.pin` (`tag=1.26b`, `commit=<full sha, from git ls-remote>`), `scripts/fetch_zen.py`, `tests/unit/test_fetch_zen.py`.

**Interfaces:**
- `fetch_zen.read_pin(path) -> Pin(tag, commit)`.
- `fetch_zen.fetch(pin, dest=Path(r"E:\tw\zen")) -> Path`: a shallow clone at the tag; it verifies `HEAD == commit` and refuses otherwise.

- [ ] Tests:
  - pin parsing;
  - a commit mismatch refused;
  - an existing checkout at the right commit reused;
  - read-only git files removed on refetch (M1's `_rmtree`).
- [ ] Implement, pass, commit.

### Task 3: Unchanged Zen builds and runs here

**Files:**
- `scripts/zbuild.py`, with stages: `preflight`, `check_env`, `fetch_zen`, `apply`, `init`, `build`, `package`, `sign`, `mar`, `release`;
- `tests/unit/test_zbuild.py`;
- `scripts/zedits.py` (the single-match edit helper, from M1's `edits._replace_once`).

**Interfaces:**
- `zbuild.zen_env(base: dict) -> dict` sets:
  - `MOZBUILD_STATE_PATH=E:\tw\mozbuild`;
  - TEMP/TMP=`E:\tw\tmp`;
  - MozillaBuild on PATH.
- Stages run Zen's own npm scripts inside MozillaBuild's shell (`C:\mozilla-build\start-shell.bat`).

Steps:
- [ ] Tests:
  - stage order;
  - `--resume` skips `fetch_zen`, `apply` and `init`;
  - `zen_env` never points at C:.
- [ ] Implement.
- [ ] Run `zbuild.py --no-apply` for a first, unmodified build. Expect several hours.
  - **VS check:** if configure refuses VS 2022, record the message, ask Tom for VS 2026 Build Tools, and resume.
- [ ] Verify: headless `zen.exe --headless --screenshot` exits 0 with a page captured; `about:buildconfig` shows Firefox 162.
- [ ] Commit, with `docs/build-notes.md` updated: time taken, disk used, any fixes.

### Task 4: Tranduil's name and icon

**Files:**
- `branding/zen/` (a `tranduil` brand: copied from Zen's `release` brand, with names and a placeholder "T" icon);
- `scripts/zbrand.py`;
- `tests/unit/test_zbrand.py`.

**Interfaces:**
- `zbrand.apply(zen: Path)`:
  - In `surfer.json`: `name` "Tranduil", `vendor` "Tranduil", `appId` "tranduil", `binaryName` "tranduil", and a brand `tranduil` with `brandShortName`/`brandFullName` "Tranduil" and our `displayVersion`.
  - In `configs/common/mozconfig`: `--with-app-basename=Tranduil`, `MOZ_APP_BASENAME=Tranduil`, `--with-distribution-id=app.tranduil`, `MOZ_SOURCE_REPO=https://github.com/tomxander/Thranduil`.
  - The brand folder copied into `configs/branding/tranduil`.
  - Every edit uses the single-match helper.

Steps:
- [ ] Tests:
  - each edit on Zen 1.26b's own files, kept as fixtures;
  - a moved anchor fails loudly (Review Focus 5);
  - no "Zen" left in `brandShortName`, `brandFullName` or the basename.
- [ ] Build, then check:
  - the binary is `tranduil.exe`;
  - the window title and About show "Tranduil";
  - the profile root is `%APPDATA%\Tranduil` (Review Focus 1, checked headless through BiDi `about:support`).
- [ ] Commit.

### Task 5: Privacy layer and network audit

**Files:**
- `prefs-zen/tranduil/network.yaml`, copied to Zen's `prefs/tranduil/` by `apply`;
- `tests/unit/test_zprefs.py`;
- `tests/zen/harness.js` (BiDi);
- `tests/zen/prefs.test.js`;
- `tests/zen/network.test.js`;
- `docs/network.md` (rewritten for Zen).

Prefs (name: value, locked where marked):

| Area | Prefs |
|---|---|
| Telemetry | `toolkit.telemetry.enabled` false (L); `datareporting.healthreport.uploadEnabled` false (L); `datareporting.policy.dataSubmissionEnabled` false (L); `toolkit.telemetry.unified` false (L) |
| Studies | `app.shield.optoutstudies.enabled` false (L); `app.normandy.enabled` false (L) |
| Pocket and recommendations | `extensions.pocket.enabled` false (L); `browser.newtabpage.activity-stream.feeds.topsites` false |
| Accounts and Sync | `identity.fxaccounts.enabled` false (L) |
| Captive portal and connectivity | `network.captive-portal-service.enabled` false; `network.connectivity-service.enabled` false |
| DoH | `network.trr.mode` 5 (off, user can change) |
| Safe Browsing | `browser.safebrowsing.malware.enabled` false; `browser.safebrowsing.phishing.enabled` false; `browser.safebrowsing.downloads.remote.enabled` false (switchable) |
| Updates | `app.update.url` set to `<feed>/update/%CHANNEL%/update.xml` at build time |
| DRM | `media.eme.enabled` true; `media.gmp-widevinecdm.enabled` true (allowed, spec 9a) |
| Zen Mods store | the Zen pref(s) that fetch the store, false; check `prefs/zen/mods.yaml` |

Steps:
- [ ] Unit test: the YAML parses, every listed pref is present with its value and lock, and no pref name appears twice.
- [ ] Browser test (headless, BiDi): every Tranduil pref reads back in `about:config` with its value. Any pref Firefox doesn't know fails (Review Focus 3).
- [ ] Network audit (headless, fresh profile, 180 s idle):
  - log DNS lookups and connections with `MOZ_LOG=nsHostResolver:5,nsHttp:3` to a file;
  - parse the hosts;
  - assert every one is in the allowlist from `docs/network.md`.

  Expected allowed hosts are written into the table as they are measured, the way M1 did with BITS.
- [ ] Implement, pass, commit.

### Task 6: Signed installer

**Files:** `zbuild.py` stages `package`, `sign`; reuses `scripts/signer.py`.

- [ ] Test: `package` produces Zen's Windows installer (`mach package`, then the NSIS setup from `mach build installer`, as Zen's CI does). `sign` signs `tranduil.exe`, the DLLs, `updater.exe` and the installer with the test certificate.
- [ ] e2e (opt-in, Terminal panel, as M1):
  - per-user install to `%LOCALAPPDATA%\Tranduil`;
  - the signature verifies;
  - uninstall leaves Firefox and Zen installs alone.
- [ ] Implement, pass, commit.

### Task 7: Updates from Tom's site

**Files:**
- `zbuild.py` stage `mar`;
- `scripts/zrelease.py`;
- `tests/unit/test_zrelease.py`;
- `docs/RELEASING.md` (Zen section).

**Interfaces:**
- `zrelease.make(build_dir, version, base_url, dest)` writes:
  - a full MAR signed with Tranduil's MAR key, made with Zen's `scripts/mar_sign.sh` steps;
  - `update/<channel>/update.xml`, listing the MAR's URL, size and SHA-512;
  - `SHA256SUMS`.
- The MAR key: generated once into `C:\Users\USER\.tranduil-keys\mar\`, with its public certificate built into the updater (`toolkit/mozapps/update/updater/` certs, as `mar_sign.sh` does).
- The maintenance service is off: per-user installs update without it.

Steps:
- [ ] Tests:
  - `update.xml` structure and hash;
  - a MAR signed by a different key is listed as invalid by our verifier;
  - no key material in the release folder.
- [ ] Implement, pass, commit.

### Task 8: One rehearsed security update

- [ ] Build N (`displayVersion` `1.26b-t1`) and N+1 (`1.26b-t2`), each with `--resume` after a version-only change.
- [ ] Rehearsal (opt-in, Terminal panel; never while Tom is on the PC, or with his go-ahead):
  1. install N;
  2. serve N+1's release folder on `127.0.0.1:8765`;
  3. trigger an update check (BiDi: `Services.appinfo` plus the update service's `checkForBackgroundUpdates`);
  4. restart;
  5. assert the version is N+1.

  The same run with a MAR signed by another key must leave N installed (Review Focus 4).
- [ ] Record times in `docs/build-notes.md`. Commit.

### Task 9: Retire the Chromium pipeline on main

- [ ] Tag the last Chromium commit `chromium-final` and push the tag.
- [ ] On main, remove the Chromium-only files:
  - `patches/tranduil`;
  - `upstream/ucw*`;
  - `scripts/tbuild.py` and its edits, rebrand and make_patches;
  - the Chromium tests;
  - `updater/` only if Task 7 doesn't reuse it.

  Keep `extension/`, which Z4 ports.
- [ ] Update the README's status, building and upstream sections to Zen.
- [ ] Unit, extension and Zen suites are green. Fresh review of the branch. PR, merge.
