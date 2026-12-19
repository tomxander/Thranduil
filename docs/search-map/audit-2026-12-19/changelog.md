# Search changelog vs Tranduil (audit, 19 Dec 2026)

Source: `E:\tw\search-latest\CHANGELOG.md` lines 12-487 (Unreleased, 1.0.29 to 1.0.25). "L" = changelog line.
Tranduil read from `zen/`, `scripts/zapply.py`, `docs/search-map/*.md`, README. Read-only; nothing built or run.

Status key: HAVE · PARTIAL · MISSING · MAC-ONLY · NOT-POSSIBLE (Gecko) · N/A (Firefox already does it its own way, or the
fix is to a WebKit/AppKit/Search-only mechanism, or depends on a Search mode Tranduil doesn't have at all) ·
UNCHECKED (visual or timing polish that can only be judged in the running app; not counted as a gap).

Skipped as crash/perf/memory/internal (not in the table): L79, L83, L85, L86, L88, L89, L90, L91, L92, L94, L98, L99,
L101-L105, L108, L118-L121, L126, L127, L134, L139-L141, L148, L151, L153, L154, L156, L159-L161, L165-L167, L179,
L182-L187, L190-L193, L212, L226, L271-L275, L277, L280-L283, L287, L288, L292, L295-L299, L303, L306, L307, L310-L312,
L314, L317, L334-L336, L339-L343, L404, L405, L407, L408, L411, L412, L414, L415, L417-L420, L424, L425, L429-L431,
L438, L442, L446-L449, L452, L453, L458-L460, L465, L467, L468, L471, L485.

## Unreleased: Added

| L | Search feature | Status | Evidence / what's missing |
|---|---|---|---|
| 16 | Arc-style sidebar (airier squares, raised current tab, folder guides, softer ink) | MISSING | No pref or CSS for it |
| 17 | Tabs dragged out open in a window without pins; Window › Hide/Show Pins in This Window | MISSING | No "pinless" window; strip tear-off makes a normal window (column.js:264) |
| 18 | Full screen in this window (video fills the window, not the screen) | MISSING | Gecko route: `full-screen-api.ignore-widgets` does exactly this |
| 19 | History › Select: multi-pick and delete | HAVE | Firefox's Library history (Ctrl+Y, actions.md:30) takes Shift/Ctrl-click and Delete |
| 20 | Small window: Ctrl+Shift+O list of other spaces | MISSING | Small window has Ctrl+O into the main window only (gaps:70-72) |
| 21 | Suggest strong passwords; update matching Apple Passwords account | PARTIAL | Firefox's own generator is on (`signon.generation` untouched in zapply); Apple part MAC-ONLY |
| 22 | Peek at a link: Middle-click choice | MISSING | settings.mjs:813-815 offers Off/Shift/Alt-Shift/Ctrl-Alt only |
| 23 | Ctrl+1-9 always stay on the pin (opt-in); default goes back to the previous tab on a second press | PARTIAL | numbers.js has no go-back: Tranduil only has the opt-in behaviour, not Search's default nor the switch |
| 24 | Bookmarks after places you've been in Ctrl+T/Ctrl+L list | MISSING | No setting; Firefox mixes by frecency |
| 25 | Pages on the glass (page ground clear over glass) | MISSING | Glass is Mica on the frame only (settings.mjs:377) |
| 26 | Mission Control for peeks (grid of all peeks) | MISSING | Zen glance has one peek, no stacks |
| 27 | Own error page; peek failure says so | HAVE | zen/trouble/*, gaps:60-64. Peek case UNCHECKED |
| 28 | Open pins stay under a folded folder | MISSING | No setting; Zen's folded folder shows only the selected tab |
| 29 | About › Developer › Inspect with (Web Inspector vs DevTools Full) | NOT-POSSIBLE | WebKit inspectors; Tranduil has Firefox DevTools only |
| 30 | Spotify in the sidebar (now playing, prev/play/next, album-art row) | MISSING | tranduil-player.js covers other tabs only. Windows route: GlobalSystemMediaTransportControlsSessionManager (Windows media session) for the Spotify app |
| 31 | Opened icons as one pill per tab | MISSING | Depends on icons opening with titles on hover (missing, see L257) |
| 32 | Pin folder › Colour… (icon colour, row wash) | MISSING | Groups have colours (actions.md:162); folders don't |
| 33 | Show download speed | HAVE | Firefox's about:downloads / panel show speed always |
| 34 | Remember the last download folder | HAVE | Firefox's `browser.download.lastDir` (always on, persists) |
| 35 | Listed pins as tiles (space pins as a bare tile grid) | MISSING | Space pins are always rows (gaps:134-135) |
| 36 | Pinned square size (Compact/Large) and corners (Sharp..Round) | MISSING | Fixed sizes in tranduil-look.css |
| 37 | YouTube's Skip Ad in floating video | MISSING | Firefox PiP has no such button (Shield usually removes the ad anyway) |
| 38 | Right-click › Open in another browser (link, tab, bookmark) | MISSING | Windows route: list browsers from StartMenuInternet registry, read-only (CLAUDE.md forbids touching their entries) |
| 39 | Back, forward and reload in the strip | MISSING | Strip hides them (look.css:865) |
| 40 | Theme field position, size, see-through | HAVE | settings.mjs:449-451 |
| 41 | Right-click › Disable Picture in Picture on This Site | MISSING | No per-site float switch |
| 42 | Move Folder to Space (with nested folders and pins) | MISSING | Only Move Group to Space (actions.md:168) |
| 43 | Drag the address out (.webloc / link) | PARTIAL | No always-shown address bar; Firefox's identity icon drag (makes a .url) not exposed in the floating field. UNCHECKED |
| 44 | Group Ctrl-clicked links (named for the site) | MISSING | None |
| 45 | Show group colour below the last tab | MISSING | None |
| 46 | One button per space: + at the far corner of the foot | PARTIAL | + after the last space exists (settings.mjs:656), not at the far corner |
| 47 | Ctrl-click a bookmark in the bookmark list keeps the list open | PARTIAL | Bookmarks menu opens with Ctrl behind (actions.md:94); menu closing not checked |
| 48 | Move the window by its top only | MISSING | No setting |
| 49 | Zoom with Ctrl and the mouse wheel | HAVE | Firefox default (always on) |
| 50 | Ring kept-awake tabs in their icon's colours | MISSING | Keep This Site Awake exists (options.js:9-43) without any mark |
| 51 | Shield answers fetch/XHR locally for empty-resource filters | MISSING | tranduil-filters.sys.mjs blocks/hides; no local empty answers |
| 52 | Separate extensions by profile | HAVE | Firefox profiles each keep their own add-ons |
| 53 | Shared sign-ins (a site's cookies follow every space) | MISSING | Spaces have no cookie stores of their own to share between (see L236) |
| 54 | Warn before downloading a file again | MISSING | None |
| 55 | Center matches when finding (yellow bubble) | MISSING | Firefox find scrolls just into view |
| 56 | Peek stays with its tab; peek icon on a loose tab's row | PARTIAL | Zen glance belongs to its tab; no setting, no icon on the row. UNCHECKED |
| 57 | macOS 26 small window clear top line | MAC-ONLY | Liquid Glass |
| 58 | Manage Profiles… everywhere; search://settings/profiles; Find a setting finds it | PARTIAL | Manage Profiles… in badge/File (profiles.sys.mjs:27) and Settings (settings.mjs:620); no profiles URL anchor; synonyms not checked |
| 59 | Copy selected tab addresses, one per line | HAVE | tabmenu.js:119 joins picked tabs with \n (Ctrl+Shift+C path UNCHECKED) |
| 60 | Space out back, forward and reload in their own row | MISSING | Helm row below exists (options.js:151-156) but not spread |
| 61 | Ctrl+Z undoes a split, divider drag, Even Out | MISSING | Ctrl+Z only reopens a closed tab (settings.mjs:489) |
| 62 | Show Back History / Show Forward History commands | PARTIAL | Firefox's held/right-click list on the buttons; no command or key |
| 63 | Pin folders five levels deep | UNCHECKED | Zen's nesting limit not found in Tranduil's layer |
| 64 | Address field row: Open <extension> | MISSING | None |
| 65 | Markdown links open in a read-only preview | HAVE | markdown-child.sys.mjs:1-4 (served .md too) |
| 66 | Export Settings… / import JSON | MISSING | Folder sync carries settings (README) but no export file |
| 67 | Apple Passwords: Open Passwords App | MAC-ONLY | |
| 68 | Save new passwords to Apple Passwords | MAC-ONLY | |
| 69 | Codes from Messages | MAC-ONLY | |
| 70 | Extensions' proxy (PAC, fixed servers) followed | HAVE | Firefox's own proxy API for add-ons |

## Unreleased: Fixed (user-visible)

| L | Search behaviour | Status | Evidence / what's missing |
|---|---|---|---|
| 73 | Ctrl+1-9 and Ctrl+0 go to the page first | UNCHECKED | Depends on how tranduil-keys.js binds them |
| 75 | Bare name falls back to http:// | HAVE | Firefox schemeless HTTPS-first fallback |
| 76 | Space icon slides with the rows, name shows as the switch starts | UNCHECKED | |
| 77 | Vertical scroll in grids doesn't swipe back | HAVE | Firefox's swipe honours overscroll-behavior-x |
| 78 | Zoom on Settings and own pages | HAVE | Firefox zoom on about: pages |
| 80 | Closing the last page with the floating field leaves just the field | UNCHECKED | |
| 81 | Ctrl+Shift+D again lets a self-dark site go | UNCHECKED | Dusk carried over (actions.md:51-79) |
| 82 | Floating video resize pointer | N/A | Firefox PiP is an OS window |
| 84 | YouTube Shorts kick after in-page navigation | UNCHECKED | Script copied from 5859337 (gaps:101-108) |
| 87 | Hide Elements in a private tab stays with its page | HAVE | actions.md:237-238 |
| 93 | Sign-in list on glass | MISSING | Glass on frame only. Windows route: `widget.windows.mica.popups` |
| 95 | Show only the site: no white flash, header colour | N/A | Arc address bar missing (L237) |
| 96-97 | Space button drag when squeezed; dragged name in icon column | UNCHECKED | Zen's buttons reorder (spacebar.js:5) |
| 100 | Closing a Settings tab forgets its search and scroll | UNCHECKED | |
| 106 | Pointer back to arrow after the edge | UNCHECKED | |
| 107 | Bookmark icons show on arrival | UNCHECKED | |
| 109 | Tabs or apps: float when the window goes offscreen | MISSING | Only Never / Switching tabs (settings.mjs:551-556) |
| 110 | Small window's commands act on its page | HAVE | It is its own Firefox window |
| 111 | Double-click to rename a tab (click opens address) | MISSING | No double-click rename in the layer |
| 112 | Floating video from an iframe | HAVE | Firefox PiP works in frames |
| 113 | Moving a tab to a window with other sign-ins asks about drafts | N/A | Firefox can't move tabs between profiles |
| 114 | Ghost shows landing place in the column from pickup | PARTIAL | Strip has Search's carry (actions.md:127-130); column uses Zen's drag |
| 122 | Find inside sandboxed cross-origin frames | HAVE | Firefox find covers every frame |
| 123 | Right-click: Go to a selected address (also in a link menu) | MISSING | pagemenu offers Copy and Search for words (actions.md:225) |
| 124 | Ctrl+F in the inspector searches the DOM | HAVE | Firefox DevTools |
| 125 | Private window shows no space name | HAVE | No space name is shown anywhere (look.css:1388) |
| 128 | Update-ready tile in icons-only column/strip | MISSING | Restart to Update only in the menu (menu.js:374) |
| 129 | Top row stays put on vertical swipe past ends | UNCHECKED | |
| 130 | Passkey account not listed twice | N/A | Firefox's own list |
| 131 | Embedded YouTube: ad_status.js allowed in YouTube frames | UNCHECKED | |
| 132 | Passwords in same-site sign-in frames | HAVE | Firefox's password manager |
| 133 | Voice search (speech recognition) | NOT-POSSIBLE | Gecko ships no speech recognition backend |
| 135 | Full screen: menu bar alone, buttons beside tabs | MAC-ONLY | |
| 136 | Smooth wheel on Settings | HAVE | Firefox page |
| 137 | Player row doesn't flash when a video floats | UNCHECKED | |
| 138 | Two-finger double tap smart zoom eases | MAC-ONLY | |
| 142 | Leaving video full screen keeps the current tab in sight | UNCHECKED | |
| 143 | A peek's _blank link opens another peek (stack); Esc closes one at a time | MISSING | Zen glance has no stacks |
| 144 | Drop line in groups/folders, left edge leaves group, Escape puts back | PARTIAL | Strip: Search's group drops and Escape (actions.md:127-135); column: Zen's drag |
| 145 | Hidden column stays out while its menu or site card is open | UNCHECKED | Zen compact mode |
| 146 | Ctrl+T with the window minimised | N/A | Windows sends keys only to a focused window |
| 147 | PDF opened behind fits | N/A | pdf.js |
| 149 | Closing a space's last tab keeps the window | UNCHECKED | |
| 150 | Crowded top tabs: cross stays at the right | PARTIAL | Tranduil still puts the cross in the mark's place after 0.5 s (actions.md:145) — Search's old behaviour |
| 152 | Show behind the tabs drawn plainly | N/A | macOS 27 blend bug |
| 155 | International names shown in their letters | HAVE | Firefox IDN display |
| 157 | Closing a small window returns to the other app | UNCHECKED | |
| 162 | A background alert doesn't freeze a video call | HAVE | Fission: separate processes |
| 163 | Ctrl+Shift+T does nothing with nothing to reopen | UNCHECKED | |
| 164 | Find skips screen-reader-clipped text | UNCHECKED | |
| 168 | Empty tab's field always gets the keys | UNCHECKED | |
| 169 | Dark pages in a peek / small window first page | HAVE | Dusk actor in every http document (actions.md:53-55) |
| 170 | Crash in a peek/small window reloads, says so after 3 | UNCHECKED | Firefox crash page |
| 171 | Pinned extensions wrap at the narrow foot | UNCHECKED | |
| 172-173 | Downloads card from top button; bar under address row | N/A | Depends on Search modes Tranduil lacks |
| 174 | New Tab start brings back groups and named tabs | PARTIAL | Startup choice exists (settings.mjs:642); groups/named tabs return not checked |
| 175 | Speaker on the site icon; badge click mutes without selecting | PARTIAL | Speaker at the row's end (look.css:1088-1104), Search's old place |
| 176 | Pinned square speaker click only mutes | UNCHECKED | |
| 177 | Reload a hung page restarts its process | PARTIAL | Firefox's hang bar (Stop It), not on Reload |
| 178 | Discord float shows video alone | HAVE | Firefox PiP |
| 180-181 | Printing cut-off; FS lights push | MAC-ONLY | |
| 188-189 | Profiles in one window swipe; FS animation | N/A | No profiles in one window |
| 194 | Login moves to top only after fill | HAVE | Firefox sorts by last used |
| 195 | Export Spaces covers every window | MISSING | No Export Spaces (actions.md:98) |
| 196 | Showing the password keeps the list | UNCHECKED | |
| 197 | Accounts narrow as you type the name | HAVE | Firefox login autocomplete filters |
| 198 | Brave EncryptedBookmarks2 import | MISSING | Windows route: DPAPI-decrypt; Firefox's migrator reads the plain file |

## 1.0.29: Fixed

| L | Search behaviour | Status | Evidence |
|---|---|---|---|
| 210 | Bookmarks bar under the top tabs | HAVE | actions.md:199-201 |
| 211 | Show only the site centred | N/A | No address-bar mode |

## 1.0.28

| L | Search feature | Status | Evidence / what's missing |
|---|---|---|---|
| 218 | Ctrl+W closes grouped tabs in one press; Ctrl+Shift+T back into the group | PARTIAL | Firefox restores into the group; no setting |
| 219 | Empty Ctrl+T menu starts with "Open Blank Tab" | MISSING | None |
| 220 | Ctrl+Return in Ctrl+T's field opens exactly what is typed in a new tab | PARTIAL | Ctrl+Return opens in a new tab behind (actions.md:226); "exactly typed, never the top row" not checked |
| 221 | A + after the last space can be turned off | HAVE | settings.mjs:656-659 |
| 222 | View › Clear Site Data and Reload… | MISSING | Left out (actions.md:100) |
| 227 | Numbers hide while Shift+Cmd held for screenshots | MAC-ONLY | |
| 228 | Ctrl+Shift+B with the field typed bookmarks the typed address | UNCHECKED | |

## 1.0.27: Added

| L | Search feature | Status | Evidence / what's missing |
|---|---|---|---|
| 234 | + after the last space makes a new space | HAVE | settings.mjs:656; spacebar.js |
| 235 | Meet mini window: Back to tab | NOT-POSSIBLE | Gecko has no Document Picture-in-Picture |
| 236 | A space's Sign-ins: signed out with its own cookies, or with the others | MISSING | Gecko route: Zen can tie a container to a space; not exposed |
| 237 | Arc address bar: Show Toolbar, Show only the site, click opens the floating field, toolbar per split page | MISSING | Show Toolbar left out (actions.md:99) |
| 238 | Sidebar button stays at the bar's start while hidden | MISSING | Needs L237 |
| 239 | Wrap spaces at the ends | MISSING | No pref |
| 240 | Snappier space switches | MISSING | No pref |
| 241 | Local Markdown in a document tab, Preview/Edit | HAVE | gaps:72-75, 110-118 |
| 242 | Reload reloads picked tabs | HAVE | Firefox reloads every selected tab |
| 243 | GitHub PR status on tabs | MISSING | None |
| 244 | Reopen Closed Tab in strip/column menus, with count and greyed when none | PARTIAL | Both menus have it (column.js:59, actions.md:123); count and greying not seen |
| 245 | Export History (Safari JSON) | MISSING | actions.md:98 |
| 246 | Several coding agents at once, Don't Allow All | HAVE | agents.sys.mjs:179-180, 342; tranduil-agents.js:141 |
| 247 | Links: Small window or Tab in last-used space | HAVE | settings.mjs:540-547 |
| 248 | Floating video crosses displays | HAVE | Firefox PiP OS window |
| 249 | Pop-unders refused | MISSING | No click-gesture popup check beyond Firefox's blocker |
| 250 | Same tabs in every window: move the live page to the window you use | PARTIAL | Zen's synced windows (actions.md:146); "Showing in another window / Bring here" not checked |
| 251 | Ctrl+T opens after current too | HAVE | `browser.tabs.insertAfterCurrent` covers Ctrl+T (settings.mjs:468) |
| 252 | Clear History controls with 24 h / 7 d / 30 d / custom | PARTIAL | Firefox's dialog (settings.mjs:790): hour, 2 h, 4 h, today, everything |
| 253 | Spaces listed in Settings with order controls | MISSING | Only the Spaces switch (settings.mjs:634) |
| 254 | Clear keeps picked tabs | MISSING | Clear button hidden (zapply.py:148) |
| 255 | Bookmark All Tabs… | HAVE | menu.js:345 |
| 256 | Split View as Arc: stack top/bottom, 4 in a square, map in the column, split pinned as one square | PARTIAL | Zen grid split up to 4 (split.js:36,104); no column map, no pinning a split |
| 257 | Icons only: pointer on the icons opens titles over the page | MISSING | None |
| 258 | Single-key navigation (J/K/D/V/Space) | MISSING | None |
| 259 | Auto-play: Safari's three choices | HAVE | settings.mjs:557-558 |
| 260 | Glass on Ctrl+L/Ctrl+K field, list and Ctrl+Tab | MISSING | Windows route: Mica/acrylic on popups |
| 261 | Ctrl+L opens the floating field with the bar shown | N/A | Tranduil only has the floating field |
| 262 | Space name above the tabs | MISSING | Zen's own indicator is hidden (look.css:1388-1391); could be the base |
| 263 | Bold colour strength | MISSING | None |
| 264 | Toggle Floating Sidebar | PARTIAL | Zen compact toggle (column.js:76, 585) hides the column; "out over the page until pressed again" missing |
| 265 | Toggle Downloads Side Panel key | PARTIAL | Downloads can open in the side panel (settings.mjs:288-289); no command or key |
| 266 | Add Page to Split View key | PARTIAL | Menu item (menu.js:313); no way to give it a key (no shortcut editor) |
| 267 | New Bookmark… without visiting | HAVE | Firefox Library |

## 1.0.27: Fixed (user-visible)

| L | Search behaviour | Status | Evidence |
|---|---|---|---|
| 276 | FS video tab picked from another tab | MAC-ONLY | Separate desktop |
| 278 | Renaming a New Tab site keeps exact address | N/A | No "Your sites on a new tab" |
| 279 | Certificate question asked once per page | HAVE | gaps:144-146 (one question; not stress-checked) |
| 284 | Settings tab keeps its scroll | UNCHECKED | |
| 285 | Return on autofill goes where the suggestion goes | HAVE | Firefox |
| 286 | Live icon counts stay on their own tab | HAVE | unread.sys.mjs per tab title |
| 289 | Google editors not darkened | HAVE | dusk-child.sys.mjs:30, 43 |
| 290 | Swipe into a blank space | UNCHECKED | |
| 291 | Clearing history empties Recently Closed for the range | UNCHECKED | |
| 293 | Arc import keeps custom names | UNCHECKED | |
| 294 | Card corners nest in the window's | UNCHECKED | |
| 300 | Row carry moves tabs once, ghost shows place | PARTIAL | Strip yes (actions.md:127); column Zen |
| 301 | Top tab comes forward on press | HAVE | Firefox selects on mousedown |
| 302 | Right-click any space button: space menu | UNCHECKED | |
| 304 | Renamed tab reopens with its name | N/A | No tab renaming (L111) |
| 305 | Ctrl+T keys in the field | UNCHECKED | |
| 308 | Pages stay in the browser (no Dock web app) | MAC-ONLY | |
| 309 | Export as PDF of a PDF | N/A | pdf.js |
| 313 | Swipe between spaces as one motion, colour follows | UNCHECKED | |
| 315 | Bar stays under the address row when folded | N/A | |
| 316 | Field in the middle not over the column | HAVE | tranduil-room.js |

## 1.0.26

| L | Search feature | Status | Evidence / what's missing |
|---|---|---|---|
| 323 | Post-quantum ML-DSA-65 update signature | MISSING | MAR signing only (RELEASING.md); not Mac-specific in idea |
| 324 | Downloads per profile | HAVE | Firefox profiles |
| 325 | Ring with + when swiping past the last space; card parts come in turn | MISSING | |
| 326 | Other spaces as dots; drag space buttons to reorder | HAVE | settings.mjs:653; Zen's reorder (spacebar.js:5) |
| 327 | Save to per profile | HAVE | Firefox profile prefs |
| 328 | Alt+Shift-click a tab to sleep it; moon | MISSING | Put Tab to Sleep in menu only (menu.js:338) |
| 329 | Always allow a site to open an app | HAVE | Firefox's external-protocol dialog checkbox |
| 330 | Dim pins not opened since launch | MISSING | No setting |
| 337 | Floating field's cover keeps the card round | UNCHECKED | |
| 338 | Pinned extensions in icons only | UNCHECKED | |
| 344-345 | Shortcut search by menu; site card placement | N/A | No shortcut editor / site card |
| 346 | Escape on New Tab doesn't wake a closed pin | UNCHECKED | |
| 347 | Ctrl+Return in a tab's own address opens behind | UNCHECKED | Tab address editing exists (column.js:466) |
| 348 | New Tab start also for a reopened window | PARTIAL | As L174 |
| 349 | Glass with edge-to-edge: no line by the column | UNCHECKED | |

## 1.0.25: Added

| L | Search feature | Status | Evidence / what's missing |
|---|---|---|---|
| 355 | Menu bar over the page in full screen | MAC-ONLY | |
| 356 | Words dropped on the tabs are searched | HAVE | Firefox tab-strip drop (not checked headless) |
| 357 | Column edge to 120 with titles; helm row under 176 | HAVE | look.css:252; column.md:28; options.js:151-156 (at 216) |
| 358 | Ctrl-click in History opens behind | HAVE | Firefox Library |
| 359 | Tab highlights each item | HAVE | Windows/Firefox default |
| 360 | New tab position: Top | MISSING | settings.mjs:468: After current / Bottom only |
| 361 | Bookmarks page: Edit pill in place | PARTIAL | Firefox Library edit pane; bar has Rename…/Edit Address… |
| 362 | Trackpad taps on swipes | MAC-ONLY | Haptics |
| 363 | Peek into folded groups; Preview every tab | HAVE | settings.mjs:666-672; actions.md:184-195 |
| 364 | Eye on a typed password in Add | HAVE | about:logins |
| 365 | Column row let go over the page opens a window | PARTIAL | Strip does it (column.js:413); a column row over the page makes Zen's split instead |
| 366 | Agents: --space / --profile | MISSING | None in agents code |
| 367 | Top-row tab pulled down over the page: own window | HAVE | actions.md:129, 145-147 |
| 368 | Close Tabs Above/Below in Tabs menu and tab menu | HAVE | menu.js:332-335; tabmenu.js:12 |
| 369 | Icons for a download's buttons | HAVE | Firefox about:downloads uses icon buttons |
| 370 | History and Archive in the side-by-side tray | MISSING | No Every space side by side |
| 371 | Run your own page scripts (user scripts) | MISSING | Gecko route: sandboxed content scripts, same folder idea |
| 372 | Cards and addresses saved, OS auth before fill | HAVE | settings.mjs:704-705; Firefox asks Windows auth for cards |
| 373 | Camera/mic marks on tabs, press to pause | PARTIAL | Tooltip says "Recording" (column.js:160-161); no marks, no pause |
| 374 | Delete Folder and Pins | UNCHECKED | Zen folder menu |
| 375 | Keep media keys on a paused tab | N/A | Windows media keys don't launch another player |
| 376 | Pins counted by Next/Prev/Ctrl+1-9: All / Squares only / None | MISSING | No setting |
| 377 | AppleScript reads a small window | MAC-ONLY | |
| 378 | Wi-Fi sign-in bar | HAVE | settings.mjs:775 (Firefox captive portal bar) |
| 379 | Slash on a pinned row away from home | PARTIAL | Back to Pinned page in the tab menu (tabmenu.js:3); no slash |
| 380 | Window buttons beside the tabs in full screen | MISSING | Windows route: draw them in the column during F11 |
| 381 | Float the hidden column as a card | UNCHECKED | Zen compact mode's floating sidebar |
| 382 | Clear keeps the tab you're on | MISSING | zapply.py:148 |
| 383 | Keep Window on Top | MISSING | Windows route: HWND_TOPMOST |
| 384 | Put to Sleep asks about drafts; Docs may sleep | PARTIAL | Put Tab to Sleep (menu.js:338); no question, no Docs switch |
| 385 | When it opens: Continue / New Tab page | HAVE | settings.mjs:642-643 |
| 386 | Bookmarks, Downloads, Settings beside the spaces | MISSING | |
| 387 | Your sites as chips under Ctrl+T's field | MISSING | No "Your sites on a new tab" |
| 388 | Ctrl/middle-click Back/Forward or their list opens a tab | HAVE | Firefox; the Ctrl-held swipe isn't there |
| 389 | Pinned squares in colour | MISSING | |
| 390 | New tabs are private | MISSING | |
| 391 | New tab's field higher up | PARTIAL | Themes › Field position Upper (settings.mjs:449), only with a theme on |
| 392 | Ctrl+T always opens another tab | UNCHECKED | |
| 393 | Escape stops a loading page | HAVE | Firefox Esc (always on) |
| 394 | Side-by-side panels: rename, drag tabs/groups between spaces | MISSING | |
| 395 | Use the same tab across spaces (shared pin) | HAVE | Zen essentials, Keep in Every Space (gaps:24) |
| 396 | Close button in the middle of the icon | MISSING | |
| 397 | Launcher key also with the browser in front | MISSING | Parent "open the field from any app" missing. Windows route: RegisterHotKey |
| 398 | Apple Passwords stay connected | MAC-ONLY | |

## 1.0.25: Fixed (user-visible)

| L | Search behaviour | Status | Evidence |
|---|---|---|---|
| 402 | Double-click small window's top fills the screen | HAVE | Windows title bar |
| 403 | Split across the top: a close per page | UNCHECKED | |
| 406 | Filters naming a site apply to subdomains | HAVE | filters.sys.mjs:59 |
| 409 | Current icon-only top tab darker in dark | UNCHECKED | |
| 410 | Full screen zoom animation | MAC-ONLY | |
| 413 | Export as PDF of an inner scroll box | N/A | Firefox print |
| 416 | Dragging the only page out makes a window | MISSING | Firefox refuses tearing off the last tab |
| 421 | Side-by-side panels fixes | N/A | Feature missing |
| 422 | Empty tab field centred with the column | HAVE | tranduil-room.js |
| 423 | Duplicate Tab keeps history | HAVE | Firefox |
| 426 | Loading line ends when the page is readable | N/A | No loading line setting |
| 427 | Copy from peek / tab menu without bringing it forward | PARTIAL | Tab menu copies without selecting (tabmenu.js:119); peek path UNCHECKED |
| 428 | Mouse back/forward on own pages | HAVE | Firefox |
| 432 | Dragging picked tabs takes them all | HAVE | Firefox multiselect |
| 433 | I-beam goes when leaving the New Tab field | UNCHECKED | |
| 434 | Copying a shortened address gives the full URL | HAVE | Firefox urlbar |
| 435 | Extension key clash gets another modifier | HAVE | Firefox's Manage Extension Shortcuts |
| 436 | "Preparing filters" message | UNCHECKED | Status per list (settings.mjs:760) |
| 437 | Reopen after quitting in full screen | N/A | |
| 439 | Darken follows Back/Forward | UNCHECKED | |
| 440 | Close Other Tabs is one undo | UNCHECKED | |
| 441 | Arrow over the column | UNCHECKED | |
| 443 | Meet sees granted camera/mic | HAVE | Firefox permissions.query |
| 444 | Wheel over crowded top tabs scrolls sideways | UNCHECKED | |
| 445 | Page hover menu opens under the hidden column | UNCHECKED | |
| 450 | Small window comes alone over the other app | UNCHECKED | |
| 451 | Smooth wheel glide | HAVE | settings.mjs:825 |
| 454 | Every account listed, not five | HAVE | Firefox |
| 455 | Hidden column from the edge with a display beyond | UNCHECKED | |
| 456 | iCloud: spaces on when they arrive | MAC-ONLY | (folder sync analogue not checked) |
| 457 | SoundCloud ads | HAVE | gaps:65-66 |
| 461 | iPhone block once | MAC-ONLY | |
| 462 | Player row across profiles | N/A | |
| 463 | _blank link in a small window stays there | UNCHECKED | |
| 464 | Ctrl+Space as a command key | N/A | No shortcut editor |
| 466 | A site's own picture menu kept | HAVE | Firefox respects contextmenu |
| 469 | Copy Image Address on a linked picture | HAVE | actions.md:225 |
| 470 | macOS 27 menu icons | MAC-ONLY | |
| 472 | Session sign-ins survive relaunch | HAVE | Firefox session restore |
| 473 | Ctrl+T keeps what was typed in an empty tab | UNCHECKED | |
| 474 | Quit writes every space's tabs | HAVE | Zen session |
| 475 | Second-factor boxes get Passwords app codes | MAC-ONLY | |
| 476 | Links from pinned tabs open in a new tab (every way) | MISSING | No such setting; Zen's essential-link pref only (arc-prefs.sys.mjs) |
| 477 | Private window shows no pin folders | HAVE | Zen private windows have no pins |
| 478 | Close Tab greyed for a pin already asleep | UNCHECKED | |
| 479 | PiP on another display | N/A | |
| 480 | Dark pages: no white flash on first visit | PARTIAL | Firefox can't hold the first frame; script darkens from inside before first paint (actions.md:53-58) |
| 481 | iCloud pin folders never lost | MAC-ONLY | |
| 482 | Icons-only edge opens titles over the page | MISSING | As L257 |
| 483 | Pins waiting since launch look awake | UNCHECKED | |
| 484 | Restart after an update opens again | HAVE | Firefox updater |
| 486 | Profiles in one window in full screen | N/A | |

## Counts (rows above; ranges like 96-97 counted once)

| Status | Rows |
|---|---|
| HAVE | 82 |
| PARTIAL | 33 |
| MISSING | 78 |
| MAC-ONLY | 20 |
| NOT-POSSIBLE | 3 |
| N/A | 25 |
| UNCHECKED | 56 |
