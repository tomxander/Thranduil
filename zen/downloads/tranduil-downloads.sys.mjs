/* Tranduil: the downloads door at the column's foot, and the card it opens. The door is there
 * while files come in and five seconds after the last is in, while one is paused or failed, while
 * its card is up, or always if asked for. An arrow at rest; the ring of how far the files have come
 * while they come in, turning when one doesn't say its size; an arrow down once they are in.
 * Downloads opens in a tab of its own unless Settings › General › Open Downloads says otherwise:
 * floating by the button, or in the side panel.
 * As Search's FetchGauge, FetchDoor, FetchGlyph and DownloadsFloat (Fetching.swift:363-379,
 * 742-770, 831-1000; DownloadsFloat.swift; Prefs.swift:177-192).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** How long the door stays once the last download is in. */
export const LINGER = 5000;
/** What the card keeps from its door. */
export const GAP = 18;

/** The door's state from Firefox's downloads: `doneAt` is when the last one came in, or null. */
export function gauge(downloads, doneAt, now) {
  const running = downloads.filter(d => !d.stopped);
  const listed = downloads.some(d => d.stopped && !d.succeeded && (d.hasPartialData || !!d.error));
  if (running.length) {
    let fraction = null;
    if (running.every(d => d.hasProgress && d.totalBytes > 0)) {
      const total = running.reduce((sum, d) => sum + d.totalBytes, 0);
      fraction = running.reduce((sum, d) => sum + d.currentBytes, 0) / total;
    }
    return { showing: true, done: false, fraction, listed };
  }
  if (doneAt != null && now - doneAt < LINGER) {
    return { showing: true, done: true, fraction: 1, listed };
  }
  return { showing: false, done: false, fraction: null, listed };
}

/** Whether the door is in the foot. */
export function doorShows(g, { always, hanging }) {
  return !!(g.showing || g.listed || always || hanging);
}

/** Where Downloads opens: "tab", "float" or "panel". */
export function opening(value) {
  return value === "float" || value === "panel" ? value : "tab";
}

/** The card beside the door, in the window's points: as wide as the side panel, as tall as what it
 * lists up to half the window, on the side away from the column's edge, level with the door's
 * bottom, or its top for a door in the window's top half. Kept inside `room` and never over the
 * door: short of room on that side, it is narrower rather than pushed back onto it.
 * `onLeft`: the column is on the right, so the card stands to the door's left. */
export function cardBox({ button, room, width: asked, windowHeight, content, onLeft }) {
  const least = 120;
  let width = Math.min(asked, Math.max(240, room.right - room.left));
  const most = Math.max(170, windowHeight / 2);
  const height = Math.min(content == null ? most : Math.min(Math.ceil(content), most), room.bottom - room.top);
  const hanging = (button.top + button.bottom) / 2 < windowHeight / 2;
  let left;
  if (onLeft) {
    width = Math.max(least, Math.min(width, button.left - GAP - room.left));
    left = button.left - GAP - width;
  } else {
    width = Math.max(least, Math.min(width, room.right - button.right - GAP));
    left = button.right + GAP;
  }
  let top = hanging ? button.top : button.bottom - height;
  top = Math.max(room.top, Math.min(top, room.bottom - height));
  return { left, top, width, height };
}
