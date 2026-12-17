/* Tranduil: on the empty page of a split, "Or bring in an open tab" under the field (Search's
 * OpenTabs, SplitView.swift:424-523); the rules are in splitpick/tranduil-splitpick.sys.mjs.
 *
 * Zen opens the field over an empty page it adds to the split (ZenViewSplitter.createEmptySplit)
 * and fills the page with whatever is picked from the field. A row here is picked the same way: it
 * tells the field a result was picked, then goes to its tab, and Zen puts that tab in the empty
 * page's place. A row acts on the press, so the field keeps its focus: a click that took it away
 * would read to Zen as walking away from the empty page. The list goes once something is typed.
 * While the empty page waits, the field stands over it, not over the whole room, as Search's
 * does (tranduil-pane-field, tranduil-look.css).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { candidates, listBox } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-splitpick.sys.mjs");

  let list = null;
  let field = null;

  /** The empty page waiting to be filled, with the field open over it, or null. */
  function waiting() {
    const tab = gBrowser.selectedTab;
    return window.gZenViewSplitter?.splitViewActive && tab?.hasAttribute("zen-empty-tab")
      && field?.hasAttribute("open") ? tab : null;
  }

  /** The same, and nothing typed yet: the list shows. */
  function emptyPane() {
    return !gURLBar.value ? waiting() : null;
  }

  /** The field over the empty page, centred in it. */
  function placeField() {
    const root = document.documentElement;
    const tab = waiting();
    if (!tab) {
      root.removeAttribute("tranduil-pane-field");
      return;
    }
    const box = tab.linkedBrowser.getBoundingClientRect();
    root.style.setProperty("--tr-pane-left", `${Math.round(box.left)}px`);
    root.style.setProperty("--tr-pane-width", `${Math.round(box.width)}px`);
    root.setAttribute("tranduil-pane-field", "true");
  }

  function row(tab) {
    const el = document.createElement("div");
    el.className = "tranduil-open-tab";
    el.setAttribute("role", "button");
    el.setAttribute("aria-label", tab.label);
    const icon = document.createElement("img");
    icon.className = "tranduil-open-tab-icon";
    icon.src = tab.getAttribute("image") || "chrome://global/skin/icons/defaultFavicon.svg";
    icon.alt = "";
    const title = document.createElement("span");
    title.textContent = tab.label || "New Tab";
    el.append(icon, title);
    el.addEventListener("mousedown", event => {
      if (event.button != 0) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      bring(tab);
    });
    return el;
  }

  /** As a pick from the field: Zen's own handler fills the empty page with the tab in front. */
  function bring(tab) {
    if (!emptyPane() || tab.closing) {
      return;
    }
    hide();
    gURLBar._zenHandleUrlbarClose?.(true, true);
    gBrowser.selectedTab = tab;
  }

  function hide() {
    list?.setAttribute("hidden", "true");
  }

  function draw() {
    placeField();
    const empty = emptyPane();
    if (!empty) {
      hide();
      return;
    }
    const pair = new Set(gZenViewSplitter._data?.[gZenViewSplitter.currentView]?.tabs ?? []);
    const isPrivate = PrivateBrowsingUtils.isWindowPrivate(window);
    const shown = candidates(gBrowser.visibleTabs.map(tab => ({
      id: tab,
      touched: tab.lastAccessed ?? 0,
      blank: tab.hasAttribute("zen-empty-tab") || isBlankPageURL(tab.linkedBrowser?.currentURI?.spec ?? "about:blank"),
      private: isPrivate,
      inPair: pair.has(tab),
    })), { id: empty, private: isPrivate });
    if (!shown.length) {
      hide();
      return;
    }
    if (!list) {
      list = document.createElement("div");
      list.id = "tranduil-open-tabs";
      document.documentElement.append(list);
    }
    const heading = document.createElement("div");
    heading.className = "tranduil-open-tabs-title";
    heading.textContent = "Or bring in an open tab";
    list.replaceChildren(heading, ...shown.map(c => row(c.id)));
    const box = listBox(empty.linkedBrowser.getBoundingClientRect());
    list.style.left = `${box.left}px`;
    list.style.top = `${box.top}px`;
    list.style.width = `${box.width}px`;
    list.removeAttribute("hidden");
  }

  function later() {
    setTimeout(draw, 0);
  }

  function start() {
    field = document.getElementById("urlbar");
    if (!field) {
      return;
    }
    new MutationObserver(later).observe(field, { attributes: true, attributeFilter: ["open", "zen-floating-urlbar"] });
    gURLBar.inputField.addEventListener("input", later);
    gBrowser.tabContainer.addEventListener("TabSelect", later);
    window.addEventListener("ZenURLBarClosed", () => {
      hide();
      placeField();
    });
    window.addEventListener("resize", later);
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
