# Search settings vs Tranduil (audit 19 Dec 2026)

Search: `E:\tw\search-latest\Sources\Search\SettingsIndex.swift`, all 281 `items` entries. Tranduil: `zen\settings\tranduil-settings.mjs` (line numbers are that file's unless named), `scripts\zapply.py`, `zen\*.js`, Zen prefs in `E:\tw\zen\prefs`. Earlier decisions from `docs\search-map\settings.md` and `gaps-2026-12-18.md` kept.

Flags: adv = under Advanced; find-only = only the find field shows it; note = Search says it is always there (no control); "in X" = a line inside row X; "needs X" = shown only while X is on. GROUP = a wide row that only holds other lines (not counted as a setting). PARTIAL "no switch" = the behaviour is there but fixed one way.

Counts: HAVE 97, MISSING 73, PARTIAL 46, MAC-ONLY 28, GROUP 18, UNSURE 17, NOT-POSSIBLE-ON-GECKO 2


## general

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| general.default | Open links from other apps | browser | Make Search the browser Mail, Slack and the rest send links to |  | **HAVE** | settings/tranduil-settings.mjs:260 Make default |
| mail.webmail | Email links open in | browser | Write in Gmail or another webmail, in a tab, instead of your mail app |  | **PARTIAL** | No Tranduil row or webmail list. Firefox can hand mailto: to a web handler a site registered, only through Firefox's own Applications list (Every setting) |
| mail.default | Make Search open email links | browser | So links from other apps open your webmail too | needs mail.webmail | **MAC-ONLY** | settings.md "Mac only": default mail buttons, Windows has its own Default apps; also needs mail.webmail |
| general.import | Bring things over | browser | Bookmarks, history, passwords and extensions from another browser |  | **HAVE** | settings/tranduil-settings.mjs:267 Firefox migration wizard (bookmarks, history, passwords). Extensions from Chrome: NOT-POSSIBLE-ON-GECKO |
| general.exportSpaces | Export spaces | browser | Every space, its pins, folders and open tabs, to a file | find-only | **MISSING** | No export of spaces/pins/folders. actions.md:98 lists Export Spaces as left out |
| general.exportBookmarks | Export bookmarks | browser | A profile's bookmarks, to a file any browser imports | find-only | **HAVE** | tranduil-menu.js:45,213 File › Export Bookmarks… (Replace Bookmarks import not checked) |
| icloud | Sync with iCloud | devices | Keeps tabs, pins, spaces and bookmarks the same on your iPhone and other Macs |  | **MAC-ONLY** | iCloud/CloudKit; settings.md and gaps doc. Folder sync is the Windows stand-in |
| icloud.erase | Delete Search's data from iCloud | devices | For every device. What is on each one stays, and sync turns off here | needs icloud | **MAC-ONLY** | iCloud |
| handoff | Handoff to your iPhone and iPad | devices | The page in front comes up in their app switcher, as Safari's does |  | **MAC-ONLY** | Apple Handoff |
| sync | Sync Macs through a folder | devices | Keeps other Macs the same through a folder you choose. Macs only | adv | **HAVE** | settings/tranduil-settings.mjs:302 Sync through a folder (advanced) |
| quit.confirm | Confirm before quitting | browser | Ask before ⌘Q or Quit Search closes the browser | adv | **HAVE** | settings/tranduil-settings.mjs:294 browser.warnOnQuitShortcut (default on, Search off) |
| downloads.folder | Save to | downloads |  |  | **HAVE** | settings/tranduil-settings.mjs:277 Save to |
| downloads.ask | Ask where to save each file | downloads | A save sheet for every download | in downloads.folder | **HAVE** | settings/tranduil-settings.mjs:286 |
| downloads.rememberFolder | Remember the last download folder | downloads | Start each save sheet in the folder you last chose in this space | in downloads.folder | **PARTIAL** | Firefox always starts the save dialog in the last folder (browser.download.lastDir); no switch, not per space |
| downloads.extras | Downloads and local files | downloads | Downloads button, screenshots and Markdown previews | adv | **GROUP** | Row that holds the lines marked "in downloads.extras" |
| markdown.local | Preview Markdown files | downloads | Read Markdown links and edit local .md and .markdown files | adv, in downloads.extras | **PARTIAL** | Markdown preview and edit done (tranduil-markdown.js, gaps z6/md-edit) but always on: no switch |
| downloads.button | Always show the downloads button | downloads | Off, it shows only while a file comes in | adv, in downloads.extras | **HAVE** | settings/tranduil-settings.mjs:295 |
| downloads.screenshots | Show screenshots in Downloads | downloads | Screenshots you take with ⇧⌘3, ⇧⌘4 or ⇧⌘5 appear in the list, ready to drag onto a page | adv, in downloads.extras | **MISSING** | Screenshots not listed in Downloads. Windows stand-in possible (Pictures\Screenshots from Win+Shift+S) |
| downloads.icons | Icons for a download's buttons | downloads | Show in Finder, Resume and Remove as a folder, ▶ and a red ✕ | adv, in downloads.extras | **MISSING** | No icon-button style choice for download rows |
| downloads.speed | Show download speed | downloads | Show KB/s or MB/s beside each download's progress | adv, in downloads.extras | **PARTIAL** | Firefox's download list shows speed while downloading; no switch (Search off by default) |
| downloads.twice | Warn before downloading a file again | downloads | Ask first when a file is already in Downloads | adv, in downloads.extras | **MISSING** | No warning before downloading a file already in Downloads |
| downloads.open | Open Downloads | downloads | From its button, ⇧⌘J and History › Downloads | adv | **HAVE** | settings/tranduil-settings.mjs:288 In a tab / Floating / Side panel |

## appearance

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| look | Appearance | theme | Light, dark, or whatever the Mac is doing. Pages follow it too |  | **HAVE** | settings/tranduil-settings.mjs:320 Light/Dark/Auto (zen.view.window.scheme) |
| pages.dusk | Darken pages that stay light | theme | Pages with no dark look of their own are darkened too | needs look | **HAVE** | settings/tranduil-settings.mjs:370 |
| inspector.colors | Web Inspector | theme | Colours like Chrome's, and dark even when Search is light | adv | **GROUP** | Row that holds the lines marked "in inspector.colors" |
| inspector.chrome | Chrome's colors in the Web Inspector | theme | A flat tab strip, and DevTools' colors for the row and the code | adv, in inspector.colors | **MAC-ONLY** | WebKit Web Inspector colours; settings.md "not carried over". Firefox DevTools has its own theme |
| inspector.dark | Keep the Web Inspector dark | theme | The tools stay dark while Search is light | adv, in inspector.colors | **MAC-ONLY** | Same: WebKit Inspector. Firefox DevTools can be dark from its own settings |
| tabs.layout | Tabs | window | Across the top of the window, down a side as a column, or as icons only |  | **HAVE** | settings/tranduil-settings.mjs:330 Left/Right/Top/Icons only |
| sidebar.icons.crossMiddle | Close button in the middle of the icon | window | Icons only: the tab you're on shows a big × as soon as the pointer is over it | in tabs.layout | **MISSING** | No code found (grep crossMiddle / close in icon middle) |
| sidebar.hides | Hide the column until the pointer reaches the edge | window | The page takes the whole window; ⌘S keeps the tabs out | needs tabs.layout | **HAVE** | settings/tranduil-settings.mjs:351 Zen compact mode |
| window.column | The column | window | How it folds and slides, its buttons, and the card in full screen | adv | **GROUP** | Row that holds the lines marked "in window.column" |
| sidebar.slides | Slide the column in and out | window | A gentler slide when ⌘S or the window's edge brings the column out or puts it away | adv, in window.column | **PARTIAL** | Zen always animates compact mode (zen.view.compact.animate-sidebar=true); no switch, not Search's gentler slide |
| sidebar.foldIcons | ⌘S makes the column icons only | window | The tabs stay in sight as a narrow column of icons; ⌘S again brings the titles back | adv, in window.column | **MISSING** | Ctrl+S hides the column (compact); no option to fold to icons |
| sidebar.icons.pills | Opened icons as one pill per tab | window | Tile and title together as one pill, with the tab's close and speaker at its end | adv, in window.column | **MISSING** | Not found |
| sidebar.foldStays | Only ⌘S brings the folded column back | window | The pointer at the window's edge leaves a column folded with ⌘S folded | adv, in window.column | **PARTIAL** | Zen pref zen.view.compact.show-sidebar-and-toolbar-on-hover could do it; no Tranduil row |
| fold.saysOpenedBehind | Say when a link opens behind the folded column | window | "Opened in a new tab" at the window's foot; click it to go to the tab | adv, in window.column | **PARTIAL** | Zen's background-tab toast in compact mode (zen.view.compact.show-background-tab-toast=true); no switch, not Search's click-to-go note (UNSURE on match) |
| fold.loadingLine | Loading line along the page's top | window | A thin line shows how far a page has loaded |  | **PARTIAL** | Zen's loading bar is on (zen.view.enable-loading-indicator=true; Search default off); no switch |
| layout.cards | The page as a card | window | A little room around the page, with rounded corners | needs tabs.layout | **HAVE** | settings/tranduil-settings.mjs:361 |
| layout.cardsFullScreen | Keep the card in full screen | window | Off, the page goes edge to edge when the window fills the screen | adv, in window.column | **PARTIAL** | Zen pref zen.view.borderless-fullscreen (true = edge to edge, Search's default); no switch |
| sidebar.floating | Float the hidden column as a card | window | Rounded floating sidebar when folded or hidden in edge to edge mode | adv, in window.column | **UNSURE** | Zen compact mode floats the column; not checked whether it is a rounded card, no switch |
| window.squareFolded | Square window corners with the column folded away | window | ⌘S takes the window's rounded corners with the column, and gives them back with it | adv, in window.column | **MISSING** | No square-corner option. Windows 11 corners settable via DWM, so not strictly Mac-only |
| window.lightsFullScreen | Window buttons beside the tabs in full screen | window | Close and leave full screen without the pointer going to the top | adv, in window.column | **MISSING** | No window buttons beside tabs in full screen (interactions.md: needs a Windows stand-in) |
| window.menuBarOver | Menu bar over the page in full screen | window | The page stays still as the menu bar comes down, rather than moving down with it | adv, in window.column | **MAC-ONLY** | macOS menu bar; settings.md |
| window.top | Tabs across the top | window | Back, forward and reload on the left, and a shorter tab bar | adv | **GROUP** | Row that holds the lines marked "in window.top" |
| toolbar.left | Back, forward and reload on the left | window | Beside the window's buttons, before the tabs | adv, in window.top | **HAVE** | settings/tranduil-settings.mjs:410 |
| tabs.compact | Shorter tab bar | window | Only a few points above and below the tabs, for more of the page | adv, in window.top | **HAVE** | settings/tranduil-settings.mjs:411 |
| address.shown | Always show the address bar | window | The page's full URL, always in sight to type in |  | **MISSING** | Tranduil forces the floating field (zapply.py zen.urlbar.behavior "float"); no always-shown address bar option, though Zen can draw one |
| address.floatingOnCommand | ⌘L opens the floating address field | window | Click the address bar to type in it | in address.shown | **MISSING** | Needs address.shown |
| address.floatingOnClick | A click on the address bar opens the floating field | window | The whole address over the page to type in, as Arc's | in address.shown | **MISSING** | Needs address.shown |
| address.siteOnly | Show only the site in the address bar | window | searchbrowser.app, with a link before it that copies the whole address | in address.shown | **MISSING** | Needs address.shown |
| address.paneToolbars | A toolbar on each page in Split View | window | With the address bar above the page: back, forward, reload and the address over each page | in address.shown | **MISSING** | Needs address.shown; no per-pane toolbar in split |
| address.width | Address width | window | Before the tabs across the top | adv, needs address.shown | **MISSING** | Needs address.shown |
| address.place | Address bar position | window | With the tabs down a side | adv, needs address.shown | **MISSING** | Needs address.shown |
| scrollbars.fade | Fade scroll bars when scrolling stops | window | Thin bars over the page that come up only as it scrolls, even with a mouse | adv | **MISSING** | No row; Gecko has overlay scrollbars (ui.useOverlayScrollbars), so doable |
| window.glass | Glass | window | You see what is behind the window, blurred, through the tabs and the frame |  | **HAVE** | settings/tranduil-settings.mjs:377 widget.windows.mica + acrylic backdrop |
| window.glass.pages | Pages on the glass | window | Pages leave out the ground they draw under themselves | in window.glass | **MISSING** | Pages always draw their own ground |
| window.glass.style | Glass style | window | Frosted, or the Mac's Liquid Glass | needs window.glass | **MAC-ONLY** | Liquid Glass (settings.md). Mica vs acrylic could stand in; Tranduil fixes acrylic |
| window.glass.clear | Transparency | window | From the space's colour on the glass to clear glass | needs window.glass | **MISSING** | No transparency slider |
| window.glass.grain | Grain | window | A fine speckle over the glass | adv, needs window.glass | **PARTIAL** | Zen has grain but Tranduil hides it (tranduil-look.css:77); no slider |
| tabs.liquid | Liquid Glass tab | tablook | The tab you're on sits under a pane of glass that slides to the next tab | adv | **MAC-ONLY** | Liquid Glass |
| tabs.liquid.pins | Glass on pinned squares | tablook | The pinned square you're on sits under the glass too | adv, in tabs.liquid | **MAC-ONLY** | Liquid Glass |
| sidebar.roomy | Roomier tabs | tablook | Taller rows, larger titles and bigger pinned squares in the column | needs tabs.layout | **MISSING** | Not found |
| sidebar.roomy.squares | Bigger pinned squares | tablook | The pinned squares grow with the rows; off, they keep their usual size | in sidebar.roomy | **MISSING** | Needs sidebar.roomy |
| pins.corner | Pinned square corners | tablook | From sharp, boxy corners to round ones | in sidebar.roomy | **MISSING** | No pinned-square corner slider |
| pins.size | Pinned square size | tablook | As many to a row as fit, or fewer and wider | in sidebar.roomy | **MISSING** | No pinned-square size control |
| sidebar.doorsUp | Buttons at the top | tablook | Bookmarks, extensions and downloads beside back, forward and reload, when they fit | adv, in window.column | **MISSING** | Not found |
| sidebar.evenHelm | Space out back, forward and reload | tablook | In their own row under the window's buttons in a narrow sidebar, each in an equal share | adv, in window.column | **MISSING** | Not found |
| sidebar.still | Move the window by its top only | window | The empty sidebar under the tabs no longer drags the window | adv, in window.column | **MISSING** | Not found (UNSURE whether empty column drags the window today) |
| sidebar.arc | Arc-style sidebar | window | Airier pinned squares, the tab you're on as a raised card, guides in pin folders | adv, in window.column | **MISSING** | Not found |
| extensions.atAddress | Extensions at the address | tablook | Pinned extensions beside the address when they fit, in rows under it when they don't | adv, in window.column | **MISSING** | No address bar to sit beside |
| buttons.shown | Buttons | tablook | Untick any you reach with the keys: the tabs get the room | adv | **GROUP** | Row that holds the lines marked "in buttons.shown" |
| helm.shown | Back, forward and reload | tablook | Untick any you reach with the keys: the tabs get the room | adv, in buttons.shown | **HAVE** | settings/tranduil-settings.mjs:406-408 three switches |
| foot.shown | Buttons under the column | tablook | Untick New tab, extensions, bookmarks or your profile to hide its button | adv, in buttons.shown | **MISSING** | No way to hide New tab / extensions / bookmarks / profile buttons under the column |
| sidebar.foldButton | Sidebar button | tablook | Beside the window's buttons, to hide the sidebar as ⌘S does | adv, in window.column | **HAVE** | settings/tranduil-settings.mjs:403 |
| sidebar.narrowIcons | Narrow to icons | tablook | Pull the sidebar past its narrowest and it turns into a strip of site icons | adv, in window.column | **HAVE** | settings/tranduil-settings.mjs:401 |
| sidebar.narrowIcons.helm | Back, forward and reload in the strip | tablook | One above the other under the window's buttons, as with icons only | adv, in window.column | **MISSING** | Not found |
| sidebar.player | What's playing in other tabs | tablook | At the foot of the sidebar, to pause it, play it again or go to it | find-only, note | **HAVE** | tranduil-player.js (note row) |
| glyph | Tabs show | tablook | A letter or the site's icon | adv | **PARTIAL** | tranduil-pins.js draws a letter only when there is no icon; no Letters / Site icons choice |
| tabs.highContrast | High contrast text | tablook | Tab titles in black or white, instead of soft grey |  | **HAVE** | settings/tranduil-settings.mjs:378 |
| tabs.pinCounts | Show counts on pins | tablook | A pinned page's unread count, as a badge on its icon | find-only, note | **HAVE** | settings/tranduil-settings.mjs:661, tranduil-unread.js |
| bookmarks.bar | Show the bookmarks bar | tablook | Your bookmarks in a row above the page |  | **HAVE** | settings/tranduil-settings.mjs:380 |
| bookmarks.side | Show the bookmarks bar in the sidebar | tablook | At the top of the sidebar in every space, its folders opening inline | needs bookmarks.bar | **HAVE** | settings/tranduil-settings.mjs:394 |
| bookmarks.extras | Bookmarks bar | tablook | Icons only, or only on new tabs | adv | **GROUP** | Row that holds the lines marked "in bookmarks.extras" |
| bookmarks.iconsOnly | Show icons only on the bookmarks bar | tablook | Each bookmark as its site's icon, its name on hover | adv, in bookmarks.extras | **HAVE** | settings/tranduil-settings.mjs:413 |
| bookmarks.newTabOnly | Show the bookmarks bar only on new tabs | tablook | Hidden while a page is open, as Chrome and Edge can | adv, in bookmarks.extras | **HAVE** | settings/tranduil-settings.mjs:380 "On new tabs" choice |
| motion.light | Save power in Low Power Mode | motion | Less animation when the Mac saves power or runs hot; idle tabs sleep sooner | find-only, note | **MAC-ONLY** | Low Power Mode; settings.md |
| motion.extras | Motion | motion | Fewer animations, download arcs, or snappier space switches | adv | **GROUP** | Row that holds the lines marked "in motion.extras" |
| motion.downloads | Animate downloads | motion | A new download arcs into the downloads button, and a check shows when it's in | adv, in motion.extras | **PARTIAL** | Off as Search's default (zapply.py zen.downloads.download-animation False); no switch to turn Search's arc on |
| motion.snappySpaces | Snappier space switches | motion | Quicker spring when changing spaces by click or key; swipes stay as they are | adv, in motion.extras | **MISSING** | Not found |
| motion.instant | Reduce animations | motion | Switching tabs, spaces and panels happens at once, without sliding or fading | adv, in motion.extras | **HAVE** | settings/tranduil-settings.mjs:414 ui.prefersReducedMotion |
| note.split | Split View | window | Always there: ⌥-click a tab, drag a tab onto a page, or press ⌥⌘N | find-only, note | **HAVE** | Zen split view, tranduil-split.js |

## themes

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| home.theme | Home background | themes | Paint the blank tab: a colour, a gradient or your own picture |  | **HAVE** | settings/tranduil-settings.mjs:431-453 Themes (off/solid/gradient/picture, intensity, field, behind tabs) |

## tabs

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| tabs.newPlace | New tab position | newtabs | Where a link or ⌘T's new tab goes in the row |  | **PARTIAL** | settings/tranduil-settings.mjs:468 After current / Bottom; no "Top" |
| tabs.privateWindow | Open private tabs in a separate window | newtabs | ⇧⌘N and Open in Private Tab use one private window for each profile | in tabs.newPlace | **HAVE** | Fixed on (tranduil-private.js, gaps z6/private-tabs). Off state (private tab among regular) NOT-POSSIBLE-ON-GECKO |
| tabs.newPrivate | New tabs are private | newtabs | ⌘T, the + button and ⌘N open a private tab | in tabs.newPlace | **MISSING** | No "new tabs are private" |
| tabs.newEveryTime | ⌘T always opens another tab | newtabs | Even with an empty new tab open, as in Safari | in tabs.newPlace | **UNSURE** | No switch; whether Ctrl+T reuses an empty new tab not checked |
| tabs.newAfterCurrent | ⌘T opens after current too | newtabs | ⌘T's new tab goes right after the tab you're on, as a ⌘-clicked link does | in tabs.newPlace | **PARTIAL** | settings/tranduil-settings.mjs:468 one pref (browser.tabs.insertAfterCurrent) moves Ctrl+T and links together; no separate switch |
| tabs.groupCommandLinks | Group ⌘-clicked links | newtabs | Keep links you ⌘-click in a tab group with the page they came from | in tabs.newPlace | **MISSING** | Not found |
| tabs.frontBeside | Links opened in front go beside their page | newtabs | A link that opens a new tab lands right after the tab it came from | find-only, note | **HAVE** | Firefox default (browser.tabs.insertRelatedAfterCurrent) |
| tabs.newAfterLast | Leave a new tab when the last tab closes | closing | Otherwise you land on a pinned tab | find-only, note | **PARTIAL** | Zen pref zen.workspaces.open-new-tab-if-last-unpinned-tab-is-closed (false, as Search's off); no row |
| tabs.closeShortcut | What ⌘W closes | closing | By default, grouped tabs are put away: their pages unload and their rows stay | adv | **GROUP** | Row that holds the lines marked "in tabs.closeShortcut" |
| tabs.closeGroupedTabs | ⌘W closes grouped tabs in one press | closing | Off: ⌘W puts the page away and keeps the tab in its group | adv, in tabs.closeShortcut | **MISSING** | Not found |
| tabs.keepWindow | Keep the window when its last tab closes | closing | ⌘W on the last, empty tab leaves it; ⇧⌘W closes the window | adv, in tabs.closeShortcut | **PARTIAL** | settings/tranduil-settings.mjs:296 one Firefox pref (closeWindowWithLastTab) for both cases |
| tabs.closeWindowWithPage | Close the window with its last page | closing | ⌘W on the only page closes the window instead of leaving an empty tab | adv, in tabs.closeShortcut | **HAVE** | settings/tranduil-settings.mjs:296 |
| tabs.closeUnderField | ⌘W closes the tab under the address field | closing | Otherwise it puts the field away first | adv, in tabs.closeShortcut | **MISSING** | Not found |
| tabs.closeGoesBack | Closing a tab goes back to the one before | closing | Otherwise you land on the tab beside it |  | **HAVE** | settings/tranduil-settings.mjs:470 |
| tabs.swipeBackCloses | Swipe back closes a tab a link opened | closing | Back to the tab you were on, as Safari and Arc do | find-only, note | **HAVE** | settings/tranduil-settings.mjs:494 |
| home.grid | Show the Home bookmarks on a new tab | newtabs | The sites of your bookmark folder called Home, under the address field | find-only, note | **MISSING** | No Home bookmarks grid on a new tab |
| home.tiles | Your sites on a new tab | newtabs | Small chips of your sites under the address field; add, edit and move them there |  | **MISSING** | No site chips on a new tab (topsites feed off in zapply.py) |
| tabs.undoReopens | ⌘Z reopens a closed tab | closing | Right after closing it, as ⇧⌘T would; tabs just moved into a folder or group go back too | find-only, note | **HAVE** | settings/tranduil-settings.mjs:489 |
| tabs.switcher | The ⌃Tab switcher | closing | What a quick ⌃Tab goes to, and whether pins are in it | adv | **GROUP** | Row that holds the lines marked "in tabs.switcher" |
| tabs.switcherBehindFirst | ⌃Tab goes to a link opened behind | closing | Otherwise a quick ⌃Tab goes back to the tab you were on before | adv, in tabs.switcher | **MISSING** | Not found |
| tabs.switcherLeavesOutPins | The ⌃Tab switcher leaves out pinned tabs | closing | Otherwise pinned tabs appear alongside regular tabs | adv, in tabs.switcher | **PARTIAL** | Zen pref zen.tabs.ctrl-tab.ignore-essential-tabs (false); no row |
| tabs.keysLeaveOutPins | Pins counted by Next Tab, Previous Tab and ⌘1–9 | closing | Count all pinned tabs, pinned squares only, or no pinned tabs | adv, in tabs.switcher | **MISSING** | tranduil-numbers.js always counts pins; no All / Squares / None choice |
| tabs.numberStays | ⌘1–9 always stay on the tab | closing | A pin's number pressed again stays on the pin, rather than going back | adv, in tabs.switcher | **UNSURE** | No switch; tranduil-numbers.js not checked for go-back-on-repeat |
| tabs.lazy | Load background tabs when you go to them | newtabs | A link opened behind the page waits until you go to its tab | adv | **MISSING** | Firefox loads background tabs at once; no switch |
| tabs.popupWindows | Open sized pop-ups in small windows | newtabs | A site that asks for a small window gets one, not a tab | find-only, note | **HAVE** | Firefox default (browser.link.open_newwindow.restriction) |
| tabs.sleep | Sleep tabs you aren't using | memory | A resting tab lets its page go and comes back where you left it |  | **HAVE** | settings/tranduil-settings.mjs:478 |
| tabs.sleep.selfSaving | Sleep pages that save by themselves, like Google Docs | memory | Docs, Sheets and Slides sleep even with something typed in them | in tabs.sleep | **MISSING** | No Docs/Sheets special case in tranduil-options.js |
| tabs.marks | Tab titles and indicators | tabbar | Sleeping tabs, shortcut numbers, memory on hover, tidy titles and GitHub pull requests | adv | **GROUP** | Row that holds the lines marked "in tabs.marks" |
| tabs.sleep.dim | Dim sleeping tabs | memory | A resting tab's title and icon fade until you go to it | adv, in tabs.marks | **MISSING** | No fade on sleeping tabs (browser.tabs.fadeOutUnloadedTabs not set, no CSS) |
| tabs.sleep.dimWaitingPins | Dim pins not opened since launch | memory | A pin holding no page yet fades until you open it | adv, in tabs.marks | **MISSING** | Not found |
| tabs.keepAwakeRing | Ring kept-awake tabs in their icon's colours | tabbar | A ring in the favicon's colours on a tab kept awake, while it holds its page | adv, in tabs.marks | **MISSING** | Keep awake exists (tranduil-options.js:11) but no ring |
| pins.colours | Pinned squares in colour | memory | Sleeping squares don't dim; the one you're on has a border in its icon's colours | adv, in tabs.marks | **MISSING** | Not found |
| tabs.memory | Show tab memory on hover | memory | The memory the page's WebKit process uses, in place of the tab's title | adv, in tabs.marks | **MISSING** | No memory on hover |
| tabs.close.after | Close tabs you leave alone | memory | Pinned, named and grouped tabs stay. ⇧⌘T brings one back |  | **HAVE** | settings/tranduil-settings.mjs:481 |
| tabs.shortcuts | Show tab numbers while ⌘ is held | tabbar | Which tab each ⌘1–9 selects; with a button per space, ⌃ numbers the spaces | adv, in tabs.marks | **HAVE** | settings/tranduil-settings.mjs:499 |
| tabs.groupColourBelow | Show group colour below the last tab | tabbar | In the sidebar, leave as much colour below the last tab as beside it | adv, in tabs.marks | **MISSING** | Not found |
| tabs.pullRequestStatus | Show GitHub pull request status on tabs | tabbar | An icon beside the title for open, draft, merged or closed pull requests | adv, in tabs.marks | **MISSING** | Not found |
| tabs.address | Show the address on the tab you're on | tabbar | Its site in place of its title; the title comes back under the pointer |  | **MISSING** | No site-for-title on the selected tab (Search default on). UNSURE if Zen's show-domain-only-in-sidebar relates |
| tabs.click | Clicks on and beside the tabs | tabbar | Rename tabs, copy selected addresses, or zoom from beside the tabs | adv | **GROUP** | Row that holds the lines marked "in tabs.click" |
| tabs.copySelectedAddresses | Copy selected tab addresses | tabbar | Copy Address puts each selected tab's URL on its own line | adv, in tabs.click | **PARTIAL** | tranduil-tabmenu.js:119 Copy Address always copies every selected tab; no switch |
| tabs.clickKeepsName | Clicking the tab you're on keeps its name | tabbar | Its address is edited in the address bar above, or with ⌘L | adv, in tabs.click | **PARTIAL** | Clicking the current tab never edits its address in Tranduil (fixed = Search on); no switch |
| tabs.clickRenames | Double click to rename | tabbar | A double-click on a tab opens its name to type over | adv, in tabs.click | **PARTIAL** | Zen pref zen.tabs.rename-tabs (true) does double-click rename; no row |
| tabs.doubleClickTitleBar | Double-click beside the tabs acts as the title bar | tabbar | Zoom, minimise or nothing, as macOS says, instead of a new tab | adv, in tabs.click | **PARTIAL** | Fixed: double-click on empty strip maximizes, as Windows (actions.md); no choice |
| tabs.clearKeepsFront | Clear keeps the tab you're on | tabbar | The first click keeps the tab on screen and any tabs you've picked | adv, in tabs.click | **MISSING** | Zen's Clear button hidden (zapply.py show-clear-tabs-button False); no Clear |
| tabs.tidy | Tidy tab titles | tabbar | Apple Intelligence shortens long page titles to what the page is about | adv, in tabs.marks | **MAC-ONLY** | Apple Intelligence |
| tabs.mirror | Same tabs in every window | tabwindows | Every window shows the same open tabs in a space | adv | **UNSURE** | Zen syncs windows (it has cmd_zenNewNavigatorUnsynced); no Tranduil row; default and match not checked |
| tabs.livePages | Move the page to the window you're using | tabwindows | One live page for each tab, as in Arc, not one in each window | adv, in tabs.mirror | **UNSURE** | Depends on Zen window sync; not checked |
| tabs.outPinless | Tabs dragged out open in a window without pins | tabwindows | A clean window with only its own open tabs, as in Arc | adv, in tabs.mirror | **UNSURE** | Not checked |
| note.groups | Tab groups | newtabs | Always there: right-click a tab › Move to Group › New Group | find-only, note | **HAVE** | tranduil-groups.js |
| note.awake | Keep selected sites awake | memory | Always there: Keep This Site Awake, on the site's card | find-only, note | **HAVE** | tranduil-options.js:11 awakeSites, tab menu |

## browsing

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| search.engine | Search with | search | Where words that aren't an address go |  | **PARTIAL** | settings/tranduil-settings.mjs:514 Firefox's engines only; no Custom template/suggest URL in the row (Firefox's own page has Add) |
| search.shift | Shift-Return searches with | search | Off: Shift-Return does what Return does | adv | **MISSING** | Shift is used for Ctrl+Shift+Return (tranduil-field.js:106); no second engine |
| search.suggest | Suggestions from your search engine | search | What you type goes to your search engine, which suggests searches |  | **HAVE** | settings/tranduil-settings.mjs:536 |
| field.top | Return takes the top suggestion | search | Return goes to the place on top of the list, not a search for what you typed | adv | **PARTIAL** | settings/tranduil-settings.mjs:587 address autofill; no top-suggestion switch |
| search.keywords | Site shortcuts | search | A word before your search sends it to that site: "yt cats" |  | **PARTIAL** | Firefox engine aliases and bookmark keywords exist, only in Firefox's own pages |
| links.little | Open links from other apps in | links | A quick look, or a tab in Search |  | **HAVE** | settings/tranduil-settings.mjs:538 |
| links.little.tabs | Go to a tab that has the page | links | A link from another app switches to that tab instead of opening the page again | in links.little | **MISSING** | Not found |
| reader.follows | Reading mode follows light and dark | reading | In a dark window the article is light on dark | find-only, note | **UNSURE** | Firefox Reader View has its own theme choice; not checked that it follows the window |
| float.style | The floating video | video | Search's own window, or macOS's picture in picture |  | **MAC-ONLY** | macOS picture in picture; Tranduil has Firefox's PiP window only |
| float.own | Float the video on its own | video | A playing video comes out when you leave its tab, or Search |  | **PARTIAL** | settings/tranduil-settings.mjs:551 Never / Switching tabs; no "Tabs or apps" (Firefox lacks it) |
| float.minimize | Minimize the floating video | video | A button tucks the floating video small. The same button brings it back | find-only, note | **MISSING** | Firefox's PiP has no minimize |
| meet.pip | Google Meet's own mini window | video | Leave a Meet call's tab and the call comes along in a small window, with Meet's buttons | find-only, note | **NOT-POSSIBLE-ON-GECKO** | Needs Document Picture-in-Picture, not shipped in Gecko (UNSURE on nightly) |
| media.click | Auto-play | video | Whether videos start by themselves, and with their sound |  | **HAVE** | settings/tranduil-settings.mjs:557 |
| video.keys | Space and arrow keys control videos | video | Space plays or pauses a clicked video, and ← → skip five seconds, as in Chrome | find-only, note | **HAVE** | Firefox's own video controls (Space, arrows) when the video has focus |
| fullscreen.extras | Full screen | video | A separate desktop for the video, full screen in this window, or Esc twice | adv | **GROUP** | Row that holds the lines marked "in fullscreen.extras" |
| fullscreen.keepsWindow | Keep browsing on a separate desktop | video | The video's own full-screen desktop; this window stays here with your tabs | adv, in fullscreen.extras | **MAC-ONLY** | macOS full-screen desktop (Spaces) |
| fullscreen.escapeTwice | Press Esc twice to leave full screen | video | The first press shows a reminder, as in Arc | adv, in fullscreen.extras | **MISSING** | Not found |
| translate.target | Translation language | pages | Pages are translated on this Mac |  | **PARTIAL** | settings/tranduil-settings.mjs:563 on/off only; target language only in Firefox's own settings |
| pageZoom | Page zoom | pages | Where every site starts. ⌘+ and ⌘− are kept for each site |  | **HAVE** | settings/tranduil-settings.mjs:565 (10% steps, Search 5%) |
| pages.capture | Capture pages | pages | Capture… in the View menu copies an area, a part or the whole page | find-only, note | **HAVE** | tranduil-menu.js:282 View › Capture… |
| pages.extras | Capture, Hide Elements, page scripts and Find | pages | Copy captures only, move or resize hidden things, run your own scripts, center matches | adv | **GROUP** | Row that holds the lines marked "in pages.extras" |
| pages.capture.copyOnly | Copy captures only | pages | The picture is copied, and no file is saved in Downloads | adv, in pages.extras | **PARTIAL** | Firefox Screenshots offers Copy or Download each time; no copy-only switch |
| hiding.shapes | Move and resize with Hide Elements | pages | Drag what is outlined to move it, its right or bottom edge to resize it | adv, in pages.extras | **HAVE** | settings/tranduil-settings.mjs:589 |
| sites.scripts | Run your own page scripts | pages | JavaScript files in your Scripts folder that declare where to run | adv, in pages.extras | **MISSING** | No user-script folder |
| find.center | Center matches when finding | pages | ⌘F scrolls off-screen matches to the middle and marks the current one in a yellow bubble | adv, in pages.extras | **PARTIAL** | Match colours done (zapply.py ui.textHighlight*); no centring of matches, no switch |
| sites.styles | Your own style for a site | pages | Change how a site looks with rules of your own: View › Edit Site Style… | find-only | **HAVE** | tranduil-menu.js:285 Edit Site Style… (Zen Boosts), settings/tranduil-settings.mjs:559 |
| pages.120 | Pages at 120 Hz | pages | Smoother scrolling on screens that can. On power spares the battery | adv | **MAC-ONLY** | 120 Hz ProMotion; settings.md |
| autocorrect | Correct spelling as you type | pages | Now in Edit › Spelling and Grammar, as in Safari | find-only | **PARTIAL** | Firefox spell check underlines; no auto-correct |
| inlinePredictions | Show inline predictions | pages | The rest of the word in grey as you type; in Edit › Spelling and Grammar | find-only | **MAC-ONLY** | macOS inline predictions |
| note.panel | Websites in the side panel | links | Always there: View › Side Panel, or right-click a tab | find-only, note | **HAVE** | settings/tranduil-settings.mjs:298, tranduil-sidepanel.js |
| note.translate | Translate pages on this Mac | pages | Always there: right-click a page › Translate Page | find-only, note | **HAVE** | Firefox translations, page menu |
| note.sitesearch | Search a site from the address field | search | Always there: type red, then Tab, and search Reddit | find-only, note | **HAVE** | Firefox tab-to-search (gaps doc) |
| note.links | Show where links go | links | Always there: a link's address at the bottom of the page | find-only, note | **HAVE** | Firefox status panel |
| note.flick | Flick the floating video to a corner | video | Always there: two fingers send it to the corner they point at | find-only, note | **MISSING** | Firefox PiP drags but has no flick to corner |

## spaces

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| arc.setup | Set Up Like Arc | arc | Tabs on the left, spaces, pinned rows, and Arc's habits, like closing tabs after 12 hours |  | **HAVE** | settings/tranduil-settings.mjs:602 |
| arc.import | Bring Arc's spaces and pins over | arc | Your spaces, pinned tabs and folders, read from Arc on this Mac |  | **HAVE** | settings/tranduil-settings.mjs:623 |
| spaces | Spaces | spaces | Separate sets of tabs, switched with ⌃1–⌃9 or a swipe |  | **HAVE** | settings/tranduil-settings.mjs:634 |
| spaces.extras | More for spaces | spaces | ⌘1–⌘9, a button per space, asking where links go, and the same tab across spaces | adv | **GROUP** | Row that holds the lines marked "in spaces.extras" |
| spaces.commandNumbers | ⌘1–⌘9 switch spaces | spaces | Tabs move to ⌃1–⌃9, as in Arc | adv, in spaces.extras | **MISSING** | Not found |
| spaces.buttons | One button per space | spaces | Every space beside the bookmarks, one click away | adv, in spaces.extras | **HAVE** | settings/tranduil-settings.mjs:650 |
| spaces.dots | Other spaces as dots | spaces | The space you're in keeps its icon | adv, in spaces.extras | **HAVE** | settings/tranduil-settings.mjs:653 |
| spaces.plus | A + after the last space | spaces | Makes a new space, as New Space… in the space's menu does | adv, in spaces.extras | **HAVE** | settings/tranduil-settings.mjs:656 |
| spaces.heading | Space name above the tabs | spaces | The space's icon and name, as Arc shows it | adv, in spaces.extras | **PARTIAL** | Zen's space name indicator exists but is hidden (tranduil-look.css:1388); no switch |
| spaces.wrap | Wrap spaces at the ends | spaces | Past the last space comes the first, and before the first the last | adv, in spaces.extras | **PARTIAL** | Zen pref zen.workspaces.wrap-around-navigation, fixed False in zapply.py; no row |
| spaces.spread | Every space side by side | spaces | A button at the foot that lays every space's tabs out at once | adv, in spaces.extras | **MISSING** | Not found |
| spaces.spreadPages | Search's own pages beside the spaces | spaces | Bookmarks, Downloads, Settings, History and Archive in the panels' place | adv, in spaces.extras | **MISSING** | Needs spaces.spread |
| profiles | Profiles | spaces | Spaces with their own sign-ins, history and bookmarks |  | **HAVE** | settings/tranduil-settings.mjs:617,620 |
| profiles.extensions | Separate extensions by profile | spaces | Each profile has its own extensions and their data after you restart Search | in profiles | **PARTIAL** | Firefox profiles always separate extensions; no shared option (gaps: profiles don't share) |
| profiles.oneWindow | Profiles in one window | spaces | Every profile's spaces in one window, switched in place | adv, needs profiles | **NOT-POSSIBLE-ON-GECKO** | Firefox profiles run as separate processes with their own windows |
| spaces.links | Send links to a space | spaces | Links to sites you choose open in their space, with its sign-ins | needs spaces | **PARTIAL** | Zen space routing (ZenSpaceRoutingManager: rules, Library section, tab menu) does it; no Tranduil Settings row |
| links.ask | Ask which space for links from other apps | spaces | Choose the space a link from another app opens in, before it loads | adv, in spaces.extras | **MISSING** | Not found (Zen routing has no ask) |
| pins.sameTab | Use the same tab across spaces | spaces | A pin kept in every space keeps its page in spaces that share sign-ins | adv, in spaces.extras | **UNSURE** | Zen essentials are one tab across spaces; no switch; match not checked |
| pins.keep | Pins keep their site | pins | Links elsewhere open over the pin, and ⌘W takes it back home | find-only, note | **HAVE** | Zen pinned-tab manager, settings/tranduil-settings.mjs:648, tab menu Back to Pinned Page |
| pins.list | Pinned rows | pins | Pins as rows under the squares, and Clear over the rest | needs tabs.layout | **PARTIAL** | Always rows (gaps z5/gaps-seven); no switch |
| pins.listedTiles | Listed pins as tiles | pins | The space's own pins as a bare tile grid, as Zen's Essentials | in pins.list | **MISSING** | Not found |
| pins.preview | Preview pins on hover | pins | Rest the pointer on a pin for a picture of its page and its unread count | find-only, note | **HAVE** | tranduil-tabcard.js |
| pins.folders | Folders in pinned rows | pins | Pinned rows in folders, folders in folders, as in Arc | find-only, note | **HAVE** | Zen folders (gaps: pin folders) |
| pins.clicks | Clicks on pins | pins | ⌘-click opens a tab, and links from a pin open beside it | adv | **GROUP** | Row that holds the lines marked "in pins.clicks" |
| pins.folderPeek | Peek into folded folders and groups | pins | Rest the pointer on a folded folder or tab group for a list of its pages | adv, needs pins.list | **HAVE** | settings/tranduil-settings.mjs:666 |
| tabs.preview | Preview every tab on hover | pins | The card pins show, for any tab in the column too | adv, in pins.folderPeek | **HAVE** | settings/tranduil-settings.mjs:670 |
| pins.folderKeepsOpen | Open pins stay under a folded folder | pins | Its pages you have open stay listed under its heading, as in Arc, until ⌘W | adv, in pins.folderPeek | **UNSURE** | Zen folders keep the selected tab under a collapsed folder; not checked, no switch |
| pins.slash | A slash on a pinned row away from its page | pins | Between its icon and its title, while the pin is somewhere else | adv, in pins.clicks | **MISSING** | Not found |
| pins.commandNewTab | ⌘-click on a pin opens a new tab | pins | Opens a tab at the pin's site, or moves a wandered page to loose tabs | adv, in pins.clicks | **UNSURE** | Zen pref zen.tabs.open-pinned-in-new-tab looks related; not in Settings |
| pins.linksNewTab | Links from pinned tabs open in a new tab | pins | A link clicked in a pin opens beside the loose tabs, and the pin stays on its page | adv, in pins.clicks | **MISSING** | Not found (Zen's glance for essentials is different) |
| pins.crossDeletes | A pinned row's cross deletes the pin | pins | Under the pointer, a cross in place of the minus that puts the pin down | adv, in pins.clicks | **MISSING** | Not found |
| newtab.floating | New tab in a floating field | opening | ⌘T raises the address field over the page, as in Arc |  | **PARTIAL** | zen.urlbar.replace-newtab only through Set Up Like Arc (settings/tranduil-settings.mjs:602); no own switch |
| field.extras | The ⌘T field | opening | In the middle of the window, and finding your open tabs | adv | **GROUP** | Row that holds the lines marked "in field.extras" |
| field.window | The field in the middle of the window | opening | Centre the floating field and an empty tab's field on the window | adv, in field.extras | **MISSING** | tranduil-room.js always centres in the page's room; no switch |
| newtab.high | A new tab's field higher up | opening | On an empty tab, the field near the top of the window, not a little above the middle | adv, in field.extras | **PARTIAL** | settings/tranduil-settings.mjs:449 Themes › Field position Upper, only with a wall on |
| newtab.recent | Recent places in the new tab | opening | Before you type, ⌘T's field lists the last three places you went | find-only, note | **UNSURE** | Empty-field list not checked (topsites feed off) |
| field.bookmarksAfter | Bookmarks after places you've been | opening | In the address field's list, History comes first and your bookmarks follow | adv, in field.extras | **MISSING** | Firefox urlbar order not configurable here |
| newtab.arc | ⌘T finds your open tabs | opening | As you type, an open tab or a pin that matches is picked, and Return goes to it | adv, in field.extras | **PARTIAL** | Firefox offers Switch to Tab results; no auto-pick of the open tab |
| commandbar | Address bar commands | opening | "settings" or "new tab" alone in the address field goes there | find-only, note | **UNSURE** | Zen quick actions (zen.urlbar.suggestions.quick-actions) may cover it; not checked |
| news.note | Show a note after updates | opening | A short card the first time a new version opens |  | **MISSING** | No update note (actions.md: What's New left out) |
| start.fresh | When Search opens | opening | On a New Tab page, pins, groups and named tabs still come back; last time's others don't |  | **HAVE** | settings/tranduil-settings.mjs:642 |
| signins.manage | Shared sign-ins | spaces | Choose which sites' sign-ins follow every space | in spaces | **MISSING** | Spaces share all sign-ins in Tranduil; no per-site shared sign-ins |
| note.spaceGradient | A space's colour or gradient | spaces | Always there with Spaces: the space's menu › Colour…, one colour or a gradient | find-only, note | **HAVE** | Zen space colours/gradients (gaps doc) |
| note.sharedpins | Pins in every space | pins | Always there with Spaces: right-click a pin › Keep in Every Space | find-only, note | **HAVE** | Tab menu Keep in Every Space (gaps batch-2) |
| note.pinback | A pin's number again goes back | pins | Press a pin's ⌘ number again to go back, unless ⌘1–9 always stay on the tab | find-only, note | **UNSURE** | tranduil-numbers.js not checked |

## passwords

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| passwords.open | Your passwords | passwords | Kept safe on your Mac, shown with Touch ID |  | **HAVE** | settings/tranduil-settings.mjs:683 |
| passwords.save | Offer to save passwords | passwords | Asked once per site, never again for a site you refuse |  | **HAVE** | settings/tranduil-settings.mjs:684 |
| passwords.fill | Fill in sign-ins | passwords | Click a sign-in box and your accounts for the site hang from it |  | **HAVE** | settings/tranduil-settings.mjs:687 (list under the field always; filling on load is the switch) |
| passwords.fill.prove | Ask for Touch ID before filling | passwords | Or your Mac's password, before a saved password goes into a page | needs passwords.fill | **HAVE** | settings/tranduil-settings.mjs:695 Windows Hello |
| passwords.messages | Offer codes from Messages | passwords | Choose a code suggested by macOS to fill a verification field | in passwords.fill | **MAC-ONLY** | macOS Messages codes |
| passkeys | Offer passkeys | passwords | Sign in with Touch ID, on sites that offer passkeys |  | **PARTIAL** | Firefox WebAuthn via Windows Hello always on; no switch |
| passwords.apple | Passwords from Apple's Passwords app | apple | Accounts and verification codes appear when Fill in sign-ins is on |  | **MAC-ONLY** | Apple Passwords |
| passwords.generate | Suggest strong passwords | apple | Offer a password from macOS when signing up or changing a password on HTTPS sites | in passwords.apple | **PARTIAL** | Firefox's own generator (signon.generation.enabled); no row |
| passwords.apple.keep | Stay connected after Search quits | apple | No new code when Search opens again or updates, until you disconnect | in passwords.apple | **MAC-ONLY** | Apple Passwords |
| passwords.apple.save | Save passwords to Apple Passwords | apple | Offer to save or update accounts on HTTPS sites when connected | in passwords.apple | **MAC-ONLY** | Apple Passwords |
| contacts.fill | Fill in your contact details | forms | Your details from Contacts, offered under name, email, phone and address boxes |  | **HAVE** | settings/tranduil-settings.mjs:704 Firefox addresses (not Contacts app) |
| cards.fill | Cards and addresses saved in Search | forms | Under a checkout's card and address boxes, after Touch ID | in contacts.fill | **HAVE** | settings/tranduil-settings.mjs:705 |

## privacy

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| shield | Block ads and trackers | blocking | Stops companies that only track you, and YouTube's ads |  | **HAVE** | settings/tranduil-settings.mjs:719-762 |
| sites.keep | Stop trackers following you between sites | blocking | Off unless turned on, as in Chrome. Private tabs keep it on |  | **HAVE** | settings/tranduil-settings.mjs:768 Block trackers Standard/Strict (Firefox ETP) |
| privacy.clickIDs | Remove click trackers from links | blocking | Takes tracking codes (gclid, fbclid) out of links. Private tabs always |  | **HAVE** | settings/tranduil-settings.mjs:771 |
| privacy.gpc | Tell sites not to sell or share your data | blocking | Sends a signal asking sites not to sell your data. Private tabs always |  | **HAVE** | settings/tranduil-settings.mjs:772 |
| privacy.httpsFirst | Try HTTPS first, and notice Wi-Fi sign-ins | blocking | Loads the secure version of a page when the site has one |  | **HAVE** | settings/tranduil-settings.mjs:773,775 |
| notifications.ask | Let sites ask to send notifications | permissions | Only a site you allow reaches your Mac's notifications |  | **HAVE** | settings/tranduil-settings.mjs:782 |
| privacy.forget | Camera, microphone, location and notifications | permissions | What each site was allowed or refused |  | **HAVE** | settings/tranduil-settings.mjs:783 |
| clear.history | History | clear | Every address you have been to |  | **HAVE** | settings/tranduil-settings.mjs:790 (Export History left out, actions.md:98) |
| clear.cookies | Cookies and sign-ins | clear | Signs you out of every site |  | **HAVE** | settings/tranduil-settings.mjs:791 |
| clear.cache | Cache | clear | Only the saved copies of pages' pictures and files |  | **HAVE** | settings/tranduil-settings.mjs:792 |

## keyboard

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| keys.singleNavigation | Single-key navigation | shortcuts | Use J, K, D, V, Space, or / when a page doesn't use the key | find-only | **MISSING** | Not found |
| links.peek | Peek at a link | mouse | Its page opens in a panel over the one you're reading |  | **HAVE** | settings/tranduil-settings.mjs:813 |
| peek.split | Peek and Split View | mouse | Peek stays with its tab, ⌥-click splits, split controls, a tab dropped on a tab | adv | **GROUP** | Row that holds the lines marked "in peek.split" |
| links.peek.stays | Peek stays with its tab | mouse | Another tab hides it, with its video and sound paused, and coming back shows it | adv, in peek.split | **UNSURE** | Zen glance per tab; not checked |
| links.peek.mission | Mission Control for peeks | mouse | A button beside a peek lays every peek in the window out as cards | adv, in peek.split | **MISSING** | Not found |
| links.optionSplit | ⌥-click a link opens it in Split View | mouse | Its page beside the one you're reading, as Open Link in Split View | adv, in peek.split | **HAVE** | settings/tranduil-settings.mjs:820 |
| split.controls | Controls over a page in Split View | mouse | Under the pointer: move it left or right, take it out of the split, or close it | adv, in peek.split | **UNSURE** | Zen split view has its own hover header; no switch, not compared |
| tabs.dropOnto | Drop a tab onto another to split them | mouse | Held over the middle of a tab in the column, letting go puts the two in Split View | adv, in peek.split | **HAVE** | settings/tranduil-settings.mjs:822 |
| tabs.splitRow | Splits side by side in the column | mouse | A split is one line, its pages each half of it, rather than a line for each | adv, in peek.split | **UNSURE** | Zen draws splits in the column its own way; no switch |
| mouse.habits | Mouse and key habits | mouse | Backspace goes back, swipe taps, middle-button scrolling, a smooth wheel, menu extras | adv | **GROUP** | Row that holds the lines marked "in mouse.habits" |
| keys.backspaceBack | Backspace goes back | mouse | ⌫ goes back a page and ⇧⌫ forward, as older browsers did | adv, in mouse.habits | **HAVE** | settings/tranduil-settings.mjs:823 |
| keys.tabLinks | Tab highlights each item on a page | mouse | Tab goes to every link too, not only to fields and buttons, as in Safari | adv, in mouse.habits | **PARTIAL** | Firefox on Windows already tabs to links (accessibility.tabfocus); no switch |
| keys.escapeStops | Escape stops a page that is loading | mouse | As the ✕ in place of reload does, or ⌘. | adv, in mouse.habits | **PARTIAL** | Firefox: Esc stops loading; no switch |
| media.keepKeys | Keep media keys on a paused tab | mouse | The play key and AirPods stay on the tab you paused instead of handing back after 10 s | adv, in mouse.habits | **MISSING** | Not found |
| swipe.taps | Trackpad taps on back and forward swipes | mouse | A tap when a swipe is far enough to go, a lighter one when it steps back | adv, in mouse.habits | **MAC-ONLY** | Trackpad haptics (interactions.md) |
| autoscroll | Scroll with the middle button | mouse | Click the wheel, then move the mouse to scroll, as on Windows | adv, in mouse.habits | **HAVE** | settings/tranduil-settings.mjs:824 |
| wheel.smooth | Smooth scrolling with a mouse wheel | mouse | Each notch of the wheel glides over a few frames, as in Chrome, instead of jumping | adv, in mouse.habits | **HAVE** | settings/tranduil-settings.mjs:825 |
| wheel.zoom | Zoom with ⌘ and the mouse wheel | mouse | Each notch with ⌘ held zooms the page in or out, as ⌘+ and ⌘− do | adv, in mouse.habits | **PARTIAL** | Firefox: Ctrl+wheel zooms always; no switch |
| bookmarks.fromMenu | In the right-click menu | mouse | Bookmark, go to a selected address or open a link, tab or bookmark in another browser | adv, in mouse.habits | **PARTIAL** | Page menu reworked (tranduil-pagemenu.js); no checkboxes, no Open in another browser |
| swipe.history | Hold a swipe to pick from history | mouse | Keep your fingers down after a swipe back to pick a page | find-only, note | **MAC-ONLY** | Trackpad swipe phases (interactions.md) |
| launcher.on | Open the address field from any app | anywhere | A key of your own raises it over the app you're in, as Spotlight does |  | **MAC-ONLY** | settings.md: any-app launcher not carried over (a Windows global hotkey would be possible) |
| launcher.key | Key | anywhere | Press it in any app to bring the address field up | needs launcher.on | **MAC-ONLY** | as launcher.on |
| launcher.inSearch | Also with Search in front | anywhere | Your key brings the same field up over Search's window too | in launcher.on | **MAC-ONLY** | as launcher.on |
| launcher.little | Open in a small window | anywhere | Return opens the page in a small window over the app you're in, not in Search's window | in launcher.on | **MAC-ONLY** | as launcher.on |
| note.switcher | Keys in the tab switcher | mouse | Always there: ⌃W, ⌃R, ⌃M and ⌃O while ⌃Tab is up | find-only, note | **UNSURE** | Firefox's Ctrl+Tab panel keys not checked for W, R, M, O |

## about

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| updates.version | Updates | updates | Checked every hour on its own |  | **HAVE** | settings/tranduil-settings.mjs:837 |
| updates.auto | Install updates on its own | updates | Off, Search tells you and waits for Install |  | **HAVE** | settings/tranduil-settings.mjs:839 |
| updates.notice | Show when an update is ready | updates | "Update ready" and Restart at the foot of the column, or a pill by the tabs | find-only, note | **PARTIAL** | Firefox's app-menu update notice (tranduil-menu.js header); no pill at the column's foot |
| about.feedback | Found something wrong? | updates | Opens a draft with the version already in it |  | **HAVE** | settings/tranduil-settings.mjs:854 |
| about.notes | What's new | updates | Every version's notes, newest first |  | **PARTIAL** | Release notes link to GitHub (zapply.py app.releaseNotesURL); no What's New row |
| news.updates | News by email | news | Rare emails: useful new features and big updates, nothing else |  | **MISSING** | No mailing list (personal project; may not apply) |
| news.iphone | Search for iPhone beta | news | Ask for the iPhone beta, sent to your email |  | **MAC-ONLY** | iPhone app beta |
| devtools | Developer Tools | developer | Optional extra tools for web developers: Lite, or Full like Chrome's | adv | **HAVE** | settings/tranduil-settings.mjs:869 Firefox DevTools always present |
| developer.local | Developer Mode for local sites | developer | Pages on your own computer (localhost, .test) show their full address and a tools bar | adv | **MISSING** | Developer Mode left out (actions.md:98) |
| bench | Let a script drive Search | developer | Lets a program on this Mac control tabs of its own, for testing | adv | **PARTIAL** | Marionette / Remote Agent from the command line; no switch |
| agents | Let coding agents use Search | developer | Claude Code or Codex can ask to browse in tabs of its own, while you watch |  | **HAVE** | settings/tranduil-settings.mjs:94 |

## extensions

| id | title | group | detail | flags | status | evidence |
|---|---|---|---|---|---|---|
| extensions.sites | Where an extension runs | extensions | Each extension's Runs on: all sites, sites you name, or on click | find-only, note | **HAVE** | Firefox add-on site permissions in about:addons |
| extensions.safariApps | From Safari apps | extensions | Off unless you turn it on, at the foot of Settings › Extensions | find-only, note | **MAC-ONLY** | Safari app extensions |
