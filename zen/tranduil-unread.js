/* Tranduil: counts on pins. The count a page puts at the front of its title, "(3) WhatsApp",
 * hangs from the top right of its pin's icon as a red badge, as an app's hangs from its icon in
 * the Dock. A pin shows its icon and never its title, so this is the only place to see it.
 * Nothing while the pin sleeps: the last count it heard could be long out of date. Settings ›
 * Tabs › Show counts on pins turns it off (tranduil.pins.counts).
 * As Search's UnreadBadge (UnreadBadge.swift; Side.swift:3172-3176; Prefs.swift:1156-1161).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { count } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-unread.sys.mjs");
  const PREF = "tranduil.pins.counts";

  function on() {
    return Services.prefs.getBoolPref(PREF, true);
  }

  // The page's own title, not a name the pin was given: Zen keeps the page's in zenStaticLabel's
  // absence as the tab's label.
  function title(tab) {
    try {
      return tab.linkedBrowser?.contentTitle || tab.label || "";
    } catch (e) {
      return tab.label || "";
    }
  }

  function mark(tab) {
    if (!tab?.setAttribute) {
      return;
    }
    const shown = on() && tab.hasAttribute("zen-essential") && !tab.hasAttribute("pending") ? count(title(tab)) : null;
    if (shown) {
      if (tab.getAttribute("tranduil-unread") !== shown) {
        tab.setAttribute("tranduil-unread", shown);
        tab.style.setProperty("--tr-unread", JSON.stringify(shown));
      }
    } else if (tab.hasAttribute("tranduil-unread")) {
      tab.removeAttribute("tranduil-unread");
      tab.style.removeProperty("--tr-unread");
    }
  }

  function markAll() {
    for (const tab of gBrowser.tabs) {
      mark(tab);
    }
  }

  function start() {
    const events = ["TabAttrModified", "TabPinned", "TabUnpinned", "TabOpen", "TabBrowserDiscarded",
      "TabBrowserInserted", "ZenTabAddedToEssentials", "ZenTabRemovedFromEssentials"];
    const onEvent = event => mark(event.target);
    for (const type of events) {
      gBrowser.tabContainer.addEventListener(type, onEvent);
    }
    // Zen's essentials move a tab without an event of their own on every path: whenever a tab
    // becomes or stops being a pin, or falls asleep or wakes, it is looked at again.
    const watch = new MutationObserver(records => {
      for (const record of records) {
        if (record.target.localName === "tab") {
          mark(record.target);
        }
      }
    });
    watch.observe(gBrowser.tabContainer, { subtree: true, attributes: true, attributeFilter: ["zen-essential", "pending"] });
    const observer = { observe: markAll };
    Services.prefs.addObserver(PREF, observer);
    window.addEventListener("unload", () => {
      watch.disconnect();
      Services.prefs.removeObserver(PREF, observer);
    }, { once: true });
    markAll();
    window.TranduilUnread = { mark, markAll };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
