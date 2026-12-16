# Search's Settings, mapped from its source (commit 258ef5b)

Paths are under the Search checkout's `Sources/Search/`. S = `Settings.swift`, SI = `SettingsIndex.swift`,
P = `Prefs.swift`. Every value lives in `Preferences` (P), saved to the UserDefaults suite `Store.settings`
(didSets P:318–1350, defaults P:2040–2450). Every row is declared once in `SettingsIndex.items`
(SI:147–1163); the section pages and "Find a setting" both read that list.

Controls: Sw switch, Pk menu picker, Seg segmented, Pic picture picker, Btn pill button, Sl slider,
Tk row of checkboxes, St stepper. "off" = unset.

## Window and structure
- Panel mode (`card`, S:209): 720×540 (S:130), radius 16, 1px hairline, shadow black 16% r34 y12.
  Tab mode (`tabbed`, S:187): full window, `search://settings/<section>`, content capped at 600 (S:129), 26 from top.
- Sidebar (S:231) 196 wide: "Settings" title, "Find a setting" field (⌘F hint, S:305), then sections in
  three blocks split by hairlines: [What's New, General, Appearance, Themes, Tabs, Browsing, Spaces & Pins]
  [Passwords, Privacy, (AI), Extensions, Keyboard & Mouse] [About]. Titles and symbols S:75–107.
  Last section saved under `settings.page`.
- A section: titled groups (SI:68–115), each a card of rows, then a folded "ADVANCED (n)" block (S:585).
  Rows depending on another setting are hidden or dimmed (`applies()` SI:1233) with a "needs" line (SI:1305).
- Own views: What's New (S:519), Themes (ThemesPage.swift), Extensions (ExtensionsUI.swift:6),
  Shortcuts (ShortcutsPage.swift), Proxy (Proxy.swift:325), AI (AIAssist.swift:406).

## General
| Label | Control | Key | Default |
|---|---|---|---|
| Open links from other apps | Btn "Make default" | – | – |
| Email links open in | Pk: Your mail app / Gmail / Outlook.com / Fastmail / Proton Mail | mail.webmail | none |
| Bring things over | Btn "Bring Things Over…" | – | – |
| Sync with iCloud | Sw | icloud.sync | (Mac only) |
| Handoff to your iPhone and iPad | Sw | handoff | (Mac only) |
| Save to | Btn "Change…" | downloads | ~/Downloads |
| Ask where to save each file | Sw | downloads.ask | off |
| Adv: Sync Macs through a folder | Sw | sync.folder | off |
| Adv: Confirm before quitting | Sw | quit.confirm | off |
| Adv: Preview and edit Markdown files / Always show the downloads button / Show screenshots in Downloads / Icons for a download's buttons | 4 Sw | markdown.local, downloads.button, downloads.screenshots, downloads.icons | off |
| Adv: Open Downloads | Pk: In a tab / Floating by the button / In the side panel | downloads.open | tab |

## Appearance
| Label | Control | Key | Default |
|---|---|---|---|
| Appearance | Pic: Light / Dark / Auto | look | Auto |
| Darken pages that stay light | Sw | pages.dusk | off |
| Tabs | Pic: Top / Left / Right / Icons only | sidebar, sidebar.position, sidebar.icons | Left |
| Close button in the middle of the icon | Sw | sidebar.icons.crossMiddle | off |
| Hide the column until the pointer reaches the edge | Sw | sidebar.hides | off |
| Loading line along the page's top | Sw | fold.loadingLine | off |
| The page as a card | Pic: As a card / Edge to edge | layout.cards | card |
| Always show the address bar (+ ⌘L opens the floating field; a click opens the floating field; show only the site; a toolbar on each page in Split View) | Sw + sub-lines | address.shown, address.floatingOnCommand, address.floatingOnClick, address.siteOnly, address.paneToolbars | off |
| Glass | Sw | window.glass | off |
| Glass style | Seg: Frosted / Liquid | window.glass.style | frosted |
| Transparency | Sl 0–1 (160 wide) | window.glass.clear | 0.5 |
| Roomier tabs → Bigger pinned squares | Sw / Sw | sidebar.roomy / sidebar.roomy.squares | off / on |
| High contrast text | Sw | tabs.highContrast | off |
| Show the bookmarks bar → …in the sidebar | Sw / Sw | bookmarks.bar / bookmarks.side | off |

Advanced: Web Inspector colours (inspector.chrome, inspector.dark). The column: Slide the column in and out
(sidebar.slides); ⌘S makes the column icons only (sidebar.foldIcons); Only ⌘S brings the folded column back
(sidebar.foldStays); Say when a link opens behind the folded column (fold.saysOpenedBehind, on); Keep the card
in full screen; Float the hidden column as a card (sidebar.floating); Square window corners; Window buttons
beside the tabs in full screen; Menu bar over the page in full screen; Buttons at the top (sidebar.doorsUp);
Extensions at the address; Sidebar button (sidebar.foldButton); Narrow to icons (sidebar.narrowIcons, on).
Tabs across the top: Back, forward and reload on the left (toolbar.left); Shorter tab bar (tabs.compact).
Other: Address width Seg Small/Medium (220 / 340); Address bar position Seg Sidebar / Above the page;
Fade scroll bars; Grain Sl (0.2); Liquid Glass tab → on pinned squares (on).
Buttons: Back, forward and reload Tk (helm.*.hidden); Buttons under the column Tk New tab / Extensions /
Bookmarks / Profile. Tabs show: Seg Letters / Site icons. Bookmarks bar: icons only; only on new tabs.
Motion: Animate downloads; Snappier space switches; Reduce animations (motion.instant). All off unless "on".

## Themes
One wide row "Home background" (SI:219, ThemesPage): Off / Solid colour / Gradient / Image, plus preset scenes.

## Tabs
| Label | Control | Key | Default |
|---|---|---|---|
| New tab position | Pk: After current / Top / Bottom | tabs.newPlace | After current |
| ↳ Open private tabs in a separate window; New tabs are private; ⌘T always opens another tab; ⌘T opens after current too | Sw lines | tabs.privateWindow, tabs.newPrivate, tabs.newEveryTime, tabs.newAfterCurrent | off |
| Your sites on a new tab | Sw | home.tiles | off |
| Closing a tab goes back to the one before | Sw | tabs.closeGoesBack | off |
| Sleep tabs you aren't using | Seg: Never / Later / Normal / Sooner (2h / 30min / 10min) | tabs.sleep, tabs.sleep.pace | Normal |
| ↳ Sleep pages that save by themselves, like Google Docs | Sw | tabs.sleep.selfSaving | off |
| Close tabs you leave alone | Pk: Never / After 12 hours / After a day / After a week / After a month | tabs.close.after | Never |
| Show the address on the tab you're on | Sw | tabs.address | on |

Advanced (all off): what ⌘W closes (grouped tabs, keep the window, close the window with its last page, the
tab under the field); the ⌃Tab switcher (goes to a link opened behind, leaves out pinned tabs); Pins counted by
Next/Previous Tab and ⌘1–9 Pk All / Squares only / None; Load background tabs when you go to them; titles and
indicators (dim sleeping tabs, dim pins not opened since launch, pinned squares in colour, tab memory on hover,
tab numbers while ⌘ is held, GitHub PR status, tidy titles); clicks (double-click to rename, double-click beside
the tabs acts as the title bar, Clear keeps the tab you're on); Same tabs in every window.

## Browsing
| Label | Control | Key | Default |
|---|---|---|---|
| Search with | Pk: Google / DuckDuckGo / Bing / Ecosia / Startpage / Kagi / Brave Search / Qwant / Custom (+ template and suggestions address) | search.engine | Google |
| Suggestions from your search engine | Sw | search.suggest | off |
| Site shortcuts | Btn Add; "word → URL with %s" | search.keywords | [] |
| Open links from other apps in | Pk: Small window / Browser tab | links.little | Browser tab |
| The floating video | Seg: Search's window / Picture in picture | float.style | Search's window |
| Float the video on its own | Seg: Never / Switching tabs / Tabs or apps | float.leave, float.away | Switching tabs |
| Auto-play | Pk: Allow All Auto-Play / Stop Media with Sound / Never Auto-Play | media.click, media.sound | Stop Media with Sound |
| Translation language | Pk | translate.target | "" |
| Page zoom | St 50–300% in 5% steps; click the value to reset | pageZoom | 100% |

Advanced: Shift-Return searches with Pk; Return takes the top suggestion; Go to a tab that has the page; Full
screen (Esc twice, keep the window in use); Capture / Hide Elements / page scripts (copy captures only, move and
resize with Hide Elements, run your own page scripts); Pages at 120 Hz (Mac).

## Spaces & Pins
Coming from Arc? (Set Up Like Arc; Bring Arc's spaces and pins over). Spaces (Sw `spaces`, off); Profiles
(Btn "New Profile…"); Send links to a space (Sw + rules). Pins: Pinned rows (pins.list, off). Opening and
starting: New tab in a floating field (off); Show a note after updates (on); When Search opens Pk Continue where
you left off / Open a New Tab page. Advanced: ⌘1–⌘9 switch spaces; One button per space → Other spaces as dots,
A + after the last space (on); Space name above the tabs; Wrap spaces at the ends; Every space side by side;
Ask which space for links from other apps; Use the same tab across spaces; Profiles in one window; Peek into
folded folders → Preview every tab on hover; pin clicks (slash on a pinned row, ⌘-click opens a new tab, links
from pinned tabs open in a new tab, a pinned row's cross deletes the pin); the ⌘T field (in the middle, higher
up, finds open tabs).

## Passwords
Your passwords (Btn "Open…"); Offer to save passwords (on); Fill in sign-ins (on); Offer passkeys; Apple
Passwords (Mac); Fill in your contact details (off) → Cards and addresses saved in Search (off).

## Privacy
Blocking: Block ads and trackers (shield, on; ShieldSettings.swift: sites it's off for, my filters, list URL,
Update now); Stop trackers following you between sites (on); Remove click trackers from links (on); Tell sites
not to sell or share your data (on); Wi-Fi sign-in (off) and HTTPS first (on).
Site permissions: Let sites ask to send notifications (on); Camera, microphone, location and notifications
(Btn "Forget choices", per-site list). Clear: History (Export…, Clear…); Cookies and sign-ins ("Sign out of
everything"); Cache ("Clear"). Proxy (Proxy.swift:345): Off / system / HTTP / SOCKS5 + host, port, user,
password, Apply.

## Keyboard & Mouse
Peek at a link Pk: Off / Shift-click / Option-Shift-click / Option-Command-click (Shift-click). Open the
address field from any app (off). Shortcuts: single-key navigation + ShortcutsPage editor. Advanced: Peek stays
with its tab; ⌥-click opens in Split View; controls over a page in Split View; Drop a tab onto another to split
(on) → Splits side by side in the column; Backspace goes back; Tab highlights each item; Escape stops a loading
page; keep media keys on a paused tab; trackpad taps on swipes (on); middle-button scroll; smooth wheel
scrolling; right-click menu Tk Bookmark (off) / Go to selected address (on); Open in a small window.

## About
Header "Search · by Office Commun · version" (Tranduil: its own name); Updates status + button; Install updates
on its own (on); Send Feedback; What's New…; News by email; Let coding agents use Search. Advanced: Developer
Tools; Developer Mode for local sites (on); Let a script drive Search.

## Layout numbers
- Sidebar: title 13 semibold, padding 8. Find field 28 high, radius 8, text 12.5, icon 11. Section rows 30
  high, icon 12 medium in 16, title 13 (medium when selected), spacing 9, padding 10; selected row radius 8,
  6% shadow (S:264). Sidebar background wash at 45% (S:282).
- Content: header icon 15, title 17 semibold, 18 below the header, padding 24, groups 22 apart (S:441–465).
- Group heading 10.5 semibold uppercase, tracking 0.5, ink 62% (S:1817).
- Card radius 11, 1px hairline (Plate.swift:113); hairlines between rows edge to edge.
- Row (S:1875): icon tile 26×26 radius 7 wash, icon 12 medium; title 13; detail 11.5 muted, 2 lines; padding
  14 × 10; 12 between icon and text; text starts 52 in (S:134); wide controls indented 38.
- Switch 30×18 capsule, ink on, faint off (S:2203). Pill text 11.5, padding 10×5 (S:2281). Segmented text
  11.5, item radius 7, track radius 9 (S:2146). Picture choices 76×50 radius 7 (S:1958). Stepper 24. Sub-line
  12. Advanced header 10.5 semibold (S:600).

## Mac / iCloud / AI only (not carried over)
iCloud sync and delete, Handoff, Apple Passwords, Touch ID, passkey entitlement, Contacts filling; default
browser and mail buttons (Windows has its own); the any-app launcher; Liquid Glass; macOS translation; Low Power
motion; menu bar over the page; 120 Hz; Web Inspector colours; Safari app extensions; the AI section (hidden in
Search, `AI.shipped = false`); AppleScript and agent channels.
