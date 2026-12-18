/* Tranduil: the side panel. Beside the page on the side away from the column, closed until
 * something asks for it, as wide as you last left it (300 to 640, 380 to start, narrower in a
 * window too narrow to keep 320 of page beside it). With the page as a card it is a card of its own
 * after the same gap; with the column folded away it meets the page at a hairline. The gap is its
 * handle, with a small pill in the middle under the pointer: dragged, it is wider or narrower;
 * double-clicked, back to where it starts.
 * What lives in it: a website (View › Side Panel: Claude, ChatGPT, Gemini, Perplexity, or This
 * Page; Open in Side Panel on a tab's menu), an ordinary page of the window's space, signed in where
 * that space's tabs are, with its address on the panel's own line, Open in a Tab and Close. Or
 * Downloads, with Settings › General › Open Downloads set to the side panel. The same site again
 * closes it. Settings › General › Websites in the side panel turns the sites off.
 * Not in a private window or a small window.
 * As Search's SidePanel (SidePanel.swift; App.swift:276-289, 1040-1070; TabBar.swift:2622-2624;
 * Design.swift:367-389).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { OFFERED, allowed, hostLine, drawnWidth, keptWidth, START } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-sidepanel.sys.mjs");
  const SITES = "tranduil.sidepanel.sites";
  const WIDTH = "tranduil.sidepanel.width";
  const LAST = "tranduil.sidepanel.site";
  const DOWNLOADS = "chrome://browser/content/downloads/contentAreaDownloadsView.xhtml";
  const HTML = "http://www.w3.org/1999/xhtml";

  let box = null;
  let page = null;
  let content = null; // { kind: "site", userContextId } or { kind: "downloads" }
  let live = null; // the width while the handle is held

  const sitesOn = () => Services.prefs.getBoolPref(SITES, true);
  const can = () => window.toolbar.visible && !PrivateBrowsingUtils.isWindowPrivate(window);
  const shown = () => !!box && !box.hidden && !!content;
  const onRight = () => Services.prefs.getBoolPref("zen.tabs.vertical.right-side", false);
  // The space's sign-ins: its container, if it has one.
  const space = () => window.gZenWorkspaces?.getActiveWorkspaceFromCache?.()?.containerTabId || 0;

  function button(cls, tip, glyph, run) {
    const b = document.createXULElement("toolbarbutton");
    b.className = `tranduil-sidepanel-door ${cls}`;
    b.setAttribute("tooltiptext", tip);
    b.setAttribute("aria-label", tip);
    b.style.setProperty("--tr-glyph", `url("${glyph}")`);
    b.addEventListener("command", run);
    return b;
  }

  function make() {
    const wrapper = document.getElementById("zen-tabbox-wrapper");
    const tabbox = document.getElementById("tabbrowser-tabbox");
    if (!wrapper || !tabbox) {
      return null;
    }
    const outer = document.createXULElement("hbox");
    outer.id = "tranduil-sidepanel";
    outer.hidden = true;
    const edge = document.createXULElement("box");
    edge.id = "tranduil-sidepanel-edge";
    edge.append(document.createXULElement("box"));
    edge.firstChild.className = "tranduil-sidepanel-grip";
    edge.addEventListener("mousedown", hold);
    edge.addEventListener("dblclick", () => {
      Services.prefs.setIntPref(WIDTH, START);
    });
    const card = document.createXULElement("vbox");
    card.id = "tranduil-sidepanel-card";
    const line = document.createXULElement("hbox");
    line.id = "tranduil-sidepanel-line";
    line.setAttribute("align", "center");
    const name = document.createXULElement("label");
    name.id = "tranduil-sidepanel-name";
    name.setAttribute("crop", "center");
    const spacer = document.createXULElement("spacer");
    spacer.setAttribute("flex", "1");
    line.append(name, spacer,
      button("tranduil-sidepanel-totab", "Open in a Tab", "chrome://global/skin/icons/open-in-new.svg", toTab),
      button("tranduil-sidepanel-close", "Close", "chrome://global/skin/icons/close.svg", close));
    const holder = document.createXULElement("stack");
    holder.id = "tranduil-sidepanel-page";
    holder.setAttribute("flex", "1");
    card.append(line, holder);
    outer.append(edge, card);
    tabbox.after(outer);
    return outer;
  }

  function layout() {
    if (!box) {
      return;
    }
    box.toggleAttribute("tranduil-left", onRight());
    const column = Services.prefs.getBoolPref("zen.tabs.vertical", true) &&
      document.documentElement.getAttribute("zen-compact-mode") != "true"
      ? document.getElementById("navigator-toolbox")?.getBoundingClientRect().width ?? 0
      : 0;
    const asked = live ?? keptWidth(Services.prefs.getIntPref(WIDTH, START));
    const width = drawnWidth({ asked, across: window.innerWidth, column, gap: 8 });
    box.style.setProperty("--tr-sidepanel-width", `${width}px`);
  }

  // The handle held: wider or narrower as it goes, written once when let go.
  function hold(event) {
    if (event.button != 0) {
      return;
    }
    event.preventDefault();
    const startX = event.screenX;
    const from = keptWidth(Services.prefs.getIntPref(WIDTH, START));
    box.setAttribute("tranduil-held", "true");
    const move = e => {
      const moved = e.screenX - startX;
      live = keptWidth(from + (onRight() ? moved : -moved));
      layout();
    };
    const up = () => {
      window.removeEventListener("mousemove", move, true);
      window.removeEventListener("mouseup", up, true);
      box.removeAttribute("tranduil-held");
      if (live != null) {
        Services.prefs.setIntPref(WIDTH, live);
      }
      live = null;
      layout();
    };
    window.addEventListener("mousemove", move, true);
    window.addEventListener("mouseup", up, true);
  }

  function name(text) {
    document.getElementById("tranduil-sidepanel-name")?.setAttribute("value", text);
  }

  // Whatever was in it is let go.
  function drop() {
    if (page) {
      if (page.localName == "browser") {
        try {
          page.removeProgressListener(watch);
        } catch (e) {}
        page.destroy?.();
      }
      page.remove();
    }
    page = null;
    content = null;
  }

  // The address on the panel's line follows the page.
  const watch = {
    QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
    onLocationChange(progress, request, location) {
      if (progress.isTopLevel) {
        name(hostLine(location.spec));
      }
    },
    onStateChange() {},
    onProgressChange() {},
    onStatusChange() {},
    onSecurityChange() {},
    onContentBlockingEvent() {},
  };

  function open() {
    box ??= make();
    if (!box) {
      return false;
    }
    drop();
    box.hidden = false;
    layout();
    return true;
  }

  function loadSite(url) {
    if (!open()) {
      return false;
    }
    const userContextId = space();
    const b = document.createXULElement("browser");
    b.id = "tranduil-sidepanel-browser";
    b.setAttribute("type", "content");
    b.setAttribute("remote", "true");
    b.setAttribute("maychangeremoteness", "true");
    b.setAttribute("messagemanagergroup", "browsers");
    b.setAttribute("nodefaultsrc", "true");
    b.setAttribute("flex", "1");
    b.setAttribute("autocompletepopup", "PopupAutoComplete");
    b.setAttribute("selectmenulist", "ContentSelectDropdown");
    b.setAttribute("tooltip", "aHTMLTooltip");
    if (userContextId) {
      b.setAttribute("usercontextid", String(userContextId));
    }
    document.getElementById("tranduil-sidepanel-page").append(b);
    b.addProgressListener(watch, Ci.nsIWebProgress.NOTIFY_LOCATION);
    page = b;
    content = { kind: "site", userContextId };
    box.setAttribute("tranduil-kind", "site");
    name(hostLine(url));
    b.fixupAndLoadURIString(url, {
      triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({ userContextId }),
    });
    Services.prefs.setStringPref(LAST, url);
    return true;
  }

  function siteNow() {
    try {
      return page?.localName == "browser" ? page.currentURI?.spec : null;
    } catch (e) {
      return null;
    }
  }

  /** A website in the panel; the same site again closes it. */
  function site(url) {
    if (!sitesOn() || !allowed(url) || !can()) {
      return false;
    }
    if (shown() && content.kind == "site") {
      let same = false;
      try {
        same = new URL(siteNow() ?? "").host == new URL(url).host;
      } catch (e) {}
      if (same) {
        close();
        return true;
      }
    }
    return loadSite(url);
  }

  /** View › Side Panel › Show Side Panel: the site last there, or Claude; closing whatever is there. */
  function toggle() {
    if (shown()) {
      close();
      return;
    }
    const last = Services.prefs.getStringPref(LAST, "");
    site(allowed(last) ? last : OFFERED[0].url);
  }

  /** A tab's page into the panel. Not a private tab's: the panel is signed in as the space is. */
  function thisPage(tab = gBrowser.selectedTab) {
    if (!tab || PrivateBrowsingUtils.isBrowserPrivate(tab.linkedBrowser)) {
      return;
    }
    site(tab.linkedBrowser.currentURI.spec);
  }

  /** Downloads in the panel; again, and it goes. False where there's no panel to have. */
  function downloads(toggles = true) {
    if (!can()) {
      return false;
    }
    if (shown() && content.kind == "downloads") {
      if (toggles) {
        close();
      }
      return true;
    }
    if (!open()) {
      return false;
    }
    const frame = document.createElementNS(HTML, "iframe");
    frame.id = "tranduil-sidepanel-downloads";
    frame.setAttribute("src", DOWNLOADS);
    frame.setAttribute("flex", "1");
    document.getElementById("tranduil-sidepanel-page").append(frame);
    page = frame;
    content = { kind: "downloads" };
    box.setAttribute("tranduil-kind", "downloads");
    name("Downloads");
    return true;
  }

  /** The site in the panel as a tab of its own, and the panel closed. */
  function toTab() {
    const url = siteNow();
    const userContextId = content?.userContextId ?? 0;
    close();
    if (url && allowed(url)) {
      openTrustedLinkIn(url, "tab", {
        userContextId,
        triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({ userContextId }),
      });
    }
  }

  function close() {
    drop();
    if (box) {
      box.hidden = true;
      box.removeAttribute("tranduil-kind");
    }
  }

  // The window went to another space: the site comes again, signed in as that space is.
  function followSpace() {
    if (!shown() || content.kind != "site" || content.userContextId == space()) {
      return;
    }
    const url = siteNow();
    if (url && allowed(url)) {
      loadSite(url);
    }
  }

  function start() {
    if (!window.toolbar.visible) {
      return;
    }
    const prefs = {
      observe(subject, topic, pref) {
        if (pref == SITES && !sitesOn() && content?.kind == "site") {
          close();
        }
        layout();
      },
    };
    for (const pref of [SITES, WIDTH, "zen.tabs.vertical.right-side", "zen.tabs.vertical"]) {
      Services.prefs.addObserver(pref, prefs);
    }
    window.addEventListener("resize", layout);
    gBrowser.tabContainer.addEventListener("TabSelect", () => setTimeout(followSpace, 0));
    window.addEventListener("unload", () => {
      for (const pref of [SITES, WIDTH, "zen.tabs.vertical.right-side", "zen.tabs.vertical"]) {
        Services.prefs.removeObserver(pref, prefs);
      }
      drop();
    }, { once: true });
    window.TranduilSidePanel = { site, toggle, thisPage, downloads, toTab, close, shown, on: () => sitesOn() && can(), can, OFFERED };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
