/* Tranduil: what closing a tab does when it is the last one (Search's Browser.close,
 * Browser.swift:7131-7234). The window's side is tranduil-lasttab.js.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/**
 * "window"  the window closes
 * "fresh"   the page closes and one blank tab takes its place
 * "keep"    the blank tab stays, its field emptied
 * "pin"     the blank tab closes and you go back to a pin still open
 * null      nothing special: the tab closes as any other does
 *
 * Each tab is { blank, pinned, grouped, asleep }; `others` are the row's other tabs.
 */
export function onClose({ tab, others, selected, spaces, keepWindow, closeWithPage, newAfterLast }) {
  const empty = keepWindow || spaces > 1 ? "keep" : "window";
  if (!others.length) {
    if (tab.blank) {
      return empty;
    }
    return closeWithPage && !keepWindow ? "window" : "fresh";
  }
  if (!selected || tab.pinned || tab.grouped || others.some(t => !t.pinned && !t.grouped)) {
    return null;
  }
  // Groups are kept as pins are: the window holding them stays open.
  if (others.some(t => !t.pinned)) {
    return tab.blank ? "keep" : "fresh";
  }
  if (tab.blank) {
    return others.some(t => !t.asleep) ? "pin" : empty;
  }
  return newAfterLast ? "fresh" : null;
}
