/* Tranduil: what a coding agent may do, as Search's AgentConsent and AgentRules (AgentControl.swift).
 * Plain functions with no window or socket, so their rules are tested on their own
 * (tests/js/agents.test.mjs). docs/agents.md says how it all fits.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

/** Search's numbers: at most 16 connections; 10 s of quiet after Don't Allow, Stop or a question
 *  left unanswered; idle after 8 s asked nothing; let go after 5 minutes. */
export const LIMITS = { most: 16, quiet: 10000, idle: 8000, letGo: 300000 };

/** Where one connection stands with you. */
export class Consent {
  state = "connected";
  /** "Let it see my open tabs", ticked when it was allowed. */
  seesTabs = false;

  /** It said who it is: the question goes up. Once. */
  hello() {
    if (this.state != "connected") {
      return false;
    }
    this.state = "asking";
    return true;
  }

  /** Your answer, only to a question that is up. */
  answer(allow, seesTabs) {
    if (this.state != "asking") {
      return;
    }
    this.state = allow ? "allowed" : "refused";
    this.seesTabs = !!(allow && seesTabs);
  }

  end() {
    this.state = "ended";
    this.seesTabs = false;
  }

  /** What a request may do now: { go }, { wait }, or { refuse: code }. */
  verdict(verb) {
    switch (this.state) {
      case "connected":
        return verb == "hello" ? { go: true } : { refuse: "hello_first" };
      case "asking":
        return { wait: true };
      case "allowed":
        return verb == "hello" ? { refuse: "said_hello" } : { go: true };
      case "refused":
        return { refuse: "not_allowed" };
      default:
        return { refuse: "stopped" };
    }
  }

  /** A tab of its own it may read and drive; one of yours only read, and only if you said so. */
  may(use, own) {
    if (this.state != "allowed") {
      return false;
    }
    return own || (use == "read" && this.seesTabs);
  }
}

/** Who may connect: not past 16 at once, nor while it is quiet after a refusal. */
export class Gate {
  #quietUntil = 0;

  mayConnect(count, now) {
    return count < LIMITS.most && now >= this.#quietUntil;
  }

  /** Don't Allow, Stop, or a question left unanswered. */
  refused(now) {
    this.#quietUntil = now + LIMITS.quiet;
  }
}

/** An address to open or go to: http or https, with a host, no name or password; a bare host is
 *  https. The address as text, or null. */
export function address(text) {
  const trimmed = String(text ?? "").trim();
  if (!trimmed || /\s/.test(trimmed)) {
    return null;
  }
  let url = null;
  try {
    url = new URL(trimmed);
  } catch (e) {
    // Not an address on its own.
  }
  if ((!url || !url.host) && !trimmed.includes(":")) {
    try {
      url = new URL("https://" + trimmed);
    } catch (e) {
      return null;
    }
  }
  if (!url || !["http:", "https:"].includes(url.protocol) || !url.hostname || url.username || url.password) {
    return null;
  }
  return url.href;
}

/** Whether a page in an agent's tab may go somewhere by itself: the web, and the blank and made
 *  pages the web makes; never Tranduil's own pages, a file, or a link for another app. */
