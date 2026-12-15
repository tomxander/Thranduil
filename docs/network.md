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
| Widevine (protected video, e.g. streaming services) | `dl.google.com`, `update.googleapis.com` | Google's DRM module, downloaded so protected video plays | The request for the module | Yes |
| OpenH264 (video calls) | `ciscobinary.openh264.org` | Cisco's H.264 codec for WebRTC | The request for the codec | Yes |
| Tranduil's update check | `updates.tranduil.invalid` today; Tranduil's own site once chosen | Signed updates. `.invalid` never resolves: until the site is chosen, the check goes nowhere | The update URL: version, build target, channel | Yes (the lookup) |

**Not yet matching the design:** Remote Settings fetches all of Firefox's lists from the same host,
not only the security ones. The audit is per host, so it can't see that. Keeping only the
security collections is still to do.

### Found and removed by the audit (15 Dec 2026)

The first run of the audit found these, now gone:

| Host | What it was | Fixed by |
|---|---|---|
| `zen-browser.app`, `static.cloudflareinsights.com` | Zen's welcome and privacy-policy pages opened as tabs on first start, with Cloudflare's analytics | `zbrand.py --after-import`: no first-run pages |
| `location.services.mozilla.com` | Firefox's region lookup | `browser.region.network.url` empty, `browser.region.update.enabled` false |
| `push.services.mozilla.com` | Web push connecting at startup | `dom.push.connection.enabled` false (a switch) |
| `updates.zen-browser.app` (seen in the update rehearsal) | Zen's update server, baked into `application.ini` | `zbrand.py`: Tranduil's own update host |

### Only when you ask

| What | Host | Notes |
|---|---|---|
| Pages you open, searches after you press Enter | The sites themselves | |
| Translating a page | Mozilla's translation model servers | Models download only when you ask to translate |
| DNS over HTTPS | Your chosen provider | Off unless you turn it on |
| Safe Browsing | Google | Off unless you turn it on |

### Not measured yet

- **Crash reports:** this build includes Firefox's crash reporter, which sends reports to
  `crash-reports.mozilla.com` only when you agree after a crash. Release builds turn the crash
  reporter off at build time (`--disable-crashreporter`, as Zen's own release builds do).
- A longer idle run (an hour or more), for timers that fire later than 3 minutes.

---

## The earlier Chromium build (until 15 Dec 2026)

### In the background (nothing clicked)

| What | Host | How | When | Sends | Measured |
|---|---|---|---|---|---|
| Certificate revocation list (CRLSet) check | `update.googleapis.com` | HTTPS POST from the browser | About 60 s after start (measured), then periodically (interval not measured) | Per Chromium's update protocol: component id and installed CRLSet version, OS and architecture, browser version. Request body not captured yet. | Yes, 158.0.8127.10701, 11 Dec 2026 |
| CRLSet download | `edgedl.me.gvt1.com` (Google's download network; other `*.gvt1.com` hosts possible) | Windows BITS, plain HTTP. The file is a signed CRX that the browser verifies before using it. BITS keeps going after the browser closes and throttles to spare your connection. | About 3 minutes after start on a fresh profile (measured: 187 s), then whenever the check finds a newer CRLSet. About 10 MB the first time. | The request for the file | Yes, 158.0.8127.10701, 11 Dec 2026 |
| Tranduil update check | Tom's website (host not chosen yet) | HTTPS GET by `tranduil_update.exe` | 60 s after start, then every 4 hours | Nothing beyond the request itself | Not yet: test builds use a local feed |
| Code-signature check of a downloaded update | Certificate authority hosts named in the certificate | Windows, while it verifies the installer's signature | Only when an update is downloaded | Certificate lookups | Not yet |
| Extension updates | Chrome Web Store | Browser | Only for extensions you installed | Extension ids and versions | Not yet |
| Ad-block filter lists | None | | Never: the blocker's list is built in and updates with the browser (as Search's) | | By construction: no list download exists in M2 |
| Built-in extension | None | | Never on its own: it makes no request at startup or on a timer | | Not yet against an installed M2 build (`test_network_audit.py` re-run pending) |

### Only when you ask

| What | Host | When |
|---|---|---|
| Address-field text | Your search engine | Only after you press Enter. Suggestions while you type come from your own history (first-run default, spec 6.4). |
| `>` then words that aren't a command | Your search engine | When you press Enter, as any search. |

## Never, unless you switch it on

| What | Default |
|---|---|
| Safe Browsing | Off. A switch in Settings turns it on. |
| Telemetry, crash upload, Google services | Removed (ungoogled-chromium). |

## How it's measured

The audit starts a freshly installed build with a new profile, leaves it idle for 180 s, and reads
two records: the browser's NetLog (`--log-net-log`) and the Windows BITS event log, because BITS
downloads never appear in the NetLog. A connection to an IP counts as the host name DNS returned it
for.
