# Search's actions in Tranduil

Every action Search offers (menus, keys, right-click menus, clicks) is listed with line numbers in
`actions-inventory.md` beside Search's checkout (about 400 rows). This page records what Tranduil
does for each area as it is checked, measured headless. Started 17 Dec 2026, after Tom kept finding
basic Search features missing.

Windows has no menu bar, so Search's menu-bar commands need another way in: a key, a right-click
menu, or Tranduil's ☰ menu.

## Keys

Search's keys with Cmd as Ctrl and Option as Alt. Where one meant something else on Windows or in
Firefox, Search's wins (Tom, 17 Dec 2026). Each combo below is checked to have exactly one binding.
Set in `zen/tranduil-keys.js` and `scripts/zapply.py`.

| Keys | Search's action | What it replaced |
|---|---|---|
| Ctrl+T, Ctrl+W, Ctrl+L, Ctrl+N, Ctrl+F, Ctrl+G, Ctrl+R, Ctrl+P, Ctrl+1 to 9, Ctrl+, , Ctrl+S, Ctrl+Shift+T, Ctrl+Shift+W, Ctrl+Shift+C, Ctrl+Alt+N, zoom | as Search's | already matched |
| Ctrl+K | Search Tabs | web search (Ctrl+E still does that) |
| Ctrl+O | Open File | Zen: open peek fully |
| Ctrl+Shift+N | New Private Tab (a private window) | Zen: unsynced window |
| Ctrl+Alt+L | Passwords | nothing |
| Ctrl+Alt+R | Reload From Origin | a development build's browser restart |
| Ctrl+Tab | recent tabs, with pictures | next tab in order |
| Ctrl+D | Duplicate Tab | bookmark the page |
| Ctrl+Shift+B | Add This Page (bookmark) | bookmarks bar |
| Ctrl+Shift+R | Reading Mode | hard reload (Ctrl+F5 and Ctrl+Alt+R remain) |
| Ctrl+Shift+P | Float Video | private window (Ctrl+Shift+N remains) |
| Ctrl+Y | Show History | redo (Ctrl+Shift+Z remains) |
| Ctrl+Shift+S | Show Tabs in Sidebar (column or top) | screenshot |
| Ctrl+Shift+M | Stop Sound in Tab (mutes) | responsive design mode |
| Ctrl+Shift+] / [ | Next / Previous Tab | picture-in-picture |
| Ctrl+] / [ | Forward / Back | nothing |
| Ctrl+Alt+Shift+C | Copy Clean Link | Zen: copy as Markdown |
| Ctrl+Shift+J | Downloads | browser console |
| Ctrl+Shift+Backspace | Clear Browsing Data | nothing |
| Ctrl+Shift+V | Paste and Go: the clipboard's address, or a search for its words, in this tab. In a text box (the address field or a page's) it stays paste as plain text | nothing outside a text box (Firefox's page binding is caught first when no text box has focus) |
| Ctrl+Alt+I | Web Inspector (opens or closes the developer tools) | nothing (Ctrl+Shift+I and F12 still do the same) |
| Ctrl+Alt+J | JavaScript Console | nothing (Ctrl+Shift+K still does) |
| Ctrl+Alt+C | Inspect Element (the element picker) | nothing (Ctrl+Shift+C still does) |
| Ctrl+Shift+D | Darken This Site: the site you're on darkened, or left as it is, the other way from now; kept for the site, for this page only in a private tab. Only with Settings › Appearance › Darken pages that stay light on, and Tranduil dark | Zen: pin the tab |
| Ctrl+Alt+Shift+D | Pause Darkening: every page as its site made it, until pressed again or Tranduil quits | nothing |
| Ctrl+Shift+H | Hide Elements…: point at anything on the page and it goes, kept for the site | the history library (Ctrl+Y now) |
| Ctrl+Shift+U | Hidden on This Site…: the list, with the way back | nothing |

| Ctrl+Alt+N | Split Current Page: an empty page beside this one; two to four tabs picked, those side by side; on a split, the split taken apart, as Search's does | Zen: new empty split (which on a split only added a page) |

Focus Left Page and Focus Right Page have no key: Search's are Control+Cmd+Left and Right, and Ctrl+Win+arrows belong to Windows.

## Dark pages

Search's Dusk.swift and DuskColours.swift, the page script carried over with only its names
changed (`zen/dusk/`). A window actor loads it into a sandbox of its own in each http or https
document, every frame, as the document starts. One difference: Search looks at a site it doesn't
know yet from outside the page and puts nothing into a page that turns out dark; Firefox can't hold
a page's first frame back while it is looked at, so the script goes into every page while
darkening is on and measures from inside, before the first frame, as Search's script does in a
frame. Checked headless 17 Dec 2026, by the drawn page's pixels: a light page goes dark in its own
colours with its picture untouched; a dark page is left alone; Ctrl+Shift+D switches the site off
and on and is kept; the pause puts every page back and says so; the setting off, and Tranduil set
to Light, darken nothing.

The shade past the page's end (Dusk.underPage, #171717): Firefox fills that place with the page's
canvas colour, raw. In the colours it is already the page's own darkened ground (22,22,22 on a
white page; Firefox's dark default, 28,27,34, on a page with no ground at all). Under the filter it
was white: the root now has #171717 under its ground, which is drawn over it as a lightened
picture, so the page looks as before (19,19,19) and the fill reads 23,23,23. A root with a picture
of its own keeps it and has only its colour set, as before.

Darken This Site, the site card's switch with its key (SiteCard.swift:531-537), is on the tab's
menu after Keep This Site Awake until Tranduil has a site card; only while dark pages can do
something, as Search's.

A darkened page that moves to another address of its own (history.pushState, a fragment) is
watched again for a while (Tab.swift:1866-1870). One difference: Search also asks that the path
stay the same, which leaves out the very pushState its comment describes; here any move within
the page counts. Checked headless 19 Dec 2026: content added after a late pushState is darkened;
before, it stayed white.

## The menu button

Search's menu bar (App.swift:103-640) in the column's menu button (`zen/tranduil-menu.js`): About
Tranduil and Check for Updates… (Restart to Update when one waits), then File, Edit, View, Tabs,
Bookmarks and History as submenus in Search's order and words, then Settings…, Passwords… and Quit
Tranduil. Each item shows its key and is greyed when Search's is. History lists the last eight
places and the last ten closed tabs. Tabs has Search's split view items (`zen/tranduil-split.js`):
Split Current Page (Separate Split Tabs on a split), Add Page to Split View, Focus Left and Right
Page, Swap Pages, Separate Split Tabs, and Close Both (or All) Pages. Bookmarks lists the
bookmarks after its own items, as Search's BookmarkMenu (Bookmarks.swift:1856-2120): a folder opens
as a submenu made as it opens, "Empty" when it holds nothing and "Open All in New Tabs" at its foot
when it holds two bookmarks or more; a bookmark wears its site's icon, or its first letter on a faint
square when no icon is kept; one opens in place of a new tab, else in a new tab in front, and with
Ctrl behind. Firefox's three roots read as Search's one list: the bar's first, then the menu's,
then the others; Firefox's lines and saved searches are left out. Checked headless 18 Dec 2026.
An empty page Zen hasn't been given an address goes when you leave it, where Search keeps it.

Left out, because Tranduil can't do them yet: Profile, Export Spaces, Export History, Share,
Export as PDF (Print offers it), Substitutions, Spelling and Grammar, Show Toolbar, Tabs Wear,
Tab Memory, Summarize and Ask, Developer Mode, Previous and Next Visited Tab, Change Letter
and pins as rows, Open in Small Window, Add This Page to New Tabs, What's New, Welcome, the Window
menu and Help. (Fold and Unfold All Groups, Clear Site Data and Reload…, Side Panel, Capture…, Edit
Site Style…, Show Bookmarks Bar and Archived Tabs have since come in.)

The space keys are Zen's, as Windows has them: Alt+1 to 9 go to that space (Search's Ctrl+1 to 9, which
are tabs on Windows), and Ctrl+Alt+Right and Left go to the next and previous space (Search has no key
for those until you set one). With Settings › Spaces & Pins › Advanced › Wrap spaces at the ends, they
go round past the last space and the first.

