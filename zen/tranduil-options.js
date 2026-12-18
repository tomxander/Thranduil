/* Tranduil: the window side of Settings (zen/settings).
 *
 * - Switches that change the look are prefs; each is mirrored onto the root as an attribute that
 *   tranduil-look.css draws from.
 * - Search's tab sleeping and closing (Sleep.swift:48-75, Closing.swift), which Firefox doesn't have:
 *   a tab left alone for tranduil.tabs.sleep.minutes is put to sleep (it keeps its place and reloads
 *   when you go back), and one left alone for tranduil.tabs.closeAfter.hours is closed. Neither
 *   touches the tab you're on, one playing sound or loading, or a tab in a split; closing also leaves
 *   pinned tabs and tabs in a folder or group alone. A site kept awake (Keep This Site Awake, in the
 *   tab's menu; Search's Sleep.keepsAwake) is never slept or closed by these; its exact host is kept
 *   in tranduil.tabs.awakeSites, or, in a private window, for that window only.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const ATTRS = [
    // [pref, attribute, set when the pref is this value, the pref's default]
    ["tranduil.layout.cards", "tranduil-edge", false, true],
    ["tranduil.tabs.highContrast", "tranduil-high-contrast", true, false],
    ["tranduil.helm.back.hidden", "tranduil-hide-back", true, false],
    ["tranduil.helm.forward.hidden", "tranduil-hide-forward", true, false],
    ["tranduil.helm.reload.hidden", "tranduil-hide-reload", true, false],
    // Search's strip (the column dragged narrow): icons, no back/forward/reload, its edge kept.
    ["tranduil.sidebar.narrowed", "tranduil-narrowed", true, false],
  ];
  const MINUTE = 60 * 1000;

  function mirror() {
    const root = document.documentElement;
    for (const [pref, attr, when, def] of ATTRS) {
      root.toggleAttribute(attr, Services.prefs.getBoolPref(pref, def) === when);
    }
  }

  /** The host Keep This Site Awake goes by: an http or https page's, exact, lower case (Tab.awakeHost). */
  function awakeHost(tab) {
    const uri = tab.linkedBrowser?.currentURI;
    return uri && /^https?$/.test(uri.scheme) && uri.host ? uri.host.toLowerCase() : null;
  }

  const privateAwake = new Set();

  function awakeSites() {
    if (PrivateBrowsingUtils.isWindowPrivate(window)) {
      return privateAwake;
    }
    try {
      return new Set(JSON.parse(Services.prefs.getStringPref("tranduil.tabs.awakeSites", "[]")));
    } catch (e) {
      return new Set();
    }
  }

  window.TranduilAwake = {
    host: awakeHost,
    keeps(tab) {
      const host = awakeHost(tab);
      return !!host && awakeSites().has(host);
    },
    keep(tab, on) {
      const host = awakeHost(tab);
      if (!host) {
        return;
      }
      const sites = awakeSites();
      on ? sites.add(host) : sites.delete(host);
      if (!PrivateBrowsingUtils.isWindowPrivate(window)) {
        Services.prefs.setStringPref("tranduil.tabs.awakeSites", JSON.stringify([...sites].sort()));
      }
    },
  };

  /** How long the tab has been left alone, or 0 when it isn't one to put away. */
  function idleFor(tab, now) {
    if (window.TranduilAwake.keeps(tab)) {
      return 0;
    }
    if (tab.selected || tab.soundPlaying || tab.hasAttribute("busy") || tab.splitView || !(tab.lastAccessed > 0)) {
      return 0;
    }
    return now - tab.lastAccessed;
  }

  /** Search never closes a pinned or grouped tab on its own (Closing.swift). */
  function mayClose(tab) {
    return !tab.pinned && !tab.hasAttribute("zen-essential") && !tab.group && !tab.closest?.("zen-folder, tab-group");
  }

  // A tab closed by itself goes into History › Archived Tabs… first: its page as the tab knows it,
  // asleep or not. Never a private window's (Archive.swift:150-158).
  function archive(tab) {
    if (PrivateBrowsingUtils.isWindowPrivate(window)) {
      return;
    }
    let url = tab.linkedBrowser?.currentURI?.spec;
    let title = tab.label;
    try {
      const state = JSON.parse(SessionStore.getTabState(tab));
      const entry = state.entries?.[(state.index || state.entries.length) - 1];
      if (entry?.url) {
        url = entry.url;
        title = entry.title || title;
      }
    } catch (e) {}
    lazyArchive().add(url, title).catch(console.error);
  }
  let archiveModule = null;
  function lazyArchive() {
    archiveModule ??= ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-archive.sys.mjs").TranduilArchive;
    return archiveModule;
  }

  function tidy() {
    const sleepAfter = Services.prefs.getIntPref("tranduil.tabs.sleep.minutes", 30) * MINUTE;
    const closeAfter = Services.prefs.getIntPref("tranduil.tabs.closeAfter.hours", 0) * 60 * MINUTE;
    const now = Date.now();
    for (const tab of [...gBrowser.tabs]) {
      const idle = idleFor(tab, now);
      if (!idle) {
        continue;
      }
      try {
        if (closeAfter && idle > closeAfter && mayClose(tab)) {
          archive(tab);
          gBrowser.removeTab(tab, { animate: false });
        } else if (sleepAfter && idle > sleepAfter && tab.linkedPanel) {
          // A paused tab's sound keeps it awake for two hours (Sleep.swift).
          if (!tab.hasAttribute("activemedia-blocked") || idle > 120 * MINUTE) {
            gBrowser.discardBrowser(tab);
          }
        }
      } catch (e) {
        console.error("Tranduil tabs:", e);
      }
    }
  }

  function start() {
    mirror();
    const observer = { observe: mirror };
    for (const [pref] of ATTRS) {
      Services.prefs.addObserver(pref, observer);
    }
    window.addEventListener("unload", () => {
      for (const [pref] of ATTRS) {
        Services.prefs.removeObserver(pref, observer);
      }
    });
    const timer = setInterval(tidy, MINUTE);
    window.addEventListener("unload", () => clearInterval(timer));
    // The helm under the lights when the titled column is too narrow for it beside them
    // (Side.swift:247-250): the row needs 216 (tranduil-look.css).
    const toolbox = document.getElementById("navigator-toolbox");
    const helm = new ResizeObserver(() => {
      document.documentElement.toggleAttribute("tranduil-helm-below", toolbox.getBoundingClientRect().width < 216);
    });
    helm.observe(toolbox);
    window.addEventListener("unload", () => helm.disconnect(), { once: true });
    // Folder sync (off unless turned on in Settings): one for the whole app, started by the first
    // window, with a pass whenever a window comes forward.
    try {
      const { TranduilSync } = ChromeUtils.importESModule(
        "chrome://browser/content/zen-styles/tranduil-sync.sys.mjs");
      TranduilSync.start();
      window.addEventListener("activate", () => TranduilSync.soon(0));
    } catch (e) {
      console.error("Tranduil sync:", e);
    }
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
