# Search's interactions, mapped from its source (commit 258ef5b)

Paths are under the Search checkout's `Sources/Search/`. Search's "folded" column (⌘S) is hidden and
slides out over the page as a card; the 52 px strip is the separate "Icons only" layout
(`SideIcons.swift:25`, `iconColumn = 52`), which can open its titles over the page on hover.

## 1. Folded column: hover-out (Fold.swift)
- Edge band: folded by hand 6 (`:534`); "kept folded for good" (sideHides) 28 (`:540`), 2 when the window is on
  a screen edge with no display beyond (`:545`, `:561-577`). In the 28 band only the outer 4 always opens
  (`:585`); further in it asks the page if something clickable is there, waiting up to 0.25 s (`:589`).
- Top strip: bottom band 6 (`:444`); title-bar band 12 (`:619`).
- Delays: by hand opens at once; for good and the top strip wait 0.05 s (dwell `:627`), restarting while the
  pointer still rises (`:666`). Hide grace 0.065 s (`:611`).
- Up to 48 past the window's side still counts as on the column (`:603`). A pointer flung out through the side
  opens and holds it 0.6 s (`:606`, `:1110`), only when folded by hand and not against the screen edge.
- Never opens with the left button held (`:635`), from the top 60 corner in full screen (`:615`), or when
  another window covers the edge. Stays out while an extension popup, an edge drag, a rename or a column
  popover is up (`:1000-1015`).
- Slide: out spring 0.14/0.86, in 0.13/1.0 (`Design.swift:660`); optional ease-out 0.26 / ease-in 0.22
  (`:686`); 0.2 s fade under Reduce Motion (`:704`). As a card it sits 8 in (`Design.swift:243`).
- Icons-only strip opens its titles when the pointer is within 52, Motion.quick (0.14 ease-out), closes after
  0.065 s (`Fold.swift:643-650`, `:1062-1095`).
- ⌘S toggles the fold; while the column is out over the page, ⌘S pins it (`Fold.swift:76-125`).

## 2. Resizing the column
- Width 232, min 120, max 440 (`Design.swift:336/343/349`).
- "Narrow to icons" (Prefs.swift:517, setting default on): below 96 (sideMin − 24, `Design.swift:348`) the
  column becomes the 52 strip; between 96 and 120 it stays 120 (`Side.swift:230-233`). From the strip a 24 pull
  brings titles back (`Side.swift:222`, `:646`). Glide spring 0.34/0.82 (`Design.swift:627`).
- Edge hit area 12 (`Side.swift:632`). Grip 4×28, 40 when lit (`Design.swift:358-361`).
- Double-click the edge: width back to 232, strip off, settle spring 0.30/0.86 (`Side.swift:674-679`).

## 3. Spaces
- Switch: ⌃1–⌃9 (`Spaces.swift:743`), or ⌘1–9 if chosen (then ⌃1–9 pick tabs, `App.swift:2469-2476`);
  Next/Previous Space unbound by default. Two-finger horizontal swipe over the column, a wheel notch, or mouse
  back/forward over the tabs (`SpaceSwipe.swift:1-11`). Threshold 50 in the column (`:91`). Input ignored 0.4 s
  after a switch (`:82`); a stroke back accepted after 0.2 s (`:86`). Past the last space: a "new space" card,
  or wrap if on; ring after 0.2 s under 500 pt/s (`:75-76`).
- Animation: critically damped spring per frame, x(t) = (x0 + (v0 + w·x0)·t)·e^(−w·t), w = 34 (42 snappy);
  keys/clicks v0 = −0.5·w·x0 (−0.8 snappy), swipes use the release speed; settles in about 0.2 s
  (`SpaceSwipe.swift:1340-1440`). Space icon turns over, ease-out 0.22 s; name pill shows 1.4 s
  (`Spaces.swift:1410`, `:1452`).
- Colours (`Spaces.swift:69-77`): None, Blue (0.26,0.52,0.96), Green (0.20,0.66,0.45), Orange (0.96,0.62,0.20),
  Red (0.90,0.33,0.40), Violet (0.62,0.40,0.90). Optional 2–3 colour gradient in OKLab, 135°, optional grain.
