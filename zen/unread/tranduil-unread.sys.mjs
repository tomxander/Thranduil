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

/** Webmail that says its unread count inside its title (PinPreview.swift:23-26). */
const MAIL_HOSTS = new Set(["mail.google.com", "outlook.live.com", "outlook.office.com", "outlook.office365.com",
  "mail.proton.me", "app.fastmail.com", "mail.yahoo.com", "mail.zoho.com", "app.hey.com"]);

/** What a page's title says is waiting, for the hover card (PinPreview.swift:28-40): the count at
 * its front, or a mailbox's own way of saying it, "Inbox (3) – … – Gmail". Null for none. */
export function waiting(title, host) {
  const front = count(title);
  if (front) {
    return front;
  }
  const name = String(host ?? "").toLowerCase();
  if (!MAIL_HOSTS.has(name)) {
    return null;
  }
  const text = String(title ?? "");
  // The mailbox's own part, before the account and the site's name.
  const part = text.split(" - ")[0].split(" – ")[0];
  const open = part.indexOf("(");
  const close = open < 0 ? -1 : part.indexOf(")", open);
  if (close < 0) {
    return null;
  }
  const inside = part.slice(open + 1, close).replace(/[,.  ]/g, "");
  return count(`(${inside})`);
}

/** The site a card names (SiteCard.swift:421-427): the host without "www.", "File" for a file on
 * this PC, else the scheme. Null for no address. */
export function site(spec) {
  if (!spec) {
    return null;
  }
  let url;
  try {
    url = new URL(spec);
  } catch (e) {
    return null;
  }
  if (url.hostname) {
    return url.hostname.startsWith("www.") ? url.hostname.slice(4) : url.hostname;
  }
  if (url.protocol == "file:") {
    return "File";
  }
  return url.protocol.replace(/:$/, "") || spec;
}
