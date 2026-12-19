/* Tranduil: a swipe back on a tab a page opened, with nothing before it, closes the tab and lands
 * on the tab viewed before, as Safari and Arc do. The swipe's disc shows a cross there instead of
 * the arrow. Only the swipe: the back button, Alt+Left and a mouse's back button do nothing there
 * (Zen's own close on back is off, zapply.py). Settings › Tabs › Swipe back closes a tab a link
 * opened (tranduil.tabs.swipeBackCloses).
 * As Search's armSwipeClose (Browser.swift:6886-6910; SettingsIndex.swift:568-571; Stage.swift:220).
 *
 * Hold a swipe to pick from history (Settings › Tabs › Advanced, tranduil.swipe.history; off unless
 * asked for, as Search's swipe.history, Tab.swift:5170-5190): a swipe armed and held still for 0.45 s
 * gives way to a list of the pages that way, nearest first. Search's list is picked from by moving the
 * fingers up or down; Firefox tells a swipe only how far it has gone sideways, so here the list stays
 * up once the fingers lift, to be picked from with a click or the arrow keys and Return. Letting go
 * of a held swipe goes nowhere by itself.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { closesOnBack, viewedBefore, CROSS, stopsThatWay, HOLD } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-swipe.sys.mjs");
  const PREF = "tranduil.tabs.swipeBackCloses";
  const BACK = "Browser:BackOrBackDuplicate";
  const HISTORY = "tranduil.swipe.history";
  // Armed: past a quarter of the way, where letting go would go (browser-gestureSupport.js:845).
  const ARMED = 0.25;
  // Still: the fingers moved less than this since the hold began.
  const STILL = 0.04;

  // The hold under way: { back, delta, timer }; `held` once the list is up for this swipe.
  let hold = null;
  let held = false;

  /** The tab's history, oldest first, and the page on screen. */
  function history(browser) {
    const sh = browser.browsingContext?.sessionHistory;
    if (!sh) {
      return { entries: [], index: 0 };
    }
    const entries = [];
    for (let i = 0; i < sh.count; i++) {
      const entry = sh.getEntryAtIndex(i);
      entries.push({ title: entry.title, url: entry.URI?.displaySpec ?? "" });
    }
    return { entries, index: sh.index };
  }

  function listPopup() {
    let popup = document.getElementById("tranduil-swipe-history");
    if (!popup) {
      popup = document.createXULElement("menupopup");
      popup.id = "tranduil-swipe-history";
      popup.addEventListener("popupshown", () => {
        popup.activeChild = popup.firstElementChild;
      });
      document.getElementById("mainPopupSet").append(popup);
    }
    return popup;
  }

  /** The pages that way, as a list over the page on their side, the nearest one picked. */
  function showList(back) {
    const browser = gBrowser.selectedBrowser;
    const { entries, index } = history(browser);
    const stops = stopsThatWay(entries, index, back);
    if (!stops.length) {
      return false;
    }
    const popup = listPopup();
    popup.replaceChildren(...stops.map(stop => {
      const el = document.createXULElement("menuitem");
      el.className = "menuitem-iconic";
      el.setAttribute("label", stop.title);
      el.setAttribute("tooltiptext", stop.url);
      el.setAttribute("image", "page-icon:" + stop.url);
      el.addEventListener("command", () => browser.gotoIndex(stop.index));
      return el;
    }));
    popup.setAttribute("tranduil-way", back ? "back" : "forward");
    const rect = browser.getBoundingClientRect();
    const width = 280;
    const x = back ? 16 : Math.max(16, rect.width - 16 - width);
    popup.openPopup(browser, { position: "overlap", x, y: Math.round(rect.height * 0.25) });
    return true;
  }

  function endHold() {
    clearTimeout(hold?.timer);
    hold = null;
  }

  /** Each update of the swipe: armed and still for HOLD, the list. */
  function watchHold(animation, update) {
    if (held || !Services.prefs.getBoolPref(HISTORY, false) || !update?.event) {
      return;
    }
    const back = animation._willGoBack(update);
    const forward = !back && animation._willGoForward(update);
    if ((!back && !forward) || Math.abs(update.delta) < ARMED || (back && closes())) {
      endHold();
      return;
    }
    if (hold && hold.back == back && Math.abs(update.delta - hold.delta) < STILL) {
      return;
    }
    endHold();
    hold = {
      back,
      delta: update.delta,
      timer: setTimeout(() => {
        hold = null;
        if (animation.isAnimationRunning() && showList(back)) {
          held = true;
          animation.stopAnimation();
        }
      }, HOLD),
    };
  }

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
    // Held: the list is up instead.
    const updateAnimation = animation.updateAnimation;
    animation.updateAnimation = function (update) {
      watchHold(this, update);
      return updateAnimation.call(this, update);
    };
    const setup = gestures._setupSwipeGesture;
    gestures._setupSwipeGesture = function (...args) {
      held = false;
      endHold();
      return setup.apply(this, args);
    };
    const swipeEnd = animation.swipeEndEventReceived;
    animation.swipeEndEventReceived = function (...args) {
      endHold();
      return swipeEnd.apply(this, args);
    };
    // Let go far enough: closed, rather than back; after a hold, nowhere.
    const processSwipeEvent = gestures.processSwipeEvent;
    gestures.processSwipeEvent = function (event, dir) {
      if (held) {
        held = false;
        return;
      }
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
    window.TranduilSwipe = { closes, leave, showList };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
