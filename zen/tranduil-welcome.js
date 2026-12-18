/* Tranduil: the welcome over the whole window, the first time Tranduil opens (Search's
 * WelcomePanel, shown while browser.welcoming). The page itself is welcome/tranduil-welcome.*.
 * Only on a new profile (made in the last ten minutes), and not in a private window. Leaving it (Skip, or Start browsing) sets tranduil.welcomed, and it fades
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

  // A profile made more than this long ago was in use before: no welcome for it.
  const NEW_FOR = 10 * 60 * 1000;

  async function isNewProfile() {
    try {
      const { ProfileAge } = ChromeUtils.importESModule("resource://gre/modules/ProfileAge.sys.mjs");
      const created = await (await ProfileAge()).created;
      return Date.now() - created < NEW_FOR;
    } catch (e) {
      console.error("Tranduil welcome:", e);
      return false;
    }
  }

  async function start() {
    if (Services.prefs.getBoolPref(PREF, false) || PrivateBrowsingUtils.isWindowPrivate(window)) {
      return;
    }
    // Search's welcome is for the first launch only. A profile already in use is marked welcomed.
    if (!(await isNewProfile())) {
      Services.prefs.setBoolPref(PREF, true);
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
