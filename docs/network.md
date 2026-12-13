# What leaves your PC

Draft of the table the website publishes (design §4, network rule). Every row is either measured by
`tests/e2e/test_network_audit.py` or marked as not measured yet. Update it whenever the audit shows a
change, before the release goes out (`docs/RELEASING.md`, step 7).

## In the background (nothing clicked)

| What | Host | How | When | Sends | Measured |
|---|---|---|---|---|---|
| Certificate revocation list (CRLSet) check | `update.googleapis.com` | HTTPS POST from the browser | About 60 s after start (measured), then periodically (interval not measured) | Per Chromium's update protocol: component id and installed CRLSet version, OS and architecture, browser version. Request body not captured yet. | Yes, 158.0.8127.10701, 11 Dec 2026 |
| CRLSet download | `edgedl.me.gvt1.com` (Google's download network; other `*.gvt1.com` hosts possible) | Windows BITS, plain HTTP. The file is a signed CRX that the browser verifies before using it. BITS keeps going after the browser closes and throttles to spare your connection. | About 3 minutes after start on a fresh profile (measured: 187 s), then whenever the check finds a newer CRLSet. About 10 MB the first time. | The request for the file | Yes, 158.0.8127.10701, 11 Dec 2026 |
| Tranduil update check | Tom's website (host not chosen yet) | HTTPS GET by `tranduil_update.exe` | 60 s after start, then every 4 hours | Nothing beyond the request itself | Not yet: test builds use a local feed |
| Code-signature check of a downloaded update | Certificate authority hosts named in the certificate | Windows, while it verifies the installer's signature | Only when an update is downloaded | Certificate lookups | Not yet |
| Extension updates | Chrome Web Store | Browser | Only for extensions you installed | Extension ids and versions | Not yet |
| Ad-block filter lists | None | | Never: the blocker's list is built in and updates with the browser (as Search's) | | By construction: no list download exists in M2 |
| Built-in extension | None | | Never on its own: it makes no request at startup or on a timer | | Not yet against an installed M2 build (`test_network_audit.py` re-run pending) |

## Only when you ask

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
