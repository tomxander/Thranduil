# The address bar always in sight, as Search's (19 Dec 2026)

Tom couldn't find where to type a website. Search's answer is a setting:
Settings › Appearance › Window › **Always show the address bar** (`address.shown`,
AddressLine.swift, Toolbar.swift). Tranduil only has the floating field (Ctrl+L).

## What Search does

- **Off by default.** The address shows when you go to change it, with Cmd+L (AddressLine.swift:5-8).
- **On, it goes in one of two places** (`address.place`, default Sidebar):
  - **Sidebar:** a line at the top of the column, as tall as a tab (28 px), in line with the tabs.
  - **Above the page:** a row of its own across the top of the page card (Toolbar.swift). It holds
    back, forward and reload, then the address line, then the extensions button. It is the column's
    top-row height, centred on the window buttons' line. It stays when the column folds away and
    then keeps a Sidebar button at its start. Back, forward and reload leave the column's top row
    while the row has them.
- **The line:** the page's address in 12 px muted grey, cut in the middle when long. A blank tab
  reads "Search or enter address" in faint grey. The site settings button sits at its end.
- **A click edits in place:** the same field, the address in it to type over, and the suggestions
  hanging under the line rather than in the middle of the page. A click elsewhere, or Escape, puts
  it away.
- **Its own options**, only shown while it is on:
  - Ctrl+L opens the floating field rather than the line (`address.floatingOnCommand`).
  - A click on the line opens the floating field, as Arc's does (`address.floatingOnClick`).
  - Show only the site, with a link before it that copies the whole address (`address.siteOnly`).
  - A toolbar on each page of a split (`address.paneToolbars`).

## How Tranduil does it

Zen already draws a docked address field. Tranduil hides it (look.css: the docked field collapsed
to 0 px) and forces the floating one (`zen.urlbar.behavior` "float").

- A new pref, `tranduil.address.shown` (off), and `tranduil.address.place` ("side" or "page").
- **Sidebar:** show Zen's docked field again at the column's top, restyled to Search's 28 px line.
  Clicking it edits in place, with suggestions under it (Zen's non-floating mode).
- **Above the page:** move the same field into a row over the page card, with back, forward and
  reload before it. Those three leave the column's top row while it is on.
- **Ctrl+L and click options** pick floating or in place per action.
- **Settings:** the switch and its options under Appearance › Window, as Search's.

## Steps

1. Pref, setting and Sidebar place (the docked line, click edits in place). Tests first.
2. Above the page: the row, the buttons moved, the Sidebar button when folded.
3. The options: Ctrl+L floating, click floating, show only the site.
4. Later, its own PR: a toolbar on each page of a split.

Each step is checked headless against Search's numbers (28 px line, 12 px text, row height,
centred on the lights' line) and screenshotted light and dark.