export function mayLoad(href) {
  const text = String(href ?? "");
  if (/^about:blank(?:[?#]|$)/i.test(text)) {
    return true;
  }
  const scheme = text.match(/^([a-z][a-z0-9+.-]*):/i)?.[1]?.toLowerCase();
  return ["http", "https", "blob", "data"].includes(scheme);
}

const NAMED = {
  enter: "Enter", return: "Enter", tab: "Tab", escape: "Escape", esc: "Escape", backspace: "Backspace",
  delete: "Delete", arrowup: "ArrowUp", arrowdown: "ArrowDown", arrowleft: "ArrowLeft",
  arrowright: "ArrowRight", home: "Home", end: "End", pageup: "PageUp", pagedown: "PageDown", space: " ",
};

/** A key to press: a named key, or one character, after shift+ or alt+; ctrl+ only before a named
 *  key, as Search's: with a letter it is a command (copy, paste, close), and those are yours.
 *  Never the Windows key. { key, code, shift, alt, ctrl } or null. */
export function key(spec) {
  let parts = String(spec ?? "").split("+");
  if (String(spec).endsWith("++")) {
    parts = [...parts.slice(0, -2), "+"];
  }
  const last = parts.pop();
  if (!last) {
    return null;
  }
  const mods = { shift: false, alt: false, ctrl: false };
  for (const part of parts) {
    const word = part.toLowerCase();
    if (word == "shift") {
      mods.shift = true;
    } else if (["alt", "opt", "option"].includes(word)) {
      mods.alt = true;
    } else if (["ctrl", "control"].includes(word)) {
      mods.ctrl = true;
    } else {
      return null;
    }
  }
  const named = NAMED[last.toLowerCase()];
  if (named) {
    return { key: named, code: named == " " ? "Space" : named, ...mods };
  }
  const chars = [...last];
  if (chars.length != 1 || mods.ctrl || /[\p{C}\n\r]/u.test(last)) {
    return null;
  }
  return { key: last, code: "", ...mods };
}

/** A field whose value never leaves the page: a password, a card's, a one-time code. */
export function secretField({ type, autocomplete } = {}) {
  if (String(type).toLowerCase() == "password") {
    return true;
  }
  const words = String(autocomplete ?? "").toLowerCase().split(/\s+/);
  return words.some(w => w.startsWith("cc-") || w == "one-time-code" || w == "current-password" || w == "new-password");
}

/** The name a client gives itself, as shown in the question: printable, short, never empty, and
 *  no quotation marks of its own (the question puts it in quotes). */
export function clientName(text) {
  const plain = [...String(text ?? "")].filter(c => !/[\p{C}“”"]/u.test(c)).join("").replace(/\s+/g, " ").trim();
  return plain ? [...plain].slice(0, 40).join("") : "A program";
}

// Named like a password, a code or a token (Search's AgentRules.url).
const SECRET_NAME = /pass|pwd|^pw\d*$|^p$|^pwd?\d*$|mdp|kennwort|contrase|senha|parol|wachtwoord|losen|salasana|haslo|otp|code|token|secret|auth|key|session|sig|cvc|cvv|card|pin$/i;

function redactPairs(text) {
  return text.split("&").map(pair => {
    const at = pair.indexOf("=");
    if (at < 0) {
      return pair;
    }
    let name = pair.slice(0, at);
    try {
      name = decodeURIComponent(name.replace(/\+/g, " "));
    } catch (e) {
      // Kept as it is.
    }
    return pair.slice(at + 1) && SECRET_NAME.test(name) ? `${pair.slice(0, at)}=redacted` : pair;
  }).join("&");
}

/** An address as an agent is given it: the values of anything in its query or fragment named like a
 *  password, a code or a token taken out. A sign-in sent by GET, or a link back from one, carries
 *  them there. */
export function redactAddress(text) {
  const href = String(text ?? "");
  const hash = href.indexOf("#");
  let head = hash < 0 ? href : href.slice(0, hash);
  let fragment = hash < 0 ? null : href.slice(hash + 1);
  const query = head.indexOf("?");
  if (query >= 0) {
    head = head.slice(0, query + 1) + redactPairs(head.slice(query + 1));
  }
  // access_token=… after the #, as OAuth hands it back.
  if (fragment != null && fragment.includes("=")) {
    fragment = redactPairs(fragment);
  }
  return fragment == null ? head : `${head}#${fragment}`;
}

/** Every address in a piece of text so redacted; a sentence's own full stop after it kept. */
export function scrubbed(text) {
  return String(text ?? "").replace(/[a-zA-Z][a-zA-Z0-9+.-]*:\/\/[^\s"'<>]+/g, found => {
    const tail = found.match(/[.,;:!?)]+$/)?.[0] ?? "";
    return redactAddress(found.slice(0, found.length - tail.length)) + tail;
  });
}

/** Text an agent may type: no control characters but tab and newline. ctrl+k is "\u000b" and
 *  ctrl+y "\u0019" by another name. */
export function typeable(text) {
  return !/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(String(text ?? ""));
}

/** A click on the question counts only once it has been up half a second: a click already on its
 *  way when it rose is not an answer (Search's isClick, `after`). */
export function settled(shownAt, clickedAt) {
  return clickedAt - shownAt >= 500;
}

/** The secret compared whole, the same time whatever matches. */
export function sameSecret(given, secret) {
  if (typeof given != "string" || typeof secret != "string" || given.length != secret.length) {
    return false;
  }
  let differ = 0;
  for (let i = 0; i < secret.length; i++) {
    differ |= given.charCodeAt(i) ^ secret.charCodeAt(i);
  }
  return differ == 0;
}

/** A picture's width, as Search's shot: 200 to 2560, or the tab's own (null). */
export function shotWidth(width) {
  if (width == null || typeof width != "number" || !Number.isFinite(width)) {
    return null;
  }
  return Math.min(Math.max(width, 200), 2560);
}

/** Where a picture is painted black: each box (CSS pixels of the view) in the picture's pixels, rounded
 * outwards and kept inside it; boxes outside it, or not boxes, dropped. [x, y, width, height]. */
export function paintedBoxes(boxes, scale, width, height) {
  const out = [];
  for (const box of Array.isArray(boxes) ? boxes : []) {
    if (!Array.isArray(box) || box.length != 4 || !box.every(n => Number.isFinite(n))) {
      continue;
    }
    const left = Math.max(0, Math.floor(box[0] * scale));
    const top = Math.max(0, Math.floor(box[1] * scale));
    const right = Math.min(width, Math.ceil((box[0] + box[2]) * scale));
    const bottom = Math.min(height, Math.ceil((box[1] + box[3]) * scale));
    if (right > left && bottom > top) {
      out.push([left, top, right - left, bottom - top]);
    }
  }
  return out;
}