## Tabs across the top

View › Show Tabs in Sidebar off (Ctrl+Shift+S, or Settings › Appearance) lays the tabs out as
Search's strip (TabBar.swift, Metrics in Design.swift; `tranduil-look.css`, `tranduil-column.js`).
Zen no longer lays tabs out on top itself: before this, the tab list was 0 wide and the window
came up empty. The strip is 52 high, with the first 100 kept for the window's buttons. Pins come
first as 30 squares with a line after them. Tabs follow, 186 wide, 28 high, radius 9, 2 apart; they
give way together down to 36, then the row scrolls and keeps the tab you pick in view. Narrower than
104 a tab is its mark on a faint square. The plus comes right after the tabs, seen only while the
pointer is in the strip. Back, forward, reload and the other buttons sit at the far end. The page
runs edge to edge under the strip, with no card. Hide Tab Bar folds the strip up; with the pointer
at the top edge it comes down over the page with a shadow, and goes when the pointer leaves.
Checked headless 18 Dec 2026: switching both ways while running, 30 tabs, pins, the address field,
fold and peek, light and dark.

Alt+Shift-click puts a tab to sleep, or every picked one when it is among them (Sleep.swift:371). A
double-click renames a tab only with Settings › Tabs › Double click to rename on.

The empty strip moves the window; on Windows a double-click there maximizes it, as any title bar
does (Search opens a new tab, a Mac habit). Tabs closed from the row with the cross or a middle-click
leave the rest at their width until half a second passes with no other close, then they settle. The
plus grows in from 0.7. A right-click on the empty strip gives Search's strip menu: New Tab, Reopen
Closed Tab, Paste and Go when the clipboard holds an address, then Tab Settings…. Settings ›
Appearance › Advanced has Shorter tab bar (36 high) and Back, forward and reload on the left.

