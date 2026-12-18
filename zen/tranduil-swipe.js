/* Tranduil: a swipe back on a tab a page opened, with nothing before it, closes the tab and lands
 * on the tab viewed before, as Safari and Arc do. The swipe's disc shows a cross there instead of
 * the arrow. Only the swipe: the back button, Alt+Left and a mouse's back button do nothing there
 * (Zen's own close on back is off, zapply.py). Settings › Tabs › Swipe back closes a tab a link
 * opened (tranduil.tabs.swipeBackCloses).
 * As Search's armSwipeClose (Browser.swift:6886-6910; SettingsIndex.swift:568-571; Stage.swift:220).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { closesOnBack, viewedBefore, CROSS } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-swipe.sys.mjs");
  const PREF = "tranduil.tabs.swipeBackCloses";
  const BACK = "Browser:BackOrBackDuplicate";

  function closes(tab = gBrowser.selectedTab) {
    let canGoBack = true;
    try {
      canGoBack = tab.linkedBrowser.webNavigation.canGoBack;
    } catch (e) {}
    return closesOnBack({
      on: Services.prefs.getBoolPref(PREF, true),
      // Firefox keeps the tab a page opened it from, or the one it was opened beside from a link.
      fromPage: !!tab.openerTab,
      pinned: tab.pinned,
      essential: tab.hasAttribute("zen-essential"),
      empty: tab.hasAttribute("zen-empty-tab"),
      canGoBack,
      popup: !window.toolbar.visible,
    });
  }

  // Closed, and the tab viewed before it in front whatever Settings says about closing.
  function leave() {
    const tab = gBrowser.selectedTab;
    const before = viewedBefore(gBrowser.visibleTabs.filter(t => !t.hasAttribute("zen-empty-tab")), tab);
    if (before) {
      gBrowser.selectedTab = before;
    }
    gBrowser.removeTab(tab, { animate: true });
  }

  function start() {
    const animation = window.gHistorySwipeAnimation;
    const gestures = window.gGestureSupport;
    if (!animation || !gestures) {
      return;
    }
    // The swipe may start toward back where there is nothing to go back to.
    const canGoBack = animation.canGoBack;
    animation.canGoBack = function () {
      return canGoBack.call(this) || closes();
    };
    // Its disc says it closes.
    const startAnimation = animation.startAnimation;
    animation.startAnimation = function (...args) {
      const result = startAnimation.apply(this, args);
      if (closes()) {
        this._prevBox?.querySelector(".swipe-nav-icon-arrow")?.setAttribute("d", CROSS);
        this._container?.setAttribute("tranduil-leaves", "true");
      }
      return result;
    };
    // Let go far enough: closed, rather than back.
    const processSwipeEvent = gestures.processSwipeEvent;
    gestures.processSwipeEvent = function (event, dir) {
      let way = dir.toLowerCase();
      if (!animation.isLTR && (way == "left" || way == "right")) {
        way = way == "left" ? "right" : "left";
      }
      if (this._getCommand(event, ["swipe", way]) == BACK && closes()) {
        leave();
        return;
      }
      return processSwipeEvent.call(this, event, dir);
    };
    window.TranduilSwipe = { closes, leave };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
