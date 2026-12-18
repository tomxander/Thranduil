/* Tranduil: private tabs in one private window, as Search's Settings › Tabs › Open private tabs in a
 * separate window. Firefox keeps private browsing to whole windows (a page's browsing context can
 * only be made private before it starts), so a private tab among regular ones would need the engine
 * changed; Search's own choice of one private window is what Tranduil has. New Private Tab
 * (Ctrl+Shift+N) and Open Link in Private Tab put a tab there: in that window, if it's this one or
 * one is open, and a new private window only when none is. Never two empty private tabs.
 * As Search's newShyTab and withPrivateTabDestination (Browser.swift:9252-9300).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** Where a private tab asked for in `current` goes: `current` if it is private, else the private
 *  window most recently in front (`windows` front to back), or null for a new one. */
export function privateWindow(current, windows) {
  if (current.private && !current.closed && !current.popup) {
    return current;
  }
  return windows.find(w => w.private && !w.closed && !w.popup) ?? null;
}

/** An empty private tab nothing has been typed into, to use again; or null. */
export function emptyPrivateTab(tabs) {
  return tabs.find(t => t.blank && !t.typed) ?? null;
}
