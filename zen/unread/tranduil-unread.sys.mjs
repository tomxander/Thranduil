/* Tranduil: what a page says is waiting for you, read off the front of its title the way
 * WhatsApp, Messenger, X and Discord put it there: "(3) WhatsApp", "(12+) ...". A pin shows its
 * icon and never its title, so the count hangs from the icon as a badge (tranduil-unread.js).
 * Only a count at the very front, in brackets: a number further along is as likely to be a year.
 * As Search's Unread (UnreadBadge.swift:1-25).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** The count as the badge shows it, null for none: "3", "12+", "99+". */
export function count(title) {
  const text = String(title ?? "").trim();
  if (!text.startsWith("(")) {
    return null;
  }
  const close = text.indexOf(")");
  if (close < 0) {
    return null;
  }
  let inside = text.slice(1, close).trim();
  const more = inside.endsWith("+");
  if (more) {
    inside = inside.slice(0, -1);
  }
  if (inside.length < 1 || inside.length > 5 || !/^[0-9]+$/.test(inside)) {
    return null;
  }
  const n = Number(inside);
  if (n <= 0) {
    return null;
  }
  if (n > 99) {
    return "99+";
  }
  return more ? `${n}+` : `${n}`;
}