A tab can be carried along the row (Search's Carried): past 5 of travel it follows the hand with a
shadow, the others make way, and it lands where it is let go; Escape puts it back; pulled more than 8
out of the strip it fades to 40%, and let go there it becomes a window of its own. Pins stay put.
Zen's own dragging still serves the column.

A tab carried along the strip goes into and out of groups as Search's (GroupDropFrames): let go on a
group's name, or a folded or empty group, it joins it at its end; among a group's tabs it joins it
there; along its own group's run it stays in it; elsewhere it leaves its group and lands among the
tabs in none. Checked headless with real drags, 18 Dec 2026.

Every pin across the top is a 30 by 28 square, a space's pinned tabs as much as the ones kept in every
space, with its letter when it has no icon, the darker grey live, and one line after the last pin.

A click on the tab you're on puts its address in a field in the tab itself, the tab growing to 340, with
the field's list under it; Enter goes, Escape leaves it, and the tab is as before once the field closes.
Not the click whose press picked the tab, not a pin, not the end of a carry; a split's page in focus
edits in its half. A split is one item 136 to 210 wide (1.55 tabs), its pages halves with their titles
on the tile grey, the one in focus lit, a line between. A narrow tab you're on shows its cross in its
mark's place once the pointer has rested 0.5 s. A tab carried out of the strip and let go over another
window goes into it (Zen's same tabs in every window: that window goes to its twin); over its own page
it still becomes a window of its own. Checked headless with real pointer events, 19 Dec 2026.

The split item's width comes close to Search's (1.55 tabs) but gives way with the tabs by flex, not by
Search's exact sum.

## Tab groups

Search's groups (TabGroup.swift, TabGroups.swift, Side.swift), carried by Firefox's own tab groups,
which Zen left off (`tranduil-groups.js`, `browser.tabs.groups.enabled`). A tab's menu has Move to
Group first: New Group, the space's groups (greyed for the one it's in), Remove from Group; with
several tabs picked it moves them all. A new group is "Group N", without a colour, its name ready to
type in place (Enter keeps it, Esc leaves it). Groups sit above the tabs in none and stay there. In
the column a group is a heading 24 high, the name at 12.5 medium in the muted grey, a chevron at its
end under the pointer, its tabs set in 14; a group with a colour sits on it at 7% (11% dark). A click
on the heading folds it; folded, only the tab you're on stays. Its right-click menu: New Tab in Group,
Rename Group, Expand or Collapse Group, Colour (None, Blue, Green, Orange, Red, Violet), Ungroup Tabs,
Close Group. Across the top a group is its name then its tabs on one band with round ends, its colour
or the tile grey, 8 of air after it. View › Fold All Groups and Unfold All Groups, Ctrl+Alt+[ and ].
Groups, their colours and which are folded come back after a restart. Checked headless 18 Dec 2026,
in the column and across the top, through the real menus.

With spaces on and more than one, the heading's menu also has Move Group to Space: the whole
group goes to that space, still a group; if it held the tab you're on, another tab here is picked
first, so you stay in this space.

A group is dragged by its name, in the column and across the top: the name follows the hand, the
name of another group it is over lights with the live grey, and let go there the group takes that
one's place. Elsewhere, or Escape, nothing moves; a plain click still folds it.

Tab numbers while Ctrl is held (Settings › Tabs › Advanced, off at first): each place Ctrl+1–9 goes to
shows its number, a folded group once on its name; Ctrl+1–9 count as Search's (pins, groups, then the
rest; a folded group once, sleeping tabs of an open group passed over, a split once; 9 the last).

With the column down to icons a group is Search's: an 18 high heading with its first letter and fold
mark on the tile grey, its tiles not set in, a thin bracket down their leading edge while it is open,
its colour's wash at radius 6.

FolderPeek (Settings › Spaces & Pins › Advanced › Peek into folded folders and groups, off at first):
the pointer resting half a second on a folded group's or folder's heading shows its own pages beside
it, below it with the tabs on top, the one looked at last first; a click goes to the page and the group
stays folded. It goes 0.3 s after the pointer leaves both, at a key, a click or a scroll elsewhere, and
as the group opens or its pages change.

