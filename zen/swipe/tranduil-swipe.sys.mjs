/* Tranduil: on a tab a page opened (a target="_blank" link, window.open), back from the page it
 * opened on is back to before it existed, so a swipe there closes it and lands on the tab viewed
 * before. Pages clicked through in the tab go back as usual first. Not on a pin or in a small
 * window. Only the swipe: a mouse's back button does nothing there. The swipe's disc shows a
 * cross instead of the arrow.
 * As Search's armSwipeClose and Pull.leaves (Browser.swift:6886-6910; Swipe.swift:226-229;
 * Stage.swift:220; SettingsIndex.swift:568-571).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** Whether a swipe back closes the tab rather than going back. */
export function closesOnBack({ on, fromPage, pinned, essential, empty, canGoBack, popup }) {
  return !!on && !!fromPage && !pinned && !essential && !empty && !canGoBack && !popup;
}

/** The tab viewed last before `closing`, or null. */
export function viewedBefore(tabs, closing) {
  let best = null;
  for (const tab of tabs) {
    if (tab !== closing && (!best || tab.lastAccessed > best.lastAccessed)) {
      best = tab;
    }
  }
  return best;
}

/** A cross in place of Firefox's arrow, in the middle of the swipe's disc (66 by 66, the arrow's
 * middle at 33, 33.39), drawn as the arrow is: a filled shape of the same weight. */
export const CROSS = "M30.21 36.83L29.56 36.18L32.35 33.39L29.56 30.60L30.21 29.95L33.00 32.74L35.79 29.95L36.44 30.60L33.65 33.39L36.44 36.18L35.79 36.83L33.00 34.04Z";

/** How long a swipe is held, armed, before the pages that way appear (Tab.swift:5185, 0.45 s). */
export const HOLD = 450;

/**
 * The pages a held swipe offers (Swipe.swift:300-304): those back from `index`, or forward, nearest
 * first, each with its place in the history. A page without a title shows its address.
 *
 * @param {{title: string, url: string}[]} entries - The tab's history, oldest first.
 * @param {number} index - The page on screen.
 * @param {boolean} back
 * @returns {{index: number, title: string, url: string}[]}
 */
export function stopsThatWay(entries, index, back) {
  const stops = [];
  const step = back ? -1 : 1;
  for (let i = index + step; i >= 0 && i < entries.length; i += step) {
    const { title, url } = entries[i];
    stops.push({ index: i, title: title || url, url });
  }
  return stops;
}
