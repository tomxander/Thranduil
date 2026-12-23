/* Tranduil: two of Search's clicks on a tab.
 *
 * Double click to rename (Settings › Tabs › Advanced, tranduil.tabs.clickRenames; Search's
 * tabs.clickRenames, SettingsIndex.swift:683): off unless asked for. Zen always renames on a
 * double-click, and its own switch would take Rename out of the tab's menu as well, so here only the
 * double-click is kept from it. What the tab itself does with one is left alone.
 *
 * Alt+Shift-click puts a tab to sleep (TabBar.swift:2784, Sleep.swift:371-385): the tab clicked, or
 * every picked one when it is among them, as Put to Sleep in its menu does.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const RENAMES = "tranduil.tabs.clickRenames";
  const BUTTONS = ".tab-close-button, .tab-reset-button, .tab-reset-pin-button, .tab-icon-overlay, .tab-audio-button";
  const tabOf = event => event.target.closest?.(".tabbrowser-tab");

  function onDouble(event) {
    const tab = tabOf(event);
    if (tab && !Services.prefs.getBoolPref(RENAMES, false)) {
      // Zen listens further up: the event stops at the tab, once the tab has had it.
      tab.addEventListener("dblclick", e => e.stopPropagation(), { once: true });
    }
  }

  const sleeps = event => event.button == 0 && event.altKey && event.shiftKey && !event.ctrlKey && !event.metaKey &&
    !event.target.closest?.(BUTTONS);

  /** The press would pick a run of tabs (Shift) or split (Alt), and the click goes to sleep instead. */
  function onPress(event) {
    if (tabOf(event) && sleeps(event)) {
      event.stopPropagation();
      event.preventDefault();
    }
  }

  function onClick(event) {
    const tab = tabOf(event);
    if (!tab || !sleeps(event)) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    const awake = (tab.multiselected ? gBrowser.selectedTabs : [tab])
      .filter(t => !t.hasAttribute("pending") && !t.hasAttribute("zen-empty-tab"));
    if (awake.length) {
      gBrowser.explicitUnloadTabs(awake);
    }
  }

  function start() {
    const tabs = document.getElementById("tabbrowser-tabs");
    tabs.addEventListener("dblclick", onDouble, true);
    tabs.addEventListener("mousedown", onPress, true);
    tabs.addEventListener("click", onClick, true);
  }

  if (document.readyState == "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
