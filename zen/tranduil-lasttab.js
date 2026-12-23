/* Tranduil: closing the last tab, as Search does (the rules are in tabs/tranduil-lasttab.sys.mjs).
 *
 * Closing the only page leaves one blank tab; closing that one closes the window. Firefox made a new
 * blank tab each time, for ever. Only what the user closes counts (Ctrl+W, the row's button, its menu):
 * Zen closes tabs of its own too, to keep windows in step or tidy a folder.
 *
 *   browser.tabs.closeWindowWithLastTab  close the window with its last page
 *   tranduil.tabs.keepWindow             keep the window when its last tab closes
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { onClose } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-lasttab.sys.mjs");
  const flag = (pref, otherwise) => Services.prefs.getBoolPref(pref, otherwise);

  const shape = tab => ({
    blank: window.TranduilBlank?.(tab.linkedBrowser) ?? isBlankPageURL(tab.linkedBrowser.currentURI.spec),
    pinned: tab.pinned,
    grouped: !!tab.group && !tab.group.hasAttribute("split-view-group"),
    asleep: tab.hasAttribute("pending"),
  });

  const byUser = options =>
    !!(options?.triggeringEvent || options?.metricsContext?.isUserTriggered) &&
    options.closeWindowWithLastTab == null && !options.skipSessionStore && !options.inMultiselection;

  function decide(tab) {
    // The space's row, folded groups' tabs too; another space's tabs are hidden.
    const others = gBrowser.tabs.filter(t =>
      t != tab && !t.closing && !t.hidden && !t.hasAttribute("zen-empty-tab") && !t.hasAttribute("zen-glance-tab"));
    const spaces = window.gZenWorkspaces?.workspaceEnabled ? gZenWorkspaces.getWorkspaces().length : 1;
    const what = onClose({
      tab: shape(tab),
      others: others.map(shape),
      selected: tab.selected,
      spaces,
      keepWindow: flag("tranduil.tabs.keepWindow", false),
      closeWithPage: flag("browser.tabs.closeWindowWithLastTab", false),
      newAfterLast: flag("zen.workspaces.open-new-tab-if-last-unpinned-tab-is-closed", true),
    });
    return { what, others };
  }

  function start() {
    const removeTab = gBrowser.removeTab;
    gBrowser.removeTab = function (tab, options) {
      const usual = extra => removeTab.call(this, tab, { ...options, ...extra });
      if (!byUser(options) || !tab || tab.closing || tab.hasAttribute("zen-empty-tab") ||
          tab.hasAttribute("glance-id") || !window.toolbar.visible) {
        return removeTab.call(this, tab, options);
      }
      const { what, others } = decide(tab);
      if (what == "window") {
        document.getElementById("cmd_closeWindow").doCommand();
        return undefined;
      }
      if (what == "keep") {
        gURLBar.value = "";
        window.TranduilAddress?.openFloating();
        return undefined;
      }
      if (what == "pin") {
        const awake = others.filter(t => !t.hasAttribute("pending"));
        gBrowser.selectedTab = awake.reduce((a, b) => (b.lastAccessed > a.lastAccessed ? b : a));
      } else if (what == "fresh") {
        // Alone, Firefox puts the blank tab in its place; beside pins or groups it is made here.
        if (!others.length) {
          return usual({ closeWindowWithLastTab: false });
        }
        const fresh = gBrowser.addTrustedTab(BROWSER_NEW_TAB_URL, { skipAnimation: true });
        gBrowser.selectedTab = fresh;
        const result = removeTab.call(this, tab, options);
        if (!tab.closing && tab.isConnected) {
          // The page asked to stay (a form half filled in): so does its place.
          gBrowser.selectedTab = tab;
          removeTab.call(this, fresh, { animate: false, skipSessionStore: true });
        }
        return result;
      }
      return removeTab.call(this, tab, options);
    };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
