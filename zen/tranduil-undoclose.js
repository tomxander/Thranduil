/* Tranduil: Ctrl+Z reopens the tab just closed (Search's Settings › Tabs › ⌘Z reopens a closed tab,
 * on unless turned off; Browser.lastClose, App.swift:2735-2760).
 *
 * Only while closing it is still the last thing done: any key or click since, a tab opened, or
 * another tab put in front lets it go, and Ctrl+Z is the page's again. Not while typing in the
 * window's own fields (the address field, find). It brings back what Ctrl+Shift+T would.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const PREF = "tranduil.tabs.undoReopens";
  let armed = false;
  // The tab in front once the close has settled: another put in front since lets it go.
  let front = null;

  function disarm() {
    armed = false;
    front = null;
  }

  function onClose(event) {
    const tab = event.target;
    if (tab.hasAttribute("zen-empty-tab") || PrivateBrowsingUtils.isWindowPrivate(window)) {
      return;
    }
    armed = true;
    front = null;
    setTimeout(() => {
      if (armed) {
        front = gBrowser.selectedTab;
      }
    }, 0);
  }

  function onSelect() {
    if (armed && front && gBrowser.selectedTab != front) {
      disarm();
    }
  }

  /** Whether the key is typed into a field of the window's own (the address field, find, a
   *  panel's box), where Ctrl+Z is that field's. */
  function inChromeField(target) {
    const el = document.activeElement;
    return !!(el && el.localName != "browser" && (el.isContentEditable || el.closest?.("input, textarea, [contenteditable]")
      || target?.closest?.("input, textarea")));
  }

  function onKey(event) {
    if (!armed) {
      return;
    }
    const z = event.code == "KeyZ" && event.ctrlKey && !event.shiftKey && !event.altKey && !event.metaKey;
    if (!z || !Services.prefs.getBoolPref(PREF, true) || inChromeField(event.target)) {
      if (!["Control", "Shift", "Alt", "Meta"].includes(event.key)) {
        disarm();
      }
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    disarm();
    document.getElementById("History:UndoCloseTab")?.doCommand();
  }

  function start() {
    gBrowser.tabContainer.addEventListener("TabClose", onClose);
    gBrowser.tabContainer.addEventListener("TabOpen", () => Promise.resolve().then(disarm));
    gBrowser.tabContainer.addEventListener("TabSelect", onSelect);
    window.addEventListener("keydown", onKey, true);
    window.addEventListener("mousedown", disarm, true);
  }

  // For checks: whether Ctrl+Z would bring a tab back now.
  window.TranduilUndoClose = {
    get armed() {
      return armed;
    },
  };

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
