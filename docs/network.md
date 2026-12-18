# What leaves your PC

The table the website publishes (design §4, the network rule: a closed allowlist). Every row is
measured by `scripts/znetaudit.py` or marked as not measured yet. Update it whenever the audit shows
a change, before a release goes out (`docs/RELEASING.md`).

## Tranduil on Zen

Measured 15 Dec 2026 on build 1.26b-t2: a fresh profile, started and left alone for 180 s, with
Firefox's own network logging (`MOZ_LOG=nsHostResolver:5,nsHttp:3`). Every host it looked up is
listed below. Nothing else was contacted. The audit fails if a host outside this list appears.

### In the background (nothing clicked)

| What | Host | Why | Sends | Measured |
|---|---|---|---|---|
| Certificate revocation and security lists (Remote Settings) | `firefox.settings.services.mozilla.com` | Firefox's CRLite and OneCRL (revoked certificates), intermediate certificates and the add-on blocklist | Requests for the lists, with the browser's version | Yes |
| The files those lists come in | `firefox-settings-attachments.cdn.mozilla.net` | Remote Settings attachments | The request for each file | Yes |
| The certificate that proves the lists are Mozilla's | `content-signature-2.cdn.mozilla.net` | Remote Settings verifies every list's signature before using it | The request for the certificate | Yes |
| Video plugin versions | `aus5.mozilla.org` | Firefox's list of Widevine and OpenH264 versions. DRM video is allowed (decision of 15 Dec 2026). | Browser version, platform | Yes |
| Widevine (protected video, e.g. streaming services) | `dl.google.com`, `update.googleapis.com`, `www.google.com` when Google's update server sends the download there (`/dl/release2/chrome_component/…`, seen 17 Dec 2026), and `edgedl.me.gvt1.com`, Google's download server that request is redirected to (seen 17 Dec 2026) | Google's DRM module, downloaded so protected video plays | The request for the module | Yes |
| OpenH264 (video calls) | `ciscobinary.openh264.org` | Cisco's H.264 codec for WebRTC | The request for the codec | Yes |
| Tranduil's update check | `updates.tranduil.invalid` today; Tranduil's own site once chosen | Signed updates. `.invalid` never resolves: until the site is chosen, the check goes nowhere | The update URL: version, build target, channel | Yes (the lookup) |

**Only the security lists (since 17 Dec 2026).** Remote Settings fetches five lists and no others:
OneCRL (`security-state/onecrl`), intermediate certificates (`security-state/intermediates`),
CRLite (`security-state/cert-revocations`) and the add-on blocklist (`blocklists/addons`,
`blocklists/addons-bloomfilters`). Every other list, such as search engines, suggestions or
tracking-protection tweaks, keeps the copy built into Firefox and is never fetched, nor is the
startup bundle. Each check still asks the server which lists changed (one request, the same
host); that request carries no list contents. Edited in `scripts/zapply.py` (`ENGINE_EDITS`).

### Found and removed by the audit (15 Dec 2026)

The first run of the audit found these, now gone:

| Host | What it was | Fixed by |
|---|---|---|
| `zen-browser.app`, `static.cloudflareinsights.com` | Zen's welcome and privacy-policy pages opened as tabs on first start, with Cloudflare's analytics | `zbrand.py --after-import`: no first-run pages |
| `location.services.mozilla.com` | Firefox's region lookup | `browser.region.network.url` empty, `browser.region.update.enabled` false |
| `push.services.mozilla.com` | Web push connecting at startup | `dom.push.connection.enabled` false (a switch) |
| `updates.zen-browser.app` (seen in the update rehearsal) | Zen's update server, baked into `application.ini` | `zbrand.py`: Tranduil's own update host |
| `incoming.telemetry.mozilla.org` (found in the source, 17 Dec 2026, before the first release build ran) | Glean's usage-reporting ping: official builds upload Glean pings for real, and this ping ignores the health-report switch | `datareporting.usage.uploadEnabled` locked false |

### Folder sync makes no connections

Folder sync (off unless turned on) only reads and writes files in the folder you choose. Whatever
already syncs that folder, such as OneDrive or Dropbox, moves them. Tranduil has no sync server, and
Firefox Sync stays removed.

### The ad blocker makes no connections

The ad blocker (on unless turned off) uses a list that is part of Tranduil, the same short list Search
carries. Nothing is downloaded, and blocked requests are stopped before they leave the PC. Filter
subscriptions are the one exception, and only when you add one (below).

### Only when you ask

| What | Host | Notes |
|---|---|---|
| Pages you open, searches after you press Enter | The sites themselves | |
| Translating a page | `firefox.settings.services.mozilla.com`, `firefox-settings-attachments.cdn.mozilla.net` | Only with Settings › Offer to translate pages on (off by default): the list of languages (Remote Settings `main/translations-models-v2`, `main/translations-wasm-v2`) when a page asks, and each language's model the first time it's used. Not measured yet |
| DNS over HTTPS | Your chosen provider | Off unless you turn it on |
| Safe Browsing | Google | Off unless you turn it on |
| Filter subscriptions | The https addresses you add yourself | Settings › Privacy › Blocking › Your own filters › Filter subscriptions. None is there to begin with. Each list you add is fetched when added and once a day after, without cookies, at most 50 MB, and kept in the profile's `Shield Filters` folder; removing it deletes the copy. Update now fetches them all at once |
| Coding agents using Tranduil | None: Tranduil listens on `127.0.0.1` only, on a port the system picks | Only with Settings › About › Developer › Let coding agents use Tranduil on (off by default). Nothing goes out and nothing from the network can reach it; a coding agent on this PC connects with the secret in `%APPDATA%\Tranduil\Agent` (docs/agents.md). Checking the signature of the program that started it (WinVerifyTrust, for Always allow) asks the network nothing: no revocation check, cached addresses only |

### Not measured yet

- **Crash reports:** release builds (the installer and updates, from 17 Dec 2026) have no crash
  reporter (`--disable-crashreporter`, as Zen's own release builds). Dev builds still include
  Firefox's, which sends to `crash-reports.mozilla.com` only when you agree after a crash.
- A longer idle run (an hour or more), for timers that fire later than 3 minutes.

## How it's measured

The audit (`python scripts/znetaudit.py`) starts a freshly built Tranduil with a new profile and no
automation attached, leaves it idle for 180 s, and logs every host-name lookup
(`MOZ_LOG=nsHostResolver:5`). Each host looked up must be in the table above; anything else fails
the audit.
