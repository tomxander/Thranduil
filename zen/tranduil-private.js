/* Tranduil: private tabs in one private window (zen/private/tranduil-private.sys.mjs). New Private
 * Tab (Ctrl+Shift+N, File › New Private Tab) opens a tab in the private window, this one if it is
 * private, else the one open, else a new one; an empty private tab is used again rather than a
 * second made. Open Link in Private Tab puts the link there as a tab, in front.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { privateWindow, emptyPrivateTab } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-private.sys.mjs");
  const { BrowserWindowTracker } = ChromeUtils.importESModule("resource:///modules/BrowserWindowTracker.sys.mjs");

  function describe(win) {
    return {
      win,
      private: PrivateBrowsingUtils.isWindowPrivate(win),
      closed: win.closed,
      // A pop-up's or a small window's isn't where tabs go.
      popup: !win.toolbar?.visible || win.document.documentElement.hasAttribute("zen-little-window"),
    };
  }

  function target() {
    const windows = BrowserWindowTracker.orderedWindows.map(describe);
    return privateWindow(describe(window), windows)?.win ?? null;
  }

  function blank(tab) {
    if (tab.hasAttribute("zen-empty-tab")) {
      return true;
    }
    try {
      return isBlankPageURL(tab.linkedBrowser.currentURI.spec) && !tab.linkedBrowser.webProgress?.isLoadingDocument;
    } catch (e) {
      return false;
    }
  }

  /** New Private Tab. */
  function newPrivateTab() {
    const win = target();
    if (!win) {
      OpenBrowserWindow({ private: true });
      return;
    }
    win.focus();
    const empty = emptyPrivateTab(win.gBrowser.tabs.filter(t => !t.closing && !t.hidden).map(tab => ({
      tab, blank: blank(tab), typed: tab.linkedBrowser.userTypedValue ?? "",
    })));
    if (empty) {
      win.gBrowser.selectedTab = empty.tab;
      win.gURLBar?.select();
    } else {
      win.BrowserCommands.openTab();
    }
  }

  /** Open Link in Private Tab: the link as a tab in the private window, in front. */
  function openLinkPrivate(url, fallback) {
    const win = target();
    if (!win) {
      fallback();
      return;
    }
    win.gBrowser.selectedTab = win.gBrowser.addTab(url, {
      // Nothing of the regular page goes with it.
      triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({ privateBrowsingId: 1 }),
    });
    win.focus();
  }

  function start() {
    // Ctrl+Shift+N and File › New Private Tab run Tools:PrivateBrowsing; the window hears it before
    // Firefox's handler opens a window each time.
    // Open Link in Private Tab is caught the same way, in this window's own menu.
    window.addEventListener("command", event => {
      const id = event.target?.id;
      if (id == "Tools:PrivateBrowsing") {
        event.stopPropagation();
        newPrivateTab();
      } else if (id == "context-openlinkprivate" && window.gContextMenu?.linkURL) {
        event.stopPropagation();
        const menu = window.gContextMenu;
        openLinkPrivate(menu.linkURL, () => menu.openLinkInPrivateWindow());
      }
    }, true);
    window.TranduilPrivate = { newPrivateTab, target };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
