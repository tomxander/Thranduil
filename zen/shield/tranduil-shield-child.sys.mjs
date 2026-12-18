/* Tranduil: the ad blocker, the page's side (see tranduil-shield.sys.mjs). In the top frame of an
 * http or https page, as the document starts and before its first frame, the slots that are
 * reliably an ad are hidden with a sheet of the document's own, unless blocking is off, or off for
 * the site. What the page's process says is never read: this side only listens.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { hidingCss, isPaused } from "resource://tranduil/tranduil-shield-rules.sys.mjs";
import { hidingSheet } from "resource://tranduil/tranduil-filters.sys.mjs";

export class TranduilShieldChild extends JSWindowActorChild {
  #worn = false;

  receiveMessage(message) {
    // Whether this page wears the hiding sheet: for checks, nothing else.
    return message.name == "Shield:Worn" ? this.#worn : undefined;
  }

  handleEvent(event) {
    if (event.type != "DOMDocElementInserted" || event.target != this.document) {
      return;
    }
    const location = this.contentWindow?.location;
    if (!location || !/^https?:$/.test(location.protocol) || !location.hostname) {
      return;
    }
    const shared = Services.cpmm.sharedData.get("tranduil-shield");
    if (!shared?.on || isPaused(shared.paused, location.hostname)) {
      return;
    }
    try {
      this.contentWindow.windowUtils.loadSheetUsingURIString(
        "data:text/css;charset=utf-8," + encodeURIComponent(
          hidingCss(location.hostname) + "\n" + hidingSheet(shared.cosmetic, location.hostname)),
        Ci.nsIDOMWindowUtils.AUTHOR_SHEET);
      this.#worn = true;
    } catch (e) {
      // The document went before its sheet could be added.
    }
  }
}
