/* Tranduil: dark pages, Tranduil's side (Search's Dusk class and DuskRelay, Dusk.swift).
 *
 * Off unless turned on in Settings › Appearance, and only ever while Tranduil is dark (the page
 * script checks its page's prefers-color-scheme, which follows Tranduil). Ctrl+Shift+D switches it
 * off, or on, for the site you're on, and is kept; Ctrl+Alt+Shift+D pauses it everywhere until
 * pressed again or Tranduil quits.
 *
 * What each document needs is put in shared data that every content process reads as a page
 * starts (tranduil-dusk-child.sys.mjs). The sites someone switched against what was measured are
 * kept in a pref; what each site measured this session is kept only in memory, as Search keeps it:
 * written down, it would be a list of every site visited, outside History and its Clear.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { setTimeout, clearTimeout } from "resource://gre/modules/Timer.sys.mjs";

const ON = "tranduil.dusk.on";
const SITES = "tranduil.dusk.sites";
const MODE = "tranduil.dusk.mode";
// A page's process can't load the browser's own chrome:// files, so the same folder is given a
// resource:// address too, as Firefox's own page-side modules have.
const CHILD = "resource://tranduil/tranduil-dusk-child.sys.mjs";
const PARENT = "chrome://browser/content/zen-styles/tranduil-dusk.sys.mjs";

const actors = new Set();
// Per tab: { dusked, native } as its page last said (Tab.dusked, Tab.duskNative).
const tabs = new WeakMap();
let registered = false;
let publishing = null;

function readSites() {
  try {
    const sites = JSON.parse(Services.prefs.getStringPref(SITES, "{}"));
    return sites && typeof sites == "object" ? sites : {};
  } catch (e) {
    return {};
  }
}

export const TranduilDusk = {
  /** For now, not for good: forgotten when Tranduil quits. */
  paused: false,
  /** What each site measured this session: true, dark by itself. */
  seen: new Map(),

  get on() {
    return Services.prefs.getBoolPref(ON, false);
  },

  get sites() {
    return readSites();
  },

  get active() {
    return this.on && !this.paused;
  },

  /** The same host the hidden elements are kept by: no www. */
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
    if (!host) {
      return null;
    }
    return host.startsWith("www.") ? host.slice(4) : host;
  },

  /** A tab's page, as it last said: { dusked, native }. */
  state(browser) {
    return tabs.get(browser) ?? { dusked: false, native: null };
  },

  pause(paused) {
    if (this.paused == paused) {
      return;
    }
    this.paused = paused;
    this.publish();
  },

  /** `native`: what the page measured, true for dark by itself, null when not measured yet. A
   *  choice that agrees with the measuring isn't kept. */
  choose(darkened, host, native) {
    const sites = readSites();
    const measured = host != "docs.google.com" && !(native ?? false);
    if (darkened == measured) {
      delete sites[host];
    } else {
      sites[host] = darkened;
    }
    // The pref observer publishes.
    Services.prefs.setStringPref(SITES, JSON.stringify(sites));
  },

  saw(host, dark) {
    if (this.seen.get(host) === dark) {
      return;
    }
    this.seen.set(host, dark);
    // Only for the site's next page: no need to tell the pages up now.
    clearTimeout(publishing);
    publishing = setTimeout(() => this.share(), 200);
  },

  share() {
    Services.ppmm.sharedData.set("tranduil-dusk", {
      on: this.on,
      paused: this.paused,
      sites: readSites(),
      seen: Object.fromEntries(this.seen),
      mode: Services.prefs.getStringPref(MODE, "colours"),
    });
    Services.ppmm.sharedData.flush();
  },

  /** The darkening as it now stands, into every page up now (Browser.redusk). */
  publish() {
    this.share();
    for (const actor of actors) {
      try {
        actor.sendAsyncMessage("Dusk:Update");
      } catch (e) {}
    }
    this.changed();
  },

  /** Ctrl+Shift+D for a tab: kept for the site; in a private tab, for this page alone. */
  dusk(on, browser) {
    const host = this.host(browser.currentURI);
    if (!host) {
      return;
    }
    if (browser.browsingContext?.usePrivateBrowsing) {
      browser.browsingContext.currentWindowGlobal?.getActor("TranduilDusk").sendAsyncMessage("Dusk:Force", { on });
      return;
    }
    this.choose(on, host, this.state(browser).native);
  },

  changed(browser = null) {
    Services.obs.notifyObservers(browser, "tranduil-dusk-changed");
  },

  register() {
    if (registered) {
      return;
    }
    registered = true;
    const folder = Cc["@mozilla.org/chrome/chrome-registry;1"].getService(Ci.nsIChromeRegistry)
      .convertChromeURL(Services.io.newURI("chrome://browser/content/zen-styles/"));
    Services.io.getProtocolHandler("resource").QueryInterface(Ci.nsIResProtocolHandler)
      .setSubstitution("tranduil", folder);
    try {
      ChromeUtils.registerWindowActor("TranduilDusk", {
        parent: { esModuleURI: PARENT },
        child: { esModuleURI: CHILD, events: { DOMDocElementInserted: { capture: true } } },
        matches: ["http://*/*", "https://*/*"],
        allFrames: true,
        messageManagerGroups: ["browsers"],
        // The page's process is untrusted: what it says (Dusk:Told) is only ever taken as a few
        // true-or-false answers about its own page.
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {
      // Registered already, by another window of this session.
    }
    Services.prefs.addObserver(ON, () => this.publish());
    Services.prefs.addObserver(SITES, () => this.publish());
    Services.prefs.addObserver(MODE, () => this.publish());
    this.share();
  },
};

export class TranduilDuskParent extends JSWindowActorParent {
  actorCreated() {
    actors.add(this);
  }

  didDestroy() {
    actors.delete(this);
  }

  #browser() {
    return this.browsingContext.top.embedderElement;
  }

  receiveMessage(message) {
    const browser = this.#browser();
    if (!browser) {
      return;
    }
    if (message.name == "Dusk:Fresh") {
      const was = tabs.get(browser);
      tabs.set(browser, { dusked: false, native: null });
      if (was?.dusked) {
        TranduilDusk.changed(browser);
      }
      return;
    }
    if (message.name != "Dusk:Told") {
      return;
    }
    const said = message.data ?? {};
    // A frame asking whether its page is darkened: told now, and again whenever that changes.
    if (this.browsingContext.parent) {
      if (said.frame) {
        this.sendAsyncMessage("Dusk:Top", { on: TranduilDusk.state(browser).dusked });
      }
      return;
    }
    const state = { ...TranduilDusk.state(browser) };
    if (said.known) {
      state.native = !!said.dark;
      // A private tab remembers nothing, not even this.
      const host = TranduilDusk.host(browser.currentURI);
      if (host && !this.browsingContext.usePrivateBrowsing) {
        TranduilDusk.saw(host, !!said.dark);
      }
    }
    const on = !!said.on;
    const moved = state.dusked != on;
    state.dusked = on;
    tabs.set(browser, state);
    if (moved) {
      // Every frame on the page follows it.
      for (const context of this.browsingContext.getAllBrowsingContextsInSubtree()) {
        if (context == this.browsingContext) {
          continue;
        }
        try {
          context.currentWindowGlobal?.getActor("TranduilDusk").sendAsyncMessage("Dusk:Top", { on });
        } catch (e) {
          // A frame that isn't http or https has no actor.
        }
      }
      TranduilDusk.changed(browser);
    }
  }
}
