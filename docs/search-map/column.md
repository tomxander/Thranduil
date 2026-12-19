# The tab column, state by state

Search's column, item by item, against Tranduil. Search's side comes from its source at 258ef5b
(`Side.swift`, `SideIcons.swift`, `Fold.swift`, `ColumnMenu.swift`, `Lights.swift`, `Design.swift`);
the full inventory with line numbers is kept beside Search's checkout as `column-inventory.md`.
Tranduil's side is measured headless (probes in the work folder), not eyeballed.

Status: **ok** matches, measured · **fixed** was wrong, now matches, measured · **gap** still to do ·
**n/a** no Windows equivalent.

Started 17 Dec 2026 after Tom found the folded column unfinished: no way back out, the loading tile
broken, icons not quite Search's.

## Two narrow forms, not one

Search has **icons only** (Settings, Tabs: a fixed 52 pt column with back, forward and reload
stacked under the lights, no edge to pull) and the **narrow strip** (the titled column dragged under
96 pt: the same tiles, no back, forward or reload, and its edge stays so it can be pulled back out).
Tranduil had Zen's one collapsed mode for both. Now `tranduil.sidebar.narrowed` marks the strip.

## Moving between states

| Item | Search | Tranduil | Status |
|---|---|---|---|
| Drag the titled edge under 96 | becomes the strip | the strip (was: under 60) | fixed |
| Pull the strip back out | its edge stays; 24 of pull gives titles | the same | fixed |
| Double-click the edge | titles at 232 | the same | fixed |
| Titled drag range | 120 to 440; too narrow for the helm beside the lights, it gets a 32 row of its own under them | the same; the menu door stays in the lights' band. Was: any drag snapped to a stale 254, and narrowing hid reload in an overflow menu for good | fixed |
| Ctrl+S | hides or shows the column | Zen's compact mode, which does that | ok |
| Column right-click menu | New Tab, Reopen Closed Tab, New Folder, New Live Folder…, Paste and Go (with an address on the clipboard), Hide or Show Sidebar, Sidebar Settings… | the same; Zen's Live Folder is a submenu of kinds | fixed |
| Unfolding icons only | Settings only (no edge; "Show Sidebar Titles" only with ⌘S set to make icons) | the edge pulls out of icons only too, and the column menu offers "Show Sidebar Titles" whenever the column is narrow: Tom couldn't find the way back (17 Dec 2026) | changed |
| Fold button | optional, off by default | the same: Settings › Appearance › Sidebar button, a 26 door between the lights and Back; from the default 232 wide, the row squeezed past Search's spacing below 240 as it also holds the menu door | fixed |
| Foot doors | one 26 box each, glyph centred | the same (was: Library's hover painted two boxes off each other) | fixed |

## Icons-only tiles

| Item | Search | Tranduil | Status |
|---|---|---|---|
| Column, tile, pitch | 52; 32 x 32, 10 each side, 2 apart | the same | ok |
| Lights | stacked, close centre 22 from top, x 26, 23 apart | the same | ok |
| Back, forward, reload | 26 x 26, 4 apart, from 80 | the same | ok |
| First tile, icons only | at 174 | 174 (was 177) | fixed |
| First tile, strip | at 80 (no helm) | 80 (was 177) | fixed |
| Tile corner | 9 | 9 | ok |
| Icon of a tab you're not on | 85% | 85% | ok |
| Favicon corner | 3.52 | 3.52 (was 3.3) | fixed |
| Letter tile | 16, radius 3.52, letter 8.96 medium, muted on ink 6% | the same (was 8.4) | fixed |
| Loading | a 10 pt ring in the mark's place, centred | the same (was: a grey square with the ring pushed off the tile) | fixed |
| Loading messages | none; only a link's address under the pointer | none (were Firefox's "Transferring data…") | fixed |
| Close cross | live, unpinned tile only, after 500 ms; 13 at (-3, -3), ground disc, hairline | the same, measured | fixed |
| Tooltip | title; address ("Not secure — " over http); marks (Private, Recording, Muted or Playing sound) | the same (was the title only) | fixed |
| New tab row | plus in a 32 x 32 tile, 2 under the last tab | the same (was 28 high, 4 under) | fixed |
| Foot | 26 doors stacked 2 apart, centred, 8 from the bottom | the same (was 10) | fixed |

## Adding a tab

| Item | Search | Tranduil | Status |
|---|---|---|---|
| Where Ctrl+T's tab goes | end of the list | end | ok |
| What Ctrl+T makes | a blank tab at once (its tile shows), the field over its page, the address loading into it | the same (was Zen's floating field, with no tile until Enter) | fixed |
| A blank tab's tile | plus.magnifyingglass, 11 pt, ink when live | the same (Firefox's app icon on blank tabs had hidden it) | fixed |
| How a new tile appears | scale 0.9 and fade on the settle spring; the live grey glides to it | the tile: the same, sampled. The grey: jumped, then crawled; now Search's glide, 64% at 113 ms, landed by 261 ms | fixed |
| Ring, letter, icon | ring, then the letter, then the icon, each in the mark's place | the same, sampled every 100 ms | fixed |
