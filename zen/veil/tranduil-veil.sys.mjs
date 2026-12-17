/* Tranduil: Hide Elements, what is kept (Search's Curtain and Veil, Curtain.swift).
 *
 * Point at a cookie bar, a newsletter overlay, a sidebar of related nonsense: it goes, and it is
 * still gone next time. Everything is remembered by site, as a list of selectors, in hidden.json
 * in the profile, and put back on by a sheet added before the page has drawn a single frame
 * (tranduil-veil-child.sys.mjs). A private tab writes nothing down: what it hides is kept for its
 * page only, in memory.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { setTimeout } from "resource://gre/modules/Timer.sys.mjs";

const CHILD = "resource://tranduil/tranduil-veil-child.sys.mjs";
const PARENT = "chrome://browser/content/zen-styles/tranduil-veil.sys.mjs";

const actors = new Set();
let registered = false;
let saving = false;

/** The name a veil's marks give it on the page, the same from one launch to the next: FNV-1a over
 *  its selector and what it was (Veil.key). */
export function veilKey(veil) {
  let hash = 2166136261;
  for (const byte of new TextEncoder().encode(veil.selector + "\n" + (veil.print ?? ""))) {
    hash = Math.imul(hash ^ byte, 16777619) >>> 0;
  }
  return "v" + hash.toString(36);
}

/** What finds it on the page as hidden: the mark for one that is checked, the selector else. */
export function veilTarget(veil) {
  return veil.print == null ? veil.selector : `[data-tranduil-veiled~="${veilKey(veil)}"]`;
}

/** One thing taken off. Three ids no element has lift the rule above any a page is likely to
 *  write; :is() keeps what was picked whole (Curtain.rule). */
export function hideRule(selector) {
  return `:is(${selector}):not(#tranduil-veiled):not(#tranduil-veiled):not(#tranduil-veiled) { display: none !important; }`;
}

/** One thing moved or resized, with the same weight (Curtain.shapeRule). */
export function shapeRule(selector, shape) {
  const px = v => `${Math.round(v)}px`;
  const parts = [];
  const resized = shape.width != null || shape.height != null;
  const moved = shape.dx != null || shape.dy != null;
  if (resized) {
    parts.push("box-sizing: border-box !important");
  }
  if (shape.width != null) {
    parts.push(`width: ${px(shape.width)} !important`, "max-width: none !important", "min-width: 0 !important", "flex: none !important");
  }
  if (shape.height != null) {
    parts.push(`height: ${px(shape.height)} !important`, "max-height: none !important", "min-height: 0 !important");
  }
  if (moved) {
    parts.push(`translate: ${px(shape.dx ?? 0)} ${px(shape.dy ?? 0)} !important`);
  }
  return `:is(${selector}):not(#tranduil-veiled):not(#tranduil-veiled):not(#tranduil-veiled) { ${parts.join("; ")}; }`;
}

/** Its rule in the site's sheet. One that is checked carries what to check in a comment the page
 *  script reads (Veil.rule). */
