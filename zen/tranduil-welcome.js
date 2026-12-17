/* Tranduil: the welcome over the whole window, the first time Tranduil opens (Search's
 * WelcomePanel, shown while browser.welcoming). The page itself is welcome/tranduil-welcome.*.
 * Not in a private window. Leaving it (Skip, or Start browsing) sets tranduil.welcomed, and it fades
 * away; it never comes back on its own.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const PREF = "tranduil.welcomed";
  const URL = "chrome://browser/content/zen-styles/tranduil-welcome.xhtml";

  function takeDown() {
    const frame = document.getElementById("tranduil-welcome-frame");
    if (!frame) {
      return;
    }
    frame.setAttribute("leaving", "true");
    setTimeout(() => frame.remove(), 390);
    gBrowser.selectedBrowser?.focus();
  }

  function observe() {
    if (Services.prefs.getBoolPref(PREF, false)) {
      takeDown();
    }
  }

  function start() {
    if (Services.prefs.getBoolPref(PREF, false) || PrivateBrowsingUtils.isWindowPrivate(window)) {
      return;
    }
    // Only one window wears it: the first one open.
    for (const other of Services.wm.getEnumerator("navigator:browser")) {
      if (other != window && other.document.getElementById("tranduil-welcome-frame")) {
        return;
      }
    }
    const frame = document.createElementNS("http://www.w3.org/1999/xhtml", "iframe");
    frame.id = "tranduil-welcome-frame";
    frame.setAttribute("src", URL);
    document.documentElement.append(frame);
    frame.addEventListener("load", () => frame.contentWindow.focus(), { once: true });
    Services.prefs.addObserver(PREF, observe);
    window.addEventListener("unload", () => Services.prefs.removeObserver(PREF, observe), { once: true });
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
