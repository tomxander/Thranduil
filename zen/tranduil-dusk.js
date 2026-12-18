/* Tranduil: dark pages in the window (Search's Browser.toggleDusk, pauseDusk and announce;
 * Browser.swift:10745-10780). Ctrl+Shift+D: the site you're on, darkened or left as it is, the
 * other way from now. Ctrl+Alt+Shift+D: every page as its site made it, until pressed again or
 * Tranduil quits. The keys are in tranduil-keys.js; the work in tranduil-dusk.sys.mjs.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { TranduilDusk } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-dusk.sys.mjs");
  TranduilDusk.register();

  // Tranduil's own Appearance decides (zen.view.window.scheme: 0 dark, 1 light, 2 as Windows).
  const frameIsDark = () => {
    const scheme = Services.prefs.getIntPref("zen.view.window.scheme", 2);
    return scheme == 0 || (scheme == 2 && window.matchMedia("(prefers-color-scheme: dark)").matches);
  };

  // A line of Tranduil's own words in Zen's toast (Browser.announce).
  function announce(text) {
    const id = "tranduil-announce";
    window.gZenUIManager?.showToast(id);
    for (const toast of document.querySelectorAll(".zen-toast")) {
      if (toast._messageId == id) {
        const label = toast.querySelector("label");
        label.removeAttribute("data-l10n-id");
        label.removeAttribute("data-l10n-args");
        label.textContent = text;
      }
    }
  }

  window.TranduilDuskUI = {
    /** Whether Ctrl+Shift+D has anything to do: on, not paused, and the frame dark, since a light
     *  frame darkens nothing (Browser.canDusk). */
    can(browser = gBrowser.selectedBrowser) {
      return TranduilDusk.on && !TranduilDusk.paused && frameIsDark() && !!TranduilDusk.host(browser?.currentURI);
    },
    dusked(browser = gBrowser.selectedBrowser) {
      return TranduilDusk.state(browser).dusked;
    },
    /** A tab's site darkened or left as it is: the site card's switch (SiteCard.swift:534-537). */
    dusk(on, browser) {
      if (this.can(browser)) {
        TranduilDusk.dusk(on, browser);
      }
    },
    toggle() {
      const browser = gBrowser.selectedBrowser;
      if (!this.can(browser)) {
        return;
      }
      TranduilDusk.dusk(!this.dusked(browser), browser);
    },
    pause() {
      if (!TranduilDusk.on) {
        return;
      }
      TranduilDusk.pause(!TranduilDusk.paused);
      announce(TranduilDusk.paused ? "Pages as their sites made them, until Ctrl+Alt+Shift+D" : "Light pages darkened again");
    },
    announce,
  };

  // A darkened page that moves to another address of its own, on the same site (history.pushState
  // or a fragment), is watched again for a while (Tab.swift:1866-1870). Search's own test also
  // asks that the path stay the same, which leaves out the pushState its comment is about; here
  // only the site has to.
  const moves = {
    onLocationChange(browser, progress, request, location, flags) {
      if (!progress.isTopLevel || !(flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT)) {
        return;
      }
      if (!TranduilDusk.state(browser).dusked || !TranduilDusk.host(location)) {
        return;
      }
      try {
        browser.browsingContext?.currentWindowGlobal?.getActor("TranduilDusk").sendAsyncMessage("Dusk:Again");
      } catch (e) {
        // Not an http or https page: no actor.
      }
    },
  };
  window.addEventListener("load", () => gBrowser.addTabsProgressListener(moves), { once: true });
  window.addEventListener("unload", () => gBrowser?.removeTabsProgressListener(moves), { once: true });
})();
