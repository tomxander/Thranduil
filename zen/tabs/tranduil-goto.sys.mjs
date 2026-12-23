/* Tranduil: the address in the words selected on a page, for Go to in its right-click menu, as
 * Search reads it (GoToSelection.swift:72-226, Address.swift:43-154): the words whole first, then
 * the one address among them. No browser parts here, so node can test it.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

const MOST = 2048;
const TITLE = 40;
const PAIRS = { "(": ")", "[": "]", "<": ">", "{": "}", '"': '"', "'": "'", "“": "”", "‘": "’", "«": "»" };
const CLOSERS = Object.fromEntries(Object.entries(PAIRS).map(([open, close]) => [close, open]));
const count = (text, mark) => text.split(mark).length - 1;

/** Quotes, brackets and sentence marks prose puts round an address, taken off its ends. A closing
 * bracket stays when the address opened one. */
export function trimmed(text) {
  let s = text;
  for (;;) {
    const first = s[0];
    const last = s.at(-1);
    if (!s) {
      return s;
    }
    if (s.length > 1 && PAIRS[first] && PAIRS[first] == last) {
      s = s.slice(1, -1);
    } else if (".,;:!?".includes(last)) {
      s = s.slice(0, -1);
    } else if (CLOSERS[last] && (CLOSERS[last] == last ? count(s, last) % 2 == 1 : count(s, last) > count(s, CLOSERS[last]))) {
      s = s.slice(0, -1);
    } else if (PAIRS[first] && (PAIRS[first] == first ? count(s, first) % 2 == 1 : count(s, first) > count(s, PAIRS[first]))) {
      s = s.slice(1);
    } else {
      return s;
    }
  }
}

function octets(host) {
  const parts = host.split(".");
  return parts.length == 4 && parts.every(p => /^\d{1,3}$/.test(p) && Number(p) < 256) ? parts.map(Number) : null;
}

function looksLikeHost(host) {
  if (host == "localhost" || octets(host)) {
    return true;
  }
  const labels = host.split(".");
  return labels.length >= 2 &&
    labels.every(l => /^[\p{L}\p{M}\p{N}-]+$/u.test(l) && !l.startsWith("-") && !l.endsWith("-")) &&
    /^(xn--[a-z0-9-]+|[\p{L}\p{M}]{2,})$/u.test(labels.at(-1));
}

/** A place that has no certificate, so plain http: this PC, the home or office network. */
function local(host) {
  const ip = octets(host);
  return host == "localhost" || host.endsWith(".localhost") || host == "127.0.0.1" || host == "0.0.0.0" ||
    ["local", "lan", "home", "home.arpa", "localdomain", "internal"].some(n => host.endsWith(`.${n}`)) ||
    (!!ip && (ip[0] == 10 || (ip[0] == 192 && ip[1] == 168) || (ip[0] == 172 && ip[1] >= 16 && ip[1] <= 31)));
}

function web(text) {
  const url = URL.parse(text);
  return url && /^https?:$/.test(url.protocol) && url.hostname ? url.href : null;
}

const headOf = text => text.split(/[/?#]/, 1)[0];
const hostOf = text => headOf(text).split(":", 1)[0].toLowerCase();

function whole(text) {
  let s = text;
  if (/[\r\n]/.test(s)) {
    // An address the page wrapped: no spaces, only the break.
    const lines = s.split(/[\r\n]+/).map(l => l.trim());
    if (lines.some(l => /\s/.test(l))) {
      return null;
    }
    s = lines.join("");
  }
  s = trimmed(s);
  if (!s || /\s/.test(s)) {
    return null;
  }
  if (s.includes("://")) {
    return web(s);
  }
  if (headOf(s).includes("@")) {
    return null;
  }
  if (s.startsWith("[::1]")) {
    return web(`http://${s}`);
  }
  const host = hostOf(s);
  return looksLikeHost(host) ? web(`${local(host) ? "http" : "https"}://${s}`) : null;
}

/** The address the words are, or the one address in them; null for none, or for two or more.
 * `known` says whether a host ends in a real public suffix: a bare word among others must. */
export function addressIn(selection, known) {
  const text = (selection ?? "").trim();
  if (!text || text.length > MOST) {
    return null;
  }
  const all = whole(text);
  if (all) {
    return all;
  }
  const found = new Set();
  for (const word of text.split(/\s+/)) {
    const w = trimmed(word);
    const host = hostOf(w);
    if (w.includes("://") || host == "localhost" || octets(host) || (looksLikeHost(host) && known(host))) {
      const url = whole(w);
      if (url) {
        found.add(url);
      }
    }
  }
  return found.size == 1 ? [...found][0] : null;
}

/** On a link, the words selected must be on that link: ones left elsewhere are no part of its menu. */
export function onThatLink(selection, linkText) {
  const flat = text => (text ?? "").replace(/\s+/g, " ").trim();
  const words = flat(selection);
  const link = flat(linkText);
  return !!words && !!link && (link.includes(words) || words.includes(link));
}

/** Go to example.com/docs: no scheme, no lone "/", cut in the middle when long. */
export function goToTitle(url) {
  let shown = url.replace(/^[a-z]+:\/\//i, "");
  if (shown.indexOf("/") == shown.length - 1) {
    shown = shown.slice(0, -1);
  }
  if (shown.length > TITLE) {
    shown = `${shown.slice(0, TITLE / 2)}…${shown.slice(-(TITLE / 2 - 1))}`;
  }
  return `Go to ${shown}`;
}