- Strengths (opacity light/dark, chroma): Subtle 0.07/0.11 ×1 (default); Rich 0.18/0.22 ×1.15; Vivid
  0.30/0.40 ×1.3; Bold 0.86/0.72 ×1.6 (`SpaceGradient.swift:172-180`). The wash covers the column, strip,
  bookmarks bar and ground around the card, never the page.
- Per space (`Spaces.swift:20-48`): id, name, colour, icon (24 symbols, `:107`), shares sign-ins with the
  first space, downloads folder, profile, gradient, strength; its own tabs, pins, groups, pin folders and
  cookie store. Parked spaces' tabs sleep after 30 min.

## 4. Pins
- At most 4 per row, fewer when narrow; rows kept even: 5 → 3+2, 7 → 4+3; up to 3 pins keep three slots
  (`Side.swift:1393-1407`, `:1441`). Square 34 (44 roomy), gap 4 (`Side.swift:119-120`).
- Drag (`PinDrop.swift:1-60`): a tab dropped on the grid pins; a pin dropped among tabs unpins; the target opens
  a gap; grid slack 5, side slack 10 (`:34-37`).
- Click selects. Double-click on the live pin goes back to the pinned URL; already there, it edits its letter
  (`Browser.swift:2816`, `Side.swift:2850`). Pinned rows: clicking the icon goes home when wandered, back arrow
  on hover (PinIconHome.swift). ⌘-click on a wandered pin moves the page out to a loose tab and reloads the pin
  (`Browser.swift:2825`). Middle-click puts it down like ⌘W.

## 5. Folders and groups
- Tab groups (TabGroup.swift, TabGroups.swift): name, collapsed, colour; right-click › Move to Group › New
  Group (`TabBar.swift:2098`); ⌥⌘[ / ⌥⌘] fold/unfold all; drop on heading or a collapsed group adds; otherwise
  by midpoint (`TabGroups.swift:24-42`). Grouped tabs are never auto-closed.
- Pin folders (PinFolders.swift): pinned rows only, 3 levels (`:66`), New Folder from the row/column menu,
  fold on click shared across windows, live (RSS) folders refresh every 30 min, deleting moves contents up.

## 6. Peek
- Shift-click (or ⌥⇧ / ⌥⌘ by setting) on an http(s) link (`Browser.swift:11046-11053`).
- 0.82 × 0.86 of the page area, shifted right 21 (`Peek.swift:355`); radius 12; shadow 0.25 r30 y10;
  backdrop black 0.22.
- Entrance: settle spring 0.30/0.86, opacity plus scale from 0.98 (`Peek.swift:68`, `:308`); dim only fades.
  Exit: Motion.quick 0.14 ease-out (`:194`).
- Promote: expand button, ⌘Return or ⌘O; ⌥⌘Return keeps it beside in a split (`App.swift:2392-2407`).
  Close: Esc, click the dim, or ×.

## 7. Split view
- ⌥⌘N: an empty page beside with the field focused (again un-splits); with 2–4 tabs picked, splits them
  (`Browser.swift:5488`). Drag a tab onto a page side: side bands 40% (≥120), top/bottom 18% (≥64), slack 20,
  0.09 s rest (`TabDrag.swift:149-180`, `:216`). Optional ⌥-click opens a link beside.
- 2–4 pages, side by side, stacked, 1+2, 2×2 (`Split.swift:25`). Gutter 7, min page 250×160
  (`PaneStage.swift:175-182`); min share 0.2 (two) / 0.1 (more) (`Split.swift:340`); divider snaps even within
  15, releases at 20; double-click 50/50 (`PaneStage.swift:1076`); ⌃← / ⌃→ move focus.

## 8. Small window (links from other apps)
- When "small window" is chosen (Little.swift:1-19; Links.swift:578-604), or Open in Small Window.
- 900×640, min 420×320 (`:262`, `:53`); right of the screen, 24 in, 2/3 of leftover height below (`:612`);
  last frame remembered if 60% on a screen.
