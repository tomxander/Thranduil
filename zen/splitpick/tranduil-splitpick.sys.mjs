/* Tranduil: the open tabs an empty page of a split can take (Search's OpenTabs, SplitView.swift:
 * 424-523). Under the field, until something is typed: "Or bring in an open tab" and up to six
 * tabs, most recently used first; a click brings one in and the empty page goes.
 *
 * The pure parts, so node can test them (tests/js/splitpick.test.mjs); tranduil-splitpick.js draws.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

export const LIMIT = 6;
const FIELD = 560; // Metrics.fieldWidth

/** The tabs the empty page can take: not itself, not a page of its pair, not blank, the same
 *  private-ness, most recently used first. Each tab: { id, touched, blank, private, inPair }. */
export function candidates(tabs, empty) {
  return tabs
    .filter(t => t.id !== empty.id && !t.inPair && !t.blank && t.private == empty.private)
    .sort((a, b) => b.touched - a.touched)
    .slice(0, LIMIT);
}

/** Where the list goes over the empty page's box: as wide as the field, min(560, width − 28),
 *  centred, its top 10 under the page's middle. */
export function listBox(pane) {
  const width = Math.min(FIELD, Math.max(0, pane.width - 28));
  return {
    left: Math.round(pane.left + (pane.width - width) / 2),
    top: Math.round(pane.top + pane.height / 2 + 10),
    width: Math.round(width),
  };
}
