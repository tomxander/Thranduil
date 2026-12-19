# Keys, menus, right-click menus and address commands: Search vs Tranduil

Audit 19 Dec 2026, read-only. Search = `E:\tw\search-latest\Sources\Search` (S/ below).
Tranduil = `E:\Claude\Thranduil` (zen/ below), with Zen's source at `E:\tw\zen\src`.
Windows keys: Cmd = Ctrl, Option = Alt (docs/search-map/actions.md). Decisions already recorded in
actions.md, interactions.md and gaps-2026-12-18.md are kept as decided, not as gaps.
Items on actions.md:98-103's "left out, because Tranduil can't do them yet" list are marked
MISSING (known).

Statuses: HAVE, DIFFERENT, MISSING, MAC-ONLY, NOT-POSSIBLE-ON-GECKO.

## 1. Keys (S/Shortcuts.swift:237-433, S/App.swift:2357-2860)

| Search item (file:line) | Search key | Tranduil | Status | Evidence / note |
|---|---|---|---|---|
| Settings… (Shortcuts:238) | Cmd+, | Ctrl+, | HAVE | Firefox key_preferences; zen/tranduil-menu.js:390 |
| Welcome… (239) | none | no command | MISSING | Welcome exists (zen/tranduil-welcome.js) but no menu item or command |
| Passwords… (240) | Opt+Cmd+L | Ctrl+Alt+L | HAVE | zen/tranduil-keys.js:34 |
| New Window (242) | Cmd+N | Ctrl+N | HAVE | Firefox |
| New Tab (243) | Cmd+T | Ctrl+T | HAVE | Firefox |
| New Private Tab (244) | Shift+Cmd+N | Ctrl+Shift+N | HAVE | tranduil-keys.js:12 |
| Reopen Closed Tab (245) | Shift+Cmd+T | Ctrl+Shift+T | HAVE | Firefox |
| Open Address… (246) | Cmd+L | Ctrl+L | HAVE | Firefox |
| Open File… (247) | Cmd+O | Ctrl+O | HAVE | scripts/zapply.py:614-616 |
| Close Tab / Close Window (248-249) | Cmd+W / Shift+Cmd+W | Ctrl+W / Ctrl+Shift+W | HAVE | Firefox |
| Bring Things Over…, Export Spaces/Bookmarks/History, Share, Save Page As, Export as PDF (250-256) | none | menu only | HAVE where the feature is (see menu bar) | no keys in Search either |
| Print… (257) | Cmd+P | Ctrl+P | HAVE | Firefox |
| Stop Agent (259) | Ctrl+Opt+Cmd+. | none | MISSING | only File menu and the column card (tranduil-menu.js:226); tranduil-keys.js has no "." binding |
| Paste and Match Style (263) | Opt+Shift+Cmd+V | none | DIFFERENT | menu item has no key (tranduil-menu.js:237); Ctrl+Shift+V in a text box does plain paste (tranduil-keys.js:72-76), Ctrl+Alt+Shift+V unbound |
| Find on Page / Next / Previous (266-268) | Cmd+F, Cmd+G, Shift+Cmd+G | Ctrl+F, Ctrl+G, Ctrl+Shift+G | HAVE | Firefox |
| Copy Clean Link (269) | Opt+Shift+Cmd+C | Ctrl+Alt+Shift+C | HAVE | tranduil-keys.js:27 |
| Show Tabs in Sidebar (271) | Shift+Cmd+S | Ctrl+Shift+S | HAVE | tranduil-keys.js:19 |
| Hide Sidebar or Tab Bar (272) | Cmd+S | Ctrl+S | HAVE | Zen zen-compact-mode-toggle (zen-keysets.inc.xhtml:8) |
| Show Toolbar (274) | none | none | MISSING (known) | actions.md:99 |
| Toggle Floating Sidebar (275) | none (bindable) | none | MISSING | no command; Zen's Ctrl+Alt+S "show sidebar" is close but not offered as Search's |
| Fold / Unfold All Groups (278-279) | Opt+Cmd+[ / ] | Ctrl+Alt+[ / ] | HAVE | tranduil-keys.js:52-53 |
| Reload Page (280) | Cmd+R | Ctrl+R | HAVE | Firefox |
| Reload Page From Origin (281) | Opt+Cmd+R | Ctrl+Alt+R | HAVE | tranduil-keys.js:13 |
| Clear Site Data and Reload… (282, SiteDataReload.swift:7-8) | none | none | MISSING (known) | actions.md:100 |
| Reading Mode (283) | Shift+Cmd+R | Ctrl+Shift+R | HAVE | tranduil-keys.js:17 |
| Float Video (284) | Shift+Cmd+P | Ctrl+Shift+P | HAVE | tranduil-keys.js:18 |
| Keep Window on Top (288) | none (bindable) | none | MISSING (known) | Window menu, actions.md:103 |
| Show Side Panel (289) | none | menu only | HAVE | tranduil-menu.js:267 |
| Darken This Site / Pause Darkening (290-291) | Shift+Cmd+D / Opt+Shift+Cmd+D | Ctrl+Shift+D / Ctrl+Alt+Shift+D | HAVE | tranduil-keys.js:41-42 |
| Summarize Page / Ask About This Page… (292-293) | none | none | MISSING (known) | actions.md:100 |
| Capture… (296) | none | menu | HAVE | tranduil-menu.js:282 (Firefox screenshots) |
| Hide Elements… / Hidden on This Site… (297-298) | Shift+Cmd+H / U | Ctrl+Shift+H / U | HAVE | tranduil-keys.js:44-45 |
| Edit Site Style… (299) | none | menu | HAVE | tranduil-menu.js:285 (Zen Boosts) |
| Zoom In / Out / Actual Size (300-302) | Cmd+ + / - / 0 | Ctrl+ + / - / 0 | HAVE | Firefox |
| Web Inspector / JS Console / Inspect Element (303-305) | Opt+Cmd+I / J / C | Ctrl+Alt+I / J / C | HAVE | tranduil-keys.js:37-39 |
| Developer Mode (307) | Opt+Shift+Cmd+I | none | MISSING (known) | actions.md:101 |
| Back / Forward (311-312) | Cmd+[ / ] | Ctrl+[ / ] | HAVE | tranduil-keys.js:25-26 |
| Back / Forward on Cmd+Left / Right (App.swift:2855-2857) | Cmd+Left / Right outside text | Alt+Left / Right (Firefox) | DIFFERENT | Ctrl+Left/Right not bound; Windows' Alt+arrows serve |
| Show Back / Forward History (315-316) | none (bindable) | right-click or hold Back/Forward (Firefox) | DIFFERENT | no command to give a key to |
| Next / Previous Tab (317, 325) | Shift+Cmd+] / [ | Ctrl+Shift+] / [ | HAVE | tranduil-keys.js:21-24 |
| Switch to Recent Tab (322) | Ctrl+Tab | Ctrl+Tab | HAVE | zapply.py:59 browser.ctrlTab.sortByRecentlyUsed |
| Switcher card keys Ctrl+W/R/M/O (App.swift:2378-2383, setting) | Ctrl+W/R/M/O while switcher up | Firefox's ctrlTab only | DIFFERENT | setting-gated in Search; not mapped |
| Previous / Next Visited Tab (329-330) | none (bindable) | none | MISSING (known) | actions.md:102 |
| Search Tabs… (331) | Cmd+K | Ctrl+K | HAVE | zapply.py:611-613 |
| Split Current Page (336) | Opt+Cmd+N | Ctrl+Alt+N | HAVE | tranduil-keys.js:48 |
| Add Page to Split View (344) | none | menu | HAVE | tranduil-menu.js:313 |
| Focus Left / Right Page (348-352) | Ctrl+Left / Right | none | HAVE (decision) | actions.md:49: Ctrl+Win+arrows are Windows' |
| Focus Other Page (356) | none (bindable) | none | MISSING | no item, no command (S App.swift menu lacks it too; command only) |
| Swap Pages / Separate Split Tabs (360-364) | none | menu | HAVE | tranduil-menu.js:316-319 |
| Pin Tab (371) | none (bindable) | menu, Zen's Ctrl+Shift+D switched off | HAVE | tranduil-menu.js:322; tranduil-keys.js:128 |
| Pin Tab as Row (375) | none | none | DIFFERENT | Tranduil: a space's pins are always rows (gaps:516-517) |
| Rename Tab (379) | none | menu | HAVE | tranduil-menu.js:325 |
| Duplicate Tab (382) | Cmd+D | Ctrl+D | HAVE | tranduil-keys.js:14 |
| Copy Address (383) | Shift+Cmd+C | Ctrl+Shift+C | HAVE | Zen zen-copy-url (zen-keysets.inc.xhtml:52) |
| Copy as Markdown Link (384) | none | menu | HAVE | tranduil-menu.js:328 |
| Paste and Go (385) | Shift+Cmd+V | Ctrl+Shift+V | HAVE | tranduil-keys.js:50, 89-101 |
| Close Other / Below / Above (386-394) | none | menu | HAVE | tranduil-menu.js:331-337 |
| Put Tab to Sleep (398) | none | menu | HAVE | tranduil-menu.js:338 |
| Stop Sound in Tab (399) | Shift+Cmd+M | Ctrl+Shift+M | HAVE | tranduil-keys.js:20 |
| Add This Page (401) | Shift+Cmd+B | Ctrl+Shift+B | HAVE | tranduil-keys.js:15 |
| Show Bookmarks… (402) / Show Bookmarks Bar (403) | none | menu | HAVE | tranduil-menu.js:346-348 |
| Show History… (407) | Cmd+Y | Ctrl+Y | HAVE | tranduil-keys.js:16 |
| Downloads… (408) | Shift+Cmd+J | Ctrl+Shift+J | HAVE | tranduil-keys.js:29 |
| Toggle Downloads Side Panel (409) | none (bindable) | none | MISSING | Settings › General › Open Downloads has the side panel (gaps:421-424) but no toggle command |
| Archived Tabs… (413) | none | menu | HAVE | tranduil-menu.js:363 |
| Clear Browsing Data… (414) | Shift+Cmd+Delete | Ctrl+Shift+Backspace | HAVE | tranduil-keys.js:30 |
| Clear History… (415) | none | menu | HAVE | tranduil-menu.js:368 |
| Space 1-9 (417) | Ctrl+1-9 | Alt+1-9 (Zen's Windows default) | DIFFERENT | zen-keysets.inc.xhtml:13-25; Ctrl+1-9 are tabs on Windows. Not written down in actions.md |
| Next / Previous Space (424-425) | none (bindable) | Ctrl+Alt+Right / Left (Zen) | DIFFERENT | zen-keysets.inc.xhtml:26-27; Search has none by default |
| Next / Previous Profile, Profile 1-9 (429-432) | none (bindable) | none | MISSING | no commands |
| Quit (App.swift:665-669) | Cmd+Q | Ctrl+Shift+Q (Firefox on Windows) | DIFFERENT | tranduil-menu.js:393 cmd_quitApplication |
| Tab 1-8, last on 9 (App.swift:2694-2717) | Cmd+1-9 | Ctrl+1-9 | HAVE | tranduil-numbers.js, actions.md:176-178 |
| Cmd+Z reopens closed tab (App.swift:2777-2802) | Cmd+Z | Ctrl+Z | HAVE | zen/tranduil-undoclose.js |
| Cmd+Z undoes a move into a folder or group, or a split from two tabs (App.swift:2791-2797) | Cmd+Z | none | MISSING | tranduil-undoclose.js handles closes only |
| Cmd+Z while pointing (Hide Elements) | Cmd+Z | Ctrl+Z | HAVE | actions.md:239 |
| Cmd+Return / Shift+Cmd+Return in address field (App.swift:2674-2692) | | Ctrl+Return / Ctrl+Shift+Return | HAVE | zen/tranduil-field.js:106-120 |
| Shift+Return to the second engine (App.swift:2588-2596, setting) | Shift+Return | none | MISSING | setting-gated; see settings audit (settings.md:104) |
| Keep a peek: Cmd+Return, Cmd+O; beside it: Opt+Cmd+Return (App.swift:2519-2537) | | none | MISSING | Ctrl+O is Open File always (zapply.py:614-616, actions.md:21); Zen glance has no key bound |
| Tab walks address list / site chips (App.swift:2562-2586) | Tab, Shift+Tab | Firefox's Tab in urlbar | HAVE | Firefox |
| Escape twice to leave full screen (App.swift:2057-2074, setting) | | none | MISSING | setting-gated; settings audit |
| Settings › Shortcuts: rebind any command (ShortcutsPage.swift, ShortcutStore Shortcuts.swift:436-640) | | none | MISSING | Keyboard & Mouse has no editor (zen/settings/tranduil-settings.mjs:807-826); every "no key until you give one" command above stays keyless |
| Extension commands' keys (Shortcuts.swift:483-500) | | Firefox's own add-on shortcuts | HAVE | about:addons › Manage shortcuts |
| Mac's Full Screen Ctrl+Cmd+F (App.swift:392-396) | | F11 | HAVE | Firefox View:FullScreen, tranduil-menu.js:298 |

Extras still live from Zen that Search doesn't have (not gaps, noted): Ctrl+Shift+K closes all unpinned
tabs, Alt+L opens a little window (global), Alt+Shift+L Zen's library, Ctrl+Alt+G/V/H/U split layouts
(zen-keysets.inc.xhtml:29-34, 37, 41-46).

## 2. Menu bar (S/App.swift:101-680) vs the menu button (zen/tranduil-menu.js)

| Search item | Tranduil | Status | Evidence |
|---|---|---|---|
| About Search (615) | About Tranduil | HAVE | tranduil-menu.js:373 |
| Check for Updates / Restart to Update (616, 2891-2896) | same | HAVE | tranduil-menu.js:374-381. Search's "Install Update" and "Downloading Update…" states not shown |
| What's New… (617) | none | MISSING (known) | actions.md:103 |
| Settings… (621) | Settings… | HAVE | :390 |
| Welcome… (623) | none | MISSING | Welcome page exists now (gaps:395); actions.md:103 still lists it as left out |
| Passwords… (625) | Passwords… | HAVE | :391 |
| Services, Hide Search, Hide Others, Show All | none | MAC-ONLY | |
| Quit Search (666) | Quit Tranduil | HAVE | :393 |
| File › New Window (104) | yes | HAVE | :198 |
| File › Profile ▸ (109-118) | yes | HAVE | :200 |
| File › New Tab / New Private Tab (120-122) | yes | HAVE | :201-202 |
| File › Reopen Closed Tab, says "Reopen N Tabs" after a bulk close (124, Browser.swift:7522-7526) | fixed words | DIFFERENT | :203 always "Reopen Closed Tab" |
| File › Open Address… / Open File… (127-131) | yes | HAVE | :207-208 |
| File › Bring Things Over… (137) | yes | HAVE | :210 |
| File › Export Spaces… (141) | none | MISSING (known) | actions.md:98 |
| File › Export Bookmarks… (145) | yes | HAVE | :213 |
| File › Export History… (149) | none | MISSING (known) | actions.md:98 |
| File › Close Tab / Close Window (152-154) | yes | HAVE | :222-223 |
| File › Stop Agent (StopAgentMenuItem) | yes | HAVE | :226 |
| File › Save / Save As… (.md) (161-164) | yes | HAVE | :216-217 |
| File › Share… (167) | none | MISSING (known) | actions.md:98; Firefox has Windows share on the tab menu only |
| File › Save Page As… (170) | yes | HAVE | :219 |
| File › Export as PDF… (173) | none (Print offers it) | MISSING (known) | actions.md:99 |
| File › Print… (176) | yes | HAVE | :220 |
| Edit › Undo, Redo, Cut, Copy, Paste, Delete, Select All (system) | yes | HAVE | :230-239 |
| Edit › Paste and Match Style (183) | yes, no key | DIFFERENT | :237 (see keys) |
| Edit › Copy Clean Link (185) | yes | HAVE | :240 |
| Edit › Find on Page… / Next / Previous (189-196) | yes | HAVE | :242-244 |
| Edit › Substitutions ▸ (202-212) | none | MISSING (known) | actions.md:99. Windows has no system equivalent |
| Edit › Spelling and Grammar ▸ (214-224) | none | MISSING (known) | actions.md:99. Firefox's spell check is per text box (page menu) |
| Edit › Emoji & Symbols, Start Dictation (system) | none | MAC-ONLY | Win+. and Win+H are Windows' |
| View › Edit Markdown (227-229) | yes | HAVE | :251 |
| View › Show Tabs in Sidebar (230) | yes | HAVE | :254 |
| View › Hide/Show Sidebar or Tab Bar (238) | yes | HAVE | :255 |
| View › Show Toolbar (239) | none | MISSING (known) | actions.md:99 |
| View › Tabs Wear ▸ (247) | none | MISSING (known) | actions.md:100 |
| View › Show Tab Memory on Hover (253) | none | MISSING (known) | actions.md:100 |
| View › Fold / Unfold All Groups (258-261) | yes | HAVE | :258-259 (actions.md:100 lists them as left out; stale) |
| View › Reload Page / From Origin (265-267) | yes | HAVE | :260-261 |
| View › Clear Site Data and Reload… (269) | none | MISSING (known) | actions.md:100 |
| View › Reading Mode / Float Video (272-274) | yes | HAVE | :262-263 |
| View › Side Panel ▸ (279-289) | yes | HAVE | :265-274 |
| View › Darken This Site / Pause Darkening (294-305) | yes | HAVE | :277-280 |
| View › Summarize Page / Ask About This Page… (309-313) | none | MISSING (known) | actions.md:100 |
| View › Capture… (319) | yes | HAVE | :282 |
| View › Hide Elements… / Hidden on This Site… (323-325) | yes | HAVE | :283-284 |
| View › Edit Site Style… (329) | yes | HAVE | :285 |
| View › Zoom In / Out / Actual Size (334-338) | yes | HAVE | :287-292 |
| View › Inspect with ▸ (344-366) | none | MISSING | only with a DevTools package; Firefox's devtools are the one inspector, so near MAC-ONLY |
| View › Web Inspector / JS Console / Inspect Element (369-373) | yes | HAVE | :294-296 |
| View › Developer Mode (375) | none | MISSING (known) | actions.md:101 |
| View › Developer ▸ (381-390) | none | NOT-POSSIBLE-ON-GECKO | Chrome DevTools packages (DevToolsPackages.swift) |
| View › Enter/Exit Full Screen (393) | yes | HAVE | :298 |
| Tabs › Back / Forward (399-402) | yes | HAVE | :303-304 |
| Tabs › Next / Previous Tab (406-408) | yes | HAVE | :306-307 |
| Tabs › Previous / Next Visited Tab (410-412) | none | MISSING (known) | actions.md:102 |
| Tabs › Search Tabs… (414) | yes | HAVE | :308 |
| Tabs › split items (418-449) | yes | HAVE | :312-320 |
| Tabs › Pin N Tabs / Pin N Tabs as Rows with several picked (455-462) | single tab only | DIFFERENT | :322 toggles the tab in front only |
| Tabs › Pin Tab as Row, Show Pin as Row/Square (468-475) | none | DIFFERENT | pins as rows by design (gaps:516-517) |
| Tabs › Change Letter (478) | none | MISSING (known) | actions.md:102 |
| Tabs › Unpin Tab (480) | yes | HAVE | :322 |
| Tabs › Rename Tab / Duplicate Tab (484-487) | yes | HAVE | :325-326 |
| Tabs › Open in Small Window (493) | none | MISSING (known) | actions.md:102; tranduil-little.js handles links from other apps only |
| Tabs › Copy Address / Copy as Markdown Link / Paste and Go (498-504) | yes | HAVE | :327-329 |
| Tabs › Close Other / Above / Below (507-521) | yes | HAVE | :331-337 |
| Tabs › Put Tab to Sleep / Stop Sound in Tab (523-526) | yes | HAVE | :338-339 |
| Bookmarks › Add This Page / Edit Bookmark… (530) | yes | HAVE | :343 |
| Bookmarks › Bookmark All Tabs… (533) | yes | HAVE | :345 |
| Bookmarks › Add This Page to New Tabs (537) | none | MISSING (known) | actions.md:102 |
| Bookmarks › Show Bookmarks… / Show Bookmarks Bar (540-547) | yes | HAVE | :346-348 |
| Bookmarks › the bookmarks (BookmarkMenu) | yes | HAVE | :350, actions.md:89-95 |
| History › Recently Visited / Recently Closed (551-563) | yes | HAVE | :356-358 |
| History › Tabs on Your Other Devices (567-593) | none | MAC-ONLY | iCloud |
| History › Show History… / Downloads… / Archived Tabs… (596-603) | yes | HAVE | :360-365 |
| History › Clear Browsing Data… / Clear History… (606-608) | yes | HAVE | :367-368 |
| Window › Keep Window on Top (653-659) | none | MISSING (known) | actions.md:103 ("the Window menu") |
| Window › Show/Hide Pins (pinless) (661-664) | none | MISSING | setting-gated (Tabs dragged out open without pins) |
| Window › Minimize, Zoom, Bring All to Front (system) | none | MAC-ONLY | |
| Help › Send Feedback… (672) | Settings › About › Report… | DIFFERENT | tranduil-settings.mjs: "Found something wrong? Report…"; not in the menu |
| Help › Search for iPhone… (674-676) | none | MAC-ONLY | |

## 3. Tab right-click menu (S/TabBar.swift:2303-2680) vs zen/tranduil-tabmenu.js

| Search item | Tranduil | Status | Evidence |
|---|---|---|---|
| Move to Group ▸ (2318-2333) | yes | HAVE | tranduil-groups.js:354-364 |
| Pin / Pin Split View / Pin as Row (2440-2452) | Pin | DIFFERENT | Pin Split View missing; Pin as Row by design (rows) |
| Show as Square / Row (2456-2458) | none | DIFFERENT | rows by design |
| New Folder / New Live Folder… / Move to Folder ▸ / Remove from Folder (2463-2481) | Zen's Move to Folder ▸ (with New Folder inside) | DIFFERENT | ZenFolders.mjs:70-73; no New Live Folder… on the tab menu (column menu has it) |
| Back to Pinned Page (2486) | yes | HAVE | tabmenu.js:44 |
| Change Letter (2489) | none | MISSING (known) | |
| Replace Pinned Page with Current URL (2492) | Zen's "Edit Pinned Page" ▸ Edit URL / Replace with current | DIFFERENT | ZenPinnedTabManager.mjs:624-646; left in Zen's words (tabmenu.js:55) |
| Keep in Every Space / Only in This Space (2497-2500) | yes | HAVE | tabmenu.js:37-38 |
| Unpin (2502) | yes | HAVE | |
| Delete (pin) (2507) | none | MISSING | no item; Unpin then close takes two steps (S #834) |
| Move to Space ▸ with New Space… (2510-2529) | hidden | MISSING | Zen puts its space list in moveTabOptionsMenu (ZenSpaceManager.mjs:2954-2988), and tranduil-tabmenu.js:27 hides context_moveTabOptions |
| Always Open site in Space / Stop Opening (2533-2541, setting) | hidden | MISSING | tabmenu.js:28 hides context_zen-add-domain-to-routing |
| Split: Swap Pages, Remove from Split View, Separate Split Tabs, Close Both/All Pages (2542-2559) | Zen's one item | DIFFERENT | only context_zenSplitTabs, relabelled "Open in Split View" for one tab (tabmenu.js:40, 152-157) even on a split tab, where Zen's own words are "Split Out Tab" (ZenViewSplitter.mjs:1257-1260, zen-split-view.ftl:5-11). Likely says Open while it splits out: check |
| Open in / Add to Split View (2562) | yes | HAVE | tabmenu.js:40 |
| Move to New Window / Move to Window ▸ (2566-2584) | Move to New Window only | DIFFERENT | Firefox has no move to an existing window; Zen syncs windows |
| Open in Small Window (2586, setting) | none | MISSING (known) | |
| Open in other browser ▸ (2590-2592, setting) | none | MISSING | OtherBrowsers.swift. Check against CLAUDE.md "never touch another browser" before adding |
| Rename / Duplicate (2594-2596) | yes | HAVE | |
| Bookmark This Tab / Edit Bookmark… (2599-2603, setting off by default) | hidden | MISSING | tabmenu.js:26 hides context_bookmarkTab; no setting |
| Add to New Tabs (2605-2607) | none | MISSING (known) | |
| Site Information… (2609) | Firefox Page Info | DIFFERENT | decision recorded (actions.md:224) |
| Copy Address / Copy as Markdown Link / Copy Clean Link / Share… (2611-2622) | yes | HAVE | tabmenu.js:117-121 |
| Open in Side Panel (2626) | yes | HAVE | tabmenu.js:122 |
| Mute / Unmute Tab (2629) | yes | HAVE | Firefox context_toggleMuteTab |
| Enable / Disable Picture in Picture on This Site (2630-2632, Float.swift:1363-1371) | none | MISSING | no per-site switch in zen/ |
| Pause / Resume Camera, Microphone (2633, CaptureSign.swift:100-108) | none | MISSING | Firefox's sharing indicator only |
| Put to Sleep (2638) | yes | HAVE | |
| Put Away (2641, tab in a group) | none | MISSING | Browser.swift:6956-6959 |
| Close Tab / Other / Above / Below (2643-2652) | yes | HAVE | |
| Reopen Closed Tab (2655) | yes, fixed words | HAVE | |
| Several picked: Copy Addresses (2391) | "Copy Address" (joins all) | DIFFERENT | tabmenu.js:117 label not counted |
| Several picked: New Folder with N Pins/Tabs, Move to Space, Move to Window (2415-2386) | Firefox/Zen counted items; Move to Space hidden | DIFFERENT | as above |
| Several picked: Open N Tabs in Split View, Mute N, Put N to Sleep, Close N, Share (2376-2406) | Firefox/Zen counted items | HAVE | tabmenu.js:15-17 |
| Search's site card switches on the tab menu (Block Ads, Keep Awake, Darken) | yes | HAVE (decision) | tabmenu.js:6-8 |

## 4. Column right-click menu (S/ColumnMenu.swift:19-67) vs zen/tranduil-column.js

| Search item | Tranduil | Status | Evidence |
|---|---|---|---|
| New Tab | yes | HAVE | column.js:15, 99-101 |
| Reopen Closed Tab with its key, "Reopen N Tabs" (36-45) | yes, fixed words | HAVE | column.js:59 |
| New Folder / New Live Folder… (47-53) | yes | HAVE | column.js:15 |
| Paste and Go (54-57) | yes | HAVE | column.js:61-67 |
| Hide/Show Sidebar (61) | yes | HAVE | column.js:72-76 |
| Show/Hide Pins (pinless) (63) | none | MISSING | setting-gated |
| Sidebar Settings… / Tab Settings… opens Settings › Tabs (64-67) | opens Appearance | DIFFERENT | column.js:77 openPreferences("appearance"); Search sets settingsPage = .tabs |
| Strip variant (no folders, no fold, Tab Settings…) | yes | HAVE | column.js:112-126 |

## 5. Page right-click menu (S/Tab.swift:4258-4445, ImageMenu.swift:263-286) vs zen/tranduil-pagemenu.js

| Search item | Tranduil | Status | Evidence |
|---|---|---|---|
| Back / Forward / Reload (WebKit) | yes | HAVE | Firefox nav row |
| Open Link in New Tab (WebKit's New Window, renamed) (4293) | yes | HAVE | Firefox context-openlinkintab |
| Open Link in New Tab and Go to It (Opt alternate) (4296-4299) | none | MISSING | no foreground variant in pagemenu.js |
| Open Link in Split View (4304-4316) | yes | HAVE | pagemenu.js:32-33 |
| Open Link in Private Tab (4317-4329) | yes | HAVE | pagemenu.js:31 |
| Open Link in other browser (4330-4335, setting) | none | MISSING | see tab menu note |
| Download Linked File / Copy Link / Copy Clean Link (4341-4353) | yes | HAVE | pagemenu.js:34-35 |
| Copy Clean Link on the page itself (4355-4361) | yes | HAVE | pagemenu.js:57-75 |
| Bookmark This Page / Edit Bookmark… (4362-4376, setting off by default) | hidden | MISSING | pagemenu.js:17 hides context-bookmarkpage |
| Disable / Enable Picture in Picture on This Site (4377-4393) | none | MISSING | |
| Go to example.com for a selected address (4394-4407, GoToSelection.swift, on by default) | Firefox's plain-text-link items | DIFFERENT | Firefox offers Open Link in New Tab for a selected address, not "Go to …" in this tab |
| Search with <engine> (4426-4436) | Firefox's "Search <engine> for …" | DIFFERENT | words only |
| Translate Page / Show Original (4421-4425, setting) | Firefox's Translate | HAVE | gaps:408 |
| Inspect Element (4437-4444) | yes | HAVE | pagemenu.js:38 |
| Picture: Open Image in New Tab (ImageMenu:266) | yes | HAVE | Firefox |
| Picture: Open Image in Split View (ImageMenu:272-277) | none | MISSING | not in pagemenu.js |
| Picture: Copy Image / Download Image (ImageMenu:279-282) | yes | HAVE | pagemenu.js:36-37 |
| Video/audio items (WebKit's) | Firefox's | HAVE | different set, same jobs |
| Text box: spelling, Select All | Firefox's | HAVE | pagemenu.js:112-116 |

## 6. Other menus

| Search menu / item | Tranduil | Status | Evidence |
|---|---|---|---|
| Reload button right-click: Reload Page, Reload From Origin, Clear Site Data and Reload… (TabBar.swift:958-970) | none | MISSING | Firefox's reload button has no menu; nothing in zen/ |
| Back/Forward held or right-clicked: history list (TabBar.swift:986-) | Firefox's | HAVE | |
| Tab strip empty part: New Tab, Reopen, Paste and Go, Tab Settings… | yes | HAVE | actions.md:122-124 |
| Group heading menu (TabGroups.swift:297-317) | yes | HAVE | tranduil-groups.js:396-416 (Colour as submenu, recorded) |
| Pin folder menu (PinFolderViews.swift:206-251): Rename Folder, Expand/Collapse Folder, Colour…, Refresh (live), New Folder Inside, New Live Folder Inside…, Move Folder To ▸ (Top / folders), Move Folder to Space ▸ (+New Space…), Delete Folder (pins move up), Delete Folder and Pins | Zen's zenFolderActions, untouched: Live folder options, Rename Folder…, Change Icon, Unload All Tabs, New Subfolder…, Change Space ▸, Convert folder to Space, Share Folder, Unpack Folder, Delete Folder | DIFFERENT | popups.inc (zen-panels):50-70; zen-folders.ftl; no tranduil file touches it. Missing: Expand/Collapse, Colour…, New Live Folder Inside…, Move Folder To; Delete Folder means "and its tabs" in Zen, "Unpack" is Search's Delete |
| Space menu (Spaces.swift:2373-2490): the spaces with Ctrl+1-9, New Space…, Switch to Profile ▸, Rename "X"…, Icon ▸, Colour…, Sign-ins ▸, Move Left / Right, Fold / Unfold All Groups, Downloads ▸ (per-space folder), Delete "X"… | Zen's zenWorkspaceMoreActions: Change name, Change icon, Theme, Profile ▸, Manage, Unload, Unload others, Lock ▸, Create, Share | DIFFERENT | tranduil-spacebar.js:85 opens Zen's menu; popups.inc:14-43. Missing: list of spaces, Move Left/Right, fold groups, per-space downloads folder, Search's words |
| Bookmarks bar menu and bookmark menus (BookmarksBar.swift, BookmarkActions) | yes | HAVE | actions.md:205-217 |
| Bookmarks in the sidebar rows: Rename, New Folder Inside, Move to | Open in New Tab, Edit…, Remove | DIFFERENT (known) | gaps:434-437 |
| Downloads row: Copy Address (Recall.swift:727, 828) | Firefox's about:downloads menu (Copy Download Link) | HAVE | |
| Address field menu | Firefox's with Paste and Go | HAVE | actions.md:226 |

## 7. Address-bar commands (S/AddressCommands.swift) vs Zen's quick actions (zen/urlbar/ZenUBActionsProvider.sys.mjs, ZenUBGlobalActions.sys.mjs, on by default via zen.urlbar.suggestions.quick-actions)

| Search command | Tranduil | Status | Evidence |
|---|---|---|---|
| "settings", "preferences" (44) | Zen "Settings" | HAVE | ZenUBGlobalActions.sys.mjs:104-105; "preferences" not a word |
| "new tab" (45) | none | MISSING | no Zen action |
| "new private tab", "private tab" (47) | Zen "Open Private Window" | DIFFERENT | :109-110 |
| "new space" (48) | Zen "New Space" | HAVE | :69-70 |
| "bookmarks" (49) | Zen "Open Library" only | MISSING | :48-49 opens Zen's library, not Show Bookmarks |
| "history" (50) | none | MISSING | |
| "downloads" (51) | none | MISSING | |
| "passwords" (52) | none | MISSING | |
| "toggle sidebar", "sidebar" (53) | Zen "Toggle Compact Mode" | DIFFERENT | :38-39; Zen's name, not Search's |
| Whole word runs on Return; part of a word only offered (135-142) | Zen's heuristic prioritised match | DIFFERENT | ZenUBActionsProvider.sys.mjs:151, 408-427 |
| Near matches (prefix, abbreviation, one typo) from 3 letters (146-160) | Zen's fuzzy score from 3 letters | HAVE | ZenUBActionsProvider.sys.mjs:24-30, 167-170 |
| Every menu command by the words of its name, with its key, only where the menu has it enabled (204-227) | Zen's own ~45 actions in Zen's words (Compact Mode, Essentials, Boost, Little Window, Theme Picker, Tabs on right…) | DIFFERENT | zen-command-palette.ftl:5-47. Most of Search's menu (Reading Mode, Float Video, Hide Elements, Darken, Copy Clean Link, Split, Downloads, Archived Tabs…) not reachable, and Zen's names (Compact Mode, Essentials, Boost) show where Search's words should |
| Extra words: "reader view", "mute", "pip", "devtools", "bookmark", "zapper", "boost css", "discard suspend" (182-188) | none | MISSING | |
| Settings pages by name, "Appearance Settings" (225-226) | none | MISSING | |
| Extension buttons, "Open Bitwarden" (124-140) | Zen's extension actions ("Extension", "Open") | HAVE | zen-command-palette.ftl:45-46 |
| Keyword searches ("yt cats") | Firefox keywords | HAVE | settings.md:96 |
| Switch on/off (Settings › Spaces & Pins › Address bar commands) | zen.urlbar.suggestions.quick-actions, not in Tranduil's Settings | DIFFERENT | |

## Counts

Counted over the rows above (a row with several items counts once).

| Status | Keys | Menu bar | Tab menu | Column | Page | Other | Address | Total |
|---|---|---|---|---|---|---|---|---|
| HAVE | 58 | 49 | 14 | 6 | 12 | 6 | 5 | 150 |
| DIFFERENT | 8 | 5 | 9 | 1 | 2 | 3 | 5 | 33 |
| MISSING | 17 | 21 | 11 | 1 | 5 | 1 | 7 | 63 |
| MAC-ONLY | 0 | 5 | 0 | 0 | 0 | 0 | 0 | 5 |
| NOT-POSSIBLE-ON-GECKO | 0 | 1 | 0 | 0 | 0 | 0 | 0 | 1 |

Of the 63 MISSING, 27 are on actions.md:98-103's known "left out" list; 36 are new here.