- Title bar 34 high, site name centred 12.5 ("Not secure —" for http); "Open in Search" pill (⌘O) moves it into
  the main window; a chevron offers spaces; Esc or ⌘W closes; swiping back from its first page closes (`:293`).

## 9. Swipes
- Back/forward disc (`Tab.swift:4703-4722`): arms at 70, or a 30 flick within 0.25 s; pull back 20 disarms;
  disc from 6; optional hold 0.45 s for history (22 per step).
- Close a tab a link opened: on by default (`Prefs.swift:919`); swiping back from its first page closes it and
  returns to the previous tab (`Browser.swift:6534-6546`).

## 10. Address field
- Commands on Return, whole word (`AddressCommands.swift:33-53`): settings/preferences, new tab, new private
  tab/private tab, new space, bookmarks, history, downloads, passwords, toggle sidebar/sidebar.
- Near-matches offered, never run, from 3 letters (`:121`): prefix of a name or word, abbreviation ("dwn"), one
  typo (two in long words) (Fuzzy.swift). Menu commands and Settings pages listed, up to 4, when every typed word
  starts a word of the name; extra words e.g. "pip", "devtools" (`:189-206`). Keyword searches ("yt cats").
- History rank (`History.swift:635`): score = fit × ln(2 + popularity); fit 4 address starts with the text,
  3 a host word does, 2 every word starts a word of title/address, 1 inside a word (title/path need 3+
  letters); frecency decays over 30 days; known-unvisited ln(1.5); typos fill spare slots at fit 1; up to 5;
  inline completion on one letter only for a visited site's front page (`:742`).

## 11. Keyboard shortcuts (Shortcuts.swift:237-428, App.swift:2564-2723), Windows: ⌘ → Ctrl, ⌥ → Alt
- App/File: ⌘, Settings; ⌥⌘L Passwords; ⌘N window; ⌘T tab; ⇧⌘N private; ⇧⌘T reopen; ⌘L address; ⌘O open
  file; ⌘W close tab; ⇧⌘W close window; ⌘P print.
- Edit: ⌘F find; ⌘G / ⇧⌘G next/previous; ⌥⇧⌘C clean link; ⌥⇧⌘V paste and match style.
- View: ⌘S fold; ⇧⌘S sidebar ↔ top bar; ⌥⌘[ / ⌥⌘] groups; ⌘R reload; ⌥⌘R hard reload; ⇧⌘R reader; ⇧⌘P float
  video; ⇧⌘D darken site; ⌥⇧⌘D pause darkening; ⇧⌘H hide elements; ⇧⌘U hidden-on-site list; ⌘+ ⌘− ⌘0 zoom;
  ⌥⌘I inspector; ⌥⌘J console; ⌥⌘C inspect.
- Tabs: ⌘[ ⌘] and ⌘← ⌘→ back/forward; ⇧⌘[ ⇧⌘] previous/next tab; ⌃Tab recent switcher; ⌘K search tabs; ⌥⌘N
  split; ⌃← ⌃→ focus page; ⌘D duplicate; ⇧⌘C copy address; ⇧⌘V paste and go; ⇧⌘M mute; ⌘1–8 tab, ⌘9 last.
- ⇧⌘B bookmark; ⌘Y history; ⇧⌘J downloads; ⇧⌘⌫ clear browsing data. Spaces ⌃1–⌃9.

## 12. Closing tabs
- Close tabs left alone (Closing.swift): off; 12 h / 1 day / 1 week / 1 month; counted from when you last left
  it, including while quit; exempt when on screen, pinned, named, grouped, private, blank or busy; split pairs
  close together.
- Archive: only tabs Search closed itself, 30 days, 500 entries, searchable under History › Archived Tabs.
- ⇧⌘T keeps 12 steps; a bulk close is one step.
- Sleep (Sleep.swift:48-75): 30 min default; 2 h Later, 10 min Sooner; memory pressure 5 min / 0; paused audio
  waits 2 h.

## Mac-only (need a Windows stand-in)
Traffic lights riding with the column; trackpad phases and haptics; display links; Dock autohide and
multi-screen edges; full-screen menu-bar corner; WebKit rubber-band; swipeBetweenPages setting; Low Power and
thermal state; extension popup state.