The hover card (Search's PinPreview): resting 0.6 s on a pin in the column (0.08 s while one is up)
shows a 260 wide card beside it with its page's picture, title, site and what is waiting, or that it is
asleep, from the picture kept as it was left. Any tab with Settings › Spaces & Pins › Advanced ›
Preview every tab on hover, and the rows of a peek list. Never the tab in front, nothing pictured in a
private window, nothing loaded or woken; gone at a click, a key or a scroll. Not on the tabs along the
top, as in Search.

## The bookmarks bar

Search's bar (BookmarksBar.swift; `tranduil-bar.js`), on Firefox's own in Zen's row above the page:
above the card with the column, under the strip with the tabs across the top. Bookmarks › Show
Bookmarks Bar turns it on and off at once. It stays in view; Zen folded that row away until the
pointer came to it. 30 high; each bookmark 22 high, radius 6, 2 apart, 10 in from the ends; its icon
13 then the title at 12 in ink, up to 150 wide; the hover grey. A folder wears its mark in the muted
grey and a faint chevron. What doesn't fit goes in the » at the end. With the column it is on the
window's grey and the card keeps its gap under it; across the top it is on the page's white with a
hairline under it. A right-click on the bar itself gives Search's menu: New Folder…, Show Icons Only,
Show Bookmarks…, Hide Bookmarks Bar; on a bookmark, Firefox's bookmark menu. Show Icons Only (also in
Settings › Appearance › Advanced): each bookmark its icon alone, its name on hover; folders keep
their names. Checked headless 18 Dec 2026, both layouts.

A right-click on a bookmark, on the bar or in one of its folders' menus, gives Search's menu
(BookmarkActions): Open in New Tab, Open in New Window, Open in Split View, Open in Private Tab (a
private window, as Tranduil has no private tabs), Rename…, Edit Address…, Copy Link, Move to (Top
Level, then every folder), Remove. On a folder: Open All in New Tabs, Open All in New Window, Open All
in Tab Group (a group named after the folder), Rename…, New Folder Inside…, Move to, Remove; a folder
with bookmarks in it is asked about first. A site whose icon isn't kept wears its first letter on a
faint square, and the » is Search's double chevron.

## Right-click menus

| Menu | State |
|---|---|
| The column | Search's (tranduil-column.js), checked 17 Dec 2026 |
| A tab or pin | Search's order and words (tranduil-tabmenu.js), checked 17 Dec 2026; Site Information opens Firefox's Page Info |
| The page, a link, an image, selected words | Search's (tranduil-pagemenu.js), checked with real right-clicks 17 Dec 2026: a link offers Open Link in New Tab, in Split View, in Private Tab, Download Linked File, Copy Link, Copy Clean Link; an image Open Image in New Tab, Download Image, Copy Image, Copy Image Address; selected words Copy and Search; every page back, forward, reload and Inspect Element; a page whose address carries trackers, Copy Clean Link |
| The address field | Firefox's, with Paste and Go; Ctrl+Return opens in a new tab behind, Ctrl+Shift+Return in front, as Search's |

## Settings

One tab, as Search's (Browser.swift:242-256). Every way in opens it, Firefox's pane names mapped to
Search's sections; Firefox's own settings page only from About › Every setting Firefox has.

## Hide Elements

Search's Curtain.swift and Hidden.swift (`zen/veil/`, `zen/tranduil-veil.js`). The page scripts are
carried over with only their names changed; what is hidden is kept per site in `hidden.json` in the
profile and put back by a sheet of the document's own before its first frame. A private tab's own
hiding is for its page only. Ctrl+Shift+H points (the hint at the page's foot, Alt-click for all
like it, up and down arrows for wider and narrower, Ctrl+Z to undo, Esc to finish); Ctrl+Shift+U
opens the list over the page's top right (or top left when more of what is hidden sat on the
right); resting on a row shows that thing again; Restore and Restore all. Settings › Browsing ›
Advanced › Move and resize with Hide Elements. Checked headless 17 Dec 2026 with mouse events made
inside the page and the drawn page's pixels: a click hides and says so; a thing the page keeps on
screen is refused with Search's words; Ctrl+Z brings the last one back; Alt-click took all three
cards alike; Esc ends pointing; a reload keeps them hidden; the list's rows, peek, leaving the list,
and Restore all. Checked 19 Dec 2026 with Move and resize on: the up arrow widened the outline from
a word to its card and to the box around that, the down arrow stepped back in; a drag moved the
outlined thing 50 by 30 and its right edge showed the resize cursor and took it from 200 to 240
wide; both held after a reload.
