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

/* ---------- "Always allow" (AgentTrust.swift) ----------
 * What is remembered is never the name a client gives itself, which is its own word. It is the program
 * that started the client (Claude Code's claude.exe, which runs tranduil-mcp under Python) as Windows
 * checks its signature: the file's name and who signed it, with the name the client gave beside it.
 * Python itself is never enough: anything can run it. */

/** Remembered for this long after it was granted, and this long after it was last let in. */
export const TRUST = { lasts: 30 * 86400000, idleLasts: 7 * 86400000 };

/** The only programs an agent can be remembered as started by, each signed by its maker: not a list of
 * what to keep out (terminals, editors, shells and interpreters all run anything they are given) but of
 * what to let in. Codex's CLI isn't here: it ships unsigned through npm, as on the Mac. */
export const AGENT_PROGRAMS = [{ name: "claude.exe", signer: "Anthropic, PBC" }];

function programName(path) {
  return String(path ?? "").split(/[\\/]/).pop();
}

/** Why a launcher can't be remembered, or null when it can. */
export function launcherRefusal(launcher, programs = AGENT_PROGRAMS) {
  if (!launcher) {
    return "Tranduil couldn't tell which program started it";
  }
  const name = programName(launcher.path);
  const called = name || "the program that started it";
  if (!launcher.signed || !launcher.signer) {
    return `${called}, which started it, isn't signed`;
  }
  const known = programs.some(p => p.name.toLowerCase() == name.toLowerCase() && p.signer == launcher.signer);
  return known ? null : `it was started by ${called}, which isn't an agent's own program Tranduil knows`;
}

/** What a launcher is remembered by, once it can be. */
export function requirementOf(launcher, programs = AGENT_PROGRAMS) {
  if (launcherRefusal(launcher, programs) != null) {
    return null;
  }
  return `${programName(launcher.path).toLowerCase()} signed by ${launcher.signer}`;
}

function validEntry(e) {
  return e && typeof e == "object" && typeof e.client == "string" && typeof e.requirement == "string" &&
    Number.isFinite(e.added) && Number.isFinite(e.used);
}

/** The agents you said to always allow. `save` is told each new list. */
export class Trust {
  constructor(entries = [], save = () => {}, now = Date.now()) {
    this.save = save;
    const found = Array.isArray(entries) ? entries.filter(validEntry) : [];
    this.remembered = found.filter(e => !Trust.expired(e, now)).map(e => ({ ...e, id: Trust.id(e) }));
    if (this.remembered.length != found.length) {
      this.save(this.remembered);
    }
  }

  static id(entry) {
    return `${entry.client}\n${entry.requirement}`;
  }

  static expires(entry) {
    return Math.min(entry.added + TRUST.lasts, entry.used + TRUST.idleLasts);
  }

  static expired(entry, now) {
    return now >= Trust.expires(entry);
  }

  #keep(next) {
    this.remembered = next;
    this.save(next);
  }

  /** Remembered as allowed from now on: only a launcher that can be. */
  remember(client, launcher, now = Date.now(), programs = AGENT_PROGRAMS) {
    const requirement = requirementOf(launcher, programs);
    if (!requirement) {
      return false;
    }
    const entry = { client, requirement, signer: launcher.signer, path: launcher.path, added: now, used: now };
    entry.id = Trust.id(entry);
    this.#keep([...this.remembered.filter(e => Trust.id(e) != Trust.id(entry)), entry]);
    return true;
  }

  /** Stopped: asked again from now on, until "Always allow" is ticked for it again. */
  suspend(client, alsoId = null) {
    if (!this.remembered.some(e => e.client == client || Trust.id(e) == alsoId)) {
      return;
    }
    this.#keep(this.remembered.map(e => (e.client == client || Trust.id(e) == alsoId ? { ...e, suspended: true } : e)));
  }

  /** "Always allow" ticked again: what was suspended under that name is let in again next time. */
  resume(client) {
    if (!this.remembered.some(e => e.client == client && e.suspended)) {
      return;
    }
    this.#keep(this.remembered.map(e => {
      if (e.client != client) {
        return e;
      }
      const { suspended, ...rest } = e;
      return rest;
    }));
  }

  forget(id) {
    this.#keep(this.remembered.filter(e => Trust.id(e) != id));
  }

  forgetAll() {
    this.#keep([]);
  }

  /** Last let in now, from where. */
  used(id, path, now = Date.now()) {
    this.#keep(this.remembered.map(e => (Trust.id(e) == id ? { ...e, used: now, path: path || e.path } : e)));
  }

  /** The entry that lets a connection in without asking, if one does: the same name, and the program
   * that started it one that can be remembered, by the same requirement. */
  match(client, launcher, now = Date.now(), programs = AGENT_PROGRAMS) {
    const requirement = requirementOf(launcher, programs);
    if (!requirement) {
      return null;
    }
    return this.remembered.find(e => e.client == client && e.requirement == requirement && !e.suspended &&
      !Trust.expired(e, now)) ?? null;
  }
}