export function veilRule(veil) {
  const rule = selector => (veil.shape ? shapeRule(selector, veil.shape) : hideRule(selector));
  if (veil.print == null) {
    return rule(veil.selector);
  }
  // Written with "/" as "\/", as Swift's JSONEncoder does, so no "*/" ends the comment early.
  const guarded = JSON.stringify({ k: veilKey(veil), s: veil.selector, p: veil.print, f: veil.family ?? "" }).replace(/\//g, "\\/");
  return `/*tranduil-guard ${guarded}*/\n` + rule(veilTarget(veil));
}

/** What was done to a moved or resized thing, in words (Veil.Shape.done). */
function done(shape) {
  const moved = shape.dx != null || shape.dy != null;
  const resized = shape.width != null || shape.height != null;
  return moved && resized ? "Moved and resized" : moved ? "Moved" : "Resized";
}

/** `veil` moved or resized, kept with what was done to it before and last in `list`, so Ctrl+Z
 *  takes this change back first. Null when `list` hides it already (Curtain.reshaped). */
export function reshaped(veil, list) {
  if (!veil.shape) {
    return null;
  }
  const old = list.find(v => v.selector == veil.selector);
  if (old && !old.shape) {
    return null;
  }
  const made = { ...veil };
  const before = old?.shape ?? {};
  made.shape = {};
  for (const k of ["width", "height", "dx", "dy"]) {
    const v = veil.shape[k] ?? before[k];
    if (v != null) {
      made.shape[k] = v;
    }
  }
  made.label = done(made.shape) + " · " + veil.label;
  return list.filter(v => v.selector != veil.selector).concat([made]);
}

/** The sheet for a list. Each selector stands alone in its own rule; one may be left out, which
 *  is how a row in the list shows what it offers to bring back (Curtain.css). */
export function sheetFor(list, spared = null) {
  return (list ?? []).filter(v => v.selector != spared).map(veilRule).join("\n");
}

export const TranduilVeil = {
  byHost: {},
  // What a private tab took off its page, kept for that page only (Browser.passingVeils).
  passing: new WeakMap(),

  get file() {
    return PathUtils.join(PathUtils.profileDir, "hidden.json");
  },

  host(uri) {
    if (!uri || !/^https?$/.test(uri.scheme)) {
      return null;
    }
    let host = "";
    try {
      host = uri.host.toLowerCase();
    } catch (e) {
      return null;
    }
    return host ? (host.startsWith("www.") ? host.slice(4) : host) : null;
  },

  veils(host) {
    return host ? this.byHost[host] ?? [] : [];
  },

  css(host, spared = null) {
    return sheetFor(this.veils(host), spared);
  },

  hide(veil, host) {
    const list = this.veils(host);
    if (list.some(v => v.selector == veil.selector)) {
      return;
    }
    this.byHost[host] = list.concat([veil]);
    this.save();
  },

  shape(veil, host) {
    const list = reshaped(veil, this.veils(host));
    if (!list) {
      return;
    }
    this.byHost[host] = list;
    this.save();
  },

  restore(veil, host) {
    const list = this.veils(host).filter(v => v.selector != veil.selector);
    if (list.length) {
      this.byHost[host] = list;
    } else {
      delete this.byHost[host];
    }
    this.save();
  },

  /** The last one back: Ctrl+Z while pointing. */
  undo(host) {
    const list = this.veils(host).slice();
    const last = list.pop();
    if (!last) {
      return null;
    }
    if (list.length) {
      this.byHost[host] = list;
    } else {
      delete this.byHost[host];
    }
    this.save();
    return last;
  },

  restoreAll(host) {
    delete this.byHost[host];
    this.save();
  },

  passingCss(browser) {
    return (this.passing.get(browser) ?? []).map(v => "\n" + veilRule(v)).join("");
  },

  share() {
    const sheets = {};
    for (const host of Object.keys(this.byHost)) {
      sheets[host] = this.css(host);
    }
    Services.ppmm.sharedData.set("tranduil-veils", sheets);
    Services.ppmm.sharedData.flush();
  },

  save() {
    this.share();
    if (saving) {
      return;
    }
    saving = true;
    setTimeout(() => {
      saving = false;
      IOUtils.writeJSON(this.file, this.byHost, { tmpPath: this.file + ".tmp" }).catch(e => console.error("Tranduil: hidden.json not saved", e));
    }, 400);
  },

  /** A site's hidden things as they now stand, into every open page of it in every window, and
   *  a private tab's own too (Browser.reveil). */
  reveil(host) {
    for (const win of Services.wm.getEnumerator("navigator:browser")) {
      for (const browser of win.gBrowser?.browsers ?? []) {
        if (this.host(browser.currentURI) != host) {
          continue;
        }
        this.apply(browser);
      }
    }
  },

  apply(browser) {
    const css = this.css(this.host(browser.currentURI)) + this.passingCss(browser);
    try {
      browser.browsingContext?.currentWindowGlobal?.getActor("TranduilVeil").sendAsyncMessage("Veil:Apply", { css });
    } catch (e) {}
  },

  actor(browser) {
    try {
      return browser.browsingContext?.currentWindowGlobal?.getActor("TranduilVeil") ?? null;
    } catch (e) {
      return null;
    }
  },

  async register() {
    if (registered) {
      return;
    }
    registered = true;
    try {
      this.byHost = (await IOUtils.readJSON(this.file)) ?? {};
    } catch (e) {
      this.byHost = {};
    }
    this.share();
    try {
      ChromeUtils.registerWindowActor("TranduilVeil", {
        parent: { esModuleURI: PARENT },
        child: { esModuleURI: CHILD, events: { DOMDocElementInserted: { capture: true } } },
        matches: ["http://*/*", "https://*/*"],
        messageManagerGroups: ["browsers"],
        // What the page's process says is only ever a pick to be checked and kept, or a reason
        // it couldn't be made; nothing else is taken from it.
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {}
  },
};

export class TranduilVeilParent extends JSWindowActorParent {
  actorCreated() {
    actors.add(this);
  }

  didDestroy() {
    actors.delete(this);
  }

  receiveMessage(message) {
    const browser = this.browsingContext.top.embedderElement;
    if (!browser || message.name != "Veil:Said") {
      return;
    }
    // To the window the tab is in (tranduil-veil.js), which takes it from here. Its own handler
    // isn't reachable from this module, so it is told, as Firefox's windows are told things.
    Services.obs.notifyObservers(browser, "tranduil-veil-said", JSON.stringify(message.data ?? {}));
  }
}
