/* Tranduil: Hide Elements, the page's side (see tranduil-veil-page.sys.mjs and
 * tranduil-veil.sys.mjs). One per document, in the top frame of an http or https page, as Search
 * adds its hiding sheet and its sleeping picker to the main frame only (Tab.swift:1872, 2002).
 * As the document starts, before its first frame, the site's hidden things go into a sheet of the
 * document's own, so nothing is ever seen arriving and then leaving. The picker is loaded only
 * when it is asked for.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { STYLE, PICKER } from "resource://tranduil/tranduil-veil-page.sys.mjs";
import { duskHost } from "resource://tranduil/tranduil-dusk-child.sys.mjs";

export class TranduilVeilChild extends JSWindowActorChild {
  #sandbox = null;
  #picker = false;

  handleEvent(event) {
    if (event.type != "DOMDocElementInserted" || event.target != this.document) {
      return;
    }
    // A private tab wears the site's list too; what it hid itself was for the page it was on.
    const host = duskHost(this.contentWindow?.location);
    const css = host ? Services.cpmm.sharedData.get("tranduil-veils")?.[host] : "";
    if (css) {
      this.#style(css);
    }
  }

  receiveMessage(message) {
    const data = message.data ?? {};
    switch (message.name) {
      case "Veil:Apply":
        this.#style(data.css ?? "");
        break;
      case "Veil:On":
        this.#loadPicker();
        this.#call(`__tranduilHold.veil.on(${!!data.shapes})`);
        break;
      case "Veil:Off":
        if (this.#picker) {
          this.#call("__tranduilHold.veil.off()");
        }
        break;
      case "Veil:Peek":
        this.#loadPicker();
        this.#set("__tranduilPeekCss", data.css ?? "");
        this.#set("__tranduilPeekSel", data.sel ?? "");
        this.#call("__tranduilHold.veil.peek(__tranduilPeekCss, __tranduilPeekSel)");
        break;
      case "Veil:Unpeek":
        if (this.#picker) {
          this.#set("__tranduilPeekCss", data.css ?? "");
          this.#call("__tranduilHold.veil.unpeek(__tranduilPeekCss)");
        }
        break;
      case "Veil:StillShows": {
        // Whether what the selector names is still on screen once the sheet is worn: the page can
        // keep a thing there with its own style="… !important" (Tab.stillShows).
        try {
          const el = this.document.querySelector(data.selector);
          return !!el && this.contentWindow.getComputedStyle(el).display !== "none";
        } catch (e) {
          return false;
        }
      }
    }
    return undefined;
  }

  #ensure() {
    if (this.#sandbox) {
      return this.#sandbox;
    }
    const win = this.contentWindow;
    this.#sandbox = Cu.Sandbox(win, {
      sandboxPrototype: win,
      wantXrays: false,
      sameZoneAs: win,
      sandboxName: "Tranduil hidden elements",
    });
    this.#sandbox.__tranduilHold = Cu.cloneInto({}, this.#sandbox);
    Cu.exportFunction(said => {
      try {
        this.sendAsyncMessage("Veil:Said", JSON.parse(JSON.stringify(said)));
      } catch (e) {}
    }, this.#sandbox, { defineAs: "__tranduilVeil" });
    return this.#sandbox;
  }

  #set(name, value) {
    this.#ensure()[name] = Cu.cloneInto(value, this.#sandbox);
  }

  #call(code) {
    return Cu.evalInSandbox(code, this.#ensure(), null, "tranduil-veil", 1);
  }

  #style(css) {
    if (!this.contentWindow) {
      return;
    }
    this.#set("__tranduilCss", css);
    Cu.evalInSandbox(STYLE, this.#ensure(), null, "resource://tranduil/tranduil-veil-page.sys.mjs", 1);
  }

  #loadPicker() {
    if (this.#picker) {
      return;
    }
    this.#picker = true;
    Cu.evalInSandbox(PICKER, this.#ensure(), null, "resource://tranduil/tranduil-veil-page.sys.mjs", 1);
  }

  didDestroy() {
    if (this.#sandbox) {
      Cu.nukeSandbox(this.#sandbox);
      this.#sandbox = null;
    }
  }
}
