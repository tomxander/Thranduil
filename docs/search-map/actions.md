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

Not yet: Darken (Ctrl+Shift+D), Hide Elements (Ctrl+Shift+H) and Hidden on This Site
(Ctrl+Shift+U) wait for those features; focusing a split's left or right page (Search gives it no
key either).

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
