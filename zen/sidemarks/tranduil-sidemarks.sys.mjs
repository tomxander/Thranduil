/* Tranduil: the bookmarks bar in the column (Settings › Appearance › Show the bookmarks bar in the
 * sidebar). At the top of the column in every space, under the pins: a row for each bookmark and
 * folder on the bar, and a line under them. A bookmark opens as it does from the bar; a folder opens
 * in place, what it holds set in under it.
 * As Search's SideBookmarks (BookmarksBar.swift:328-560; Prefs.swift:1832-1859).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** How far a line one folder deeper is set in, and the chevron's room before every row. */
export const INDENT = 14;
export const GUTTER = 16;

/** In the column only with tabs in the column, the bookmarks bar shown, and the switch on. */
export function shows({ vertical, visibility, on }) {
  return !!vertical && !!on && visibility !== "never";
}

/** What it draws, a row each: the bar's bookmarks and folders, an open folder's own straight after
 * it, a level in. */
export function lines(roots, open) {
  const out = [];
  const walk = (nodes, depth) => {
    for (const node of nodes) {
      out.push({ node, depth });
      if (node.folder && open.has(node.guid)) {
        walk(node.children ?? [], depth + 1);
      }
    }
  };
  walk(roots, 0);
  return out;
}
