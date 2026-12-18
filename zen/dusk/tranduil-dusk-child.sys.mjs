/* Tranduil: dark pages, the page's side (see tranduil-dusk-page.sys.mjs and tranduil-dusk.sys.mjs).
 * One per document, in every frame of an http or https page. As the document starts, before its
 * first frame, it loads Search's page script into a sandbox of its own with what Tranduil knows of
 * this one site, as Search adds its script at document start (Tab.swift:1977-1981). The page
 * script measures the page and darkens it only if it is light.
 *
 * One difference from Search: Search looks at a site it doesn't know yet from outside the page
 * (a picture of its first frame, Dusk.look) and puts nothing into a page that turns out dark.
 * Firefox can't hold a page's first frame back while it is looked at, so here the script goes
 * into every page while darkening is on, and measures from inside before the first frame is drawn,
 * as Search's own script does for a frame. A dark page gets nothing from it but the measuring.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { PAGE_SCRIPT } from "resource://tranduil/tranduil-dusk-page.sys.mjs";

/** The same host the hidden elements are kept by: no www. Null for anything not http or https. */
export function duskHost(location) {
  if (!location || !/^https?:$/.test(location.protocol)) {
    return null;
  }
  const host = (location.hostname || "").toLowerCase();
  if (!host) {
    return null;
  }
  return host.startsWith("www.") ? host.slice(4) : host;
}

/** Google's editors are left as the site made them unless darkened by hand (Dusk.leftAlone). */
export function leftAlone(host) {
  return host == "docs.google.com";
}

/** What the page script is told about this one site (Dusk.config), or { on: false }. */
export function duskConfig(shared, host, { privately = false, forced = null } = {}) {
  if (!shared || !shared.on || shared.paused || !host) {
    return { on: false };
  }
  const chosen = forced ?? (privately ? null : shared.sites?.[host] ?? null);
  if (leftAlone(host) && chosen !== true) {
    return { on: false };
  }
  const known = privately ? null : shared.seen?.[host] ?? null;
  return { on: true, host, mode: shared.mode || "colours", filter: host != "docs.google.com", choice: chosen, known };
}

export class TranduilDuskChild extends JSWindowActorChild {
  #sandbox = null;
  #forced = null;

  handleEvent(event) {
    if (event.type == "DOMDocElementInserted" && event.target == this.document) {
      if (this.browsingContext.parent == null) {
        this.sendAsyncMessage("Dusk:Fresh");
      }
      this.#run();
    }
  }

  receiveMessage(message) {
    switch (message.name) {
      case "Dusk:Update":
        this.#run();
        break;
      case "Dusk:Force":
        // A private tab's Ctrl+Shift+D: this page, whatever it measured, kept nowhere.
        this.#forced = !!message.data.on;
        if (this.#sandbox?.__tranduilHold.dusk) {
          this.#call(`__tranduilHold.dusk.force(${this.#forced})`);
        } else if (this.#forced) {
          this.#run();
        }
        break;
      case "Dusk:Again":
        // The page moved to another address of its own (history.pushState): what it draws for it
        // is looked at again, for a while, as at a load (Tab.swift:1866-1870).
        if (this.#sandbox?.__tranduilHold.dusk) {
          this.#call("__tranduilHold.dusk.again()");
        }
        break;
      case "Dusk:Top":
        // A frame: whether the page around it is darkened now.
        if (this.#sandbox?.__tranduilHold.dusk) {
          this.#call(`__tranduilHold.dusk.top(${!!message.data.on})`);
        }
        break;
      case "Dusk:State":
        return this.#sandbox?.__tranduilHold.dusk ? JSON.parse(this.#call("JSON.stringify(__tranduilHold.dusk.state())")) : null;
    }
    return undefined;
  }

  #config() {
    const shared = Services.cpmm.sharedData.get("tranduil-dusk");
    return duskConfig(shared, duskHost(this.contentWindow?.location), {
      privately: this.browsingContext.usePrivateBrowsing,
      forced: this.#forced,
    });
  }

  #run() {
    const win = this.contentWindow;
    if (!win) {
      return;
    }
    const config = this.#config();
    if (!this.#sandbox) {
      if (!config.on) {
        return;
      }
      // WebKit's script world, as near as Firefox has it: the page's own objects, without Xrays,
      // from a global the page can't see.
      this.#sandbox = Cu.Sandbox(win, {
        sandboxPrototype: win,
        wantXrays: false,
        sameZoneAs: win,
        sandboxName: "Tranduil dark pages",
      });
      this.#sandbox.__tranduilHold = Cu.cloneInto({}, this.#sandbox);
      Cu.exportFunction(said => {
        try {
          this.sendAsyncMessage("Dusk:Told", JSON.parse(JSON.stringify(said)));
        } catch (e) {}
      }, this.#sandbox, { defineAs: "__tranduilTell" });
      Cu.evalInSandbox(PAGE_SCRIPT, this.#sandbox, null, "resource://tranduil/tranduil-dusk-page.sys.mjs", 1);
    }
    this.#sandbox.__tranduilConfig = Cu.cloneInto(config, this.#sandbox);
    this.#call("tranduilDuskPage(__tranduilConfig)");
  }

  #call(code) {
    return Cu.evalInSandbox(code, this.#sandbox, null, "tranduil-dusk", 1);
  }

  didDestroy() {
    if (this.#sandbox) {
      Cu.nukeSandbox(this.#sandbox);
      this.#sandbox = null;
    }
  }
}
