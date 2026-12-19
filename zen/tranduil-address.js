/* Tranduil: the address bar always in sight, as Search's (Settings › Appearance › Window › Always show
 * the address bar; AddressLine.swift, Toolbar.swift, SettingsIndex.swift:332-360).
 *
 * Off unless asked for: Search shows the address when you go to change it, with Ctrl+L. On, it is a
 * line as tall as a tab:
 * - at the top of the column, in line with the tabs (Side.swift:455-469), or
 * - above the page, in a row of its own across the top of the page card, back, forward and reload
 *   before it (Toolbar.swift). The column's top row gives those three up while the row has them. The
 *   row stays when the column folds away, then with the Sidebar button at its start.
 * The line shows the page's address in muted grey, cut in the middle when long; a blank tab reads
 * "Search or enter address". Site Information… sits at its end for a page on the web.
 * A click edits in place: Firefox's own field laid over the line, the address in it to type over, its
 * suggestions hanging under the line (Browser.inlineEdit). Ctrl+L does the same while the line is in
 * sight, unless "Ctrl+L opens the floating address field" is on (#2200); "A click on the address bar
 * opens the floating field" makes a click do that instead, as Arc's. "Show only the site" shows the
 * host alone, a link before it that copies the whole address; a click still edits the whole one.
 * A blank tab's field stays the floating one in the middle (App.swift:1315).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const HTML = "http://www.w3.org/1999/xhtml";
  const SHOWN = "tranduil.address.shown";
  const PLACE = "tranduil.address.place";
  const ON_COMMAND = "tranduil.address.floatingOnCommand";
  const ON_CLICK = "tranduil.address.floatingOnClick";
  const SITE_ONLY = "tranduil.address.siteOnly";
  const PREFS = [SHOWN, PLACE, ON_COMMAND, ON_CLICK, SITE_ONLY, "zen.tabs.vertical", "tranduil.sidebar.foldButton"];
  const PLACEHOLDER = "Search or enter address";

  const root = document.documentElement;
  const bool = (name, def = false) => Services.prefs.getBoolPref(name, def);
  const shown = () => bool(SHOWN);
  const place = () => (Services.prefs.getCharPref(PLACE, "side") == "page" ? "page" : "side");
  const floatingOnCommand = () => bool(ON_COMMAND);
  const floatingOnClick = () => bool(ON_CLICK);
  const siteOnly = () => bool(SITE_ONLY);
  const vertical = () => bool("zen.tabs.vertical", true);
  const folded = () => root.getAttribute("zen-compact-mode") == "true";
  const iconColumn = () => root.getAttribute("zen-sidebar-expanded") != "true";
  const fullScreen = () => window.fullScreen || root.hasAttribute("inDOMFullscreen") || root.hasAttribute("inFullscreen");
  const little = () => root.hasAttribute("zen-little-window");

  /** The row above the page is drawn: the address in sight, put there, with the tabs down a side
   * (Preferences.toolbar). Across the top the strip has all of it. */
  const toolbar = () => shown() && vertical() && place() == "page";

  /** The line is on screen (Browser.addressLineInSight): in the row above the page, which stays with
   * the column folded away, or at the top of the column while it is out. Not while a page fills the
   * screen, nor in a column of icons, which has no room for it. */
  function inSight() {
    if (!shown() || !vertical() || fullScreen() || little()) {
      return false;
    }
    if (toolbar()) {
      return true;
    }
    return !folded() && !iconColumn();
  }

  function isBlank(tab) {
    if (!tab) {
      return true;
    }
    if (tab.hasAttribute("zen-empty-tab") || tab.hasAttribute("tranduil-blank")) {
      return true;
    }
    const spec = tab.linkedBrowser?.currentURI?.spec || "";
    return spec === "" || spec === "about:blank" || spec === "about:newtab" || spec === "about:home";
  }

  function isWeb(uri) {
    return !!uri && /^https?$/.test(uri.scheme);
  }

  /** What the line reads (AddressLine.shown): the whole address, or with Show only the site the host
   * without www. for a web page; nothing on a blank tab, for the placeholder. */
  function shownText(tab) {
    if (isBlank(tab)) {
      return "";
    }
    const uri = tab.linkedBrowser.currentURI;
    if (siteOnly() && isWeb(uri)) {
      try {
        return uri.displayHost.replace(/^www\./, "");
      } catch (e) {
        // A host-less address falls through to the whole of it.
      }
    }
    try {
      return decodeURI(uri.displaySpec);
    } catch (e) {
      return uri.displaySpec;
    }
  }

  function copy(text) {
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text);
  }

  // ---- The line -------------------------------------------------------------------------------

  function button(cls, tip, action) {
    const b = document.createElementNS(HTML, "button");
    b.className = `tranduil-address-button ${cls}`;
    b.setAttribute("title", tip);
    b.setAttribute("tabindex", "-1");
    b.addEventListener("mousedown", e => e.stopPropagation());
    b.addEventListener("click", e => {
      e.stopPropagation();
      action(e);
    });
    return b;
  }

  const line = document.createElementNS(HTML, "div");
  line.id = "tranduil-address-line";
  line.setAttribute("role", "button");
  line.setAttribute("title", "Type an address or a search (Ctrl+L)");
  const link = button("tranduil-address-link", "Copy Address", () => {
    const uri = gBrowser.selectedBrowser.currentURI;
    if (isWeb(uri)) {
      copy(uri.displaySpec);
    }
  });
  const words = document.createElementNS(HTML, "span");
  words.className = "tranduil-address-words";
  const info = button("tranduil-address-info", "Site Information…", () => {
    document.getElementById("View:PageInfo")?.doCommand();
  });
  line.append(link, words, info);

  function paint() {
    const tab = gBrowser.selectedTab;
    const text = shownText(tab);
    const web = isWeb(tab?.linkedBrowser?.currentURI) && !isBlank(tab);
    words.textContent = text || PLACEHOLDER;
    line.toggleAttribute("empty", !text);
    // Arc's bare line: only the site, no field round it at rest (AddressLine.bare).
    line.toggleAttribute("bare", siteOnly() && web && !!text);
    line.toggleAttribute("site-only", siteOnly());
    link.hidden = !(siteOnly() && web);
    info.hidden = !web;
  }

  // A press on the line edits there, or over the page as Arc's (Preferences.floatingAddressOnClick).
  line.addEventListener("mousedown", e => {
    if (e.button == 0) {
      e.preventDefault();
    }
  });
  line.addEventListener("click", e => {
    if (e.button != 0 || gURLBar.hasAttribute("tranduil-at-line")) {
      return;
    }
    if (floatingOnClick()) {
      openFloating();
    } else {
      editAtLine();
    }
  });

  // ---- The row above the page ------------------------------------------------------------------

  const row = document.createElementNS(HTML, "div");
  row.id = "tranduil-address-row";

  /** A door of the row: a toolbar button drawing the same icon as the column's own. */
  function door(id, from, tip, act) {
    const b = document.createXULElement("toolbarbutton");
    b.id = id;
    b.className = "toolbarbutton-1 tranduil-address-door";
    b.setAttribute("tooltiptext", tip);
    b.dataset.from = from;
    b.addEventListener("click", e => {
      if (e.button == 0 || e.button == 1) {
        act(e);
      }
    });
    return b;
  }

  const foldDoor = door("tranduil-address-fold", "tranduil-fold-door", "Show Sidebar", () =>
    document.getElementById("cmd_toggleCompactModeIgnoreHover")?.doCommand());
  const back = door("tranduil-address-back", "back-button", "Back", e => BrowserCommands.back(e));
  const forward = door("tranduil-address-forward", "forward-button", "Forward", e => BrowserCommands.forward(e));
  const reload = door("tranduil-address-reload", "reload-button", "Reload", e => {
    if (e.button == 1 || e.ctrlKey) {
      BrowserCommands.reloadOrDuplicate(e);
    } else {
      document.getElementById("Browser:Reload")?.doCommand();
    }
  });
  const helm = document.createElementNS(HTML, "div");
  helm.className = "tranduil-address-helm";
  helm.append(back, forward, reload);
  row.append(foldDoor, helm);

  // The doors take their pictures from the column's, so the look stays one.
  function pictures() {
    for (const b of [foldDoor, back, forward, reload]) {
      const from = document.getElementById(b.dataset.from);
      const icon = from?.querySelector(".toolbarbutton-icon") ?? from?.querySelector("image");
      const image = icon ? getComputedStyle(icon).listStyleImage : "none";
      if (image && image != "none") {
        b.style.listStyleImage = image;
      }
    }
  }

  // Back and forward dimmed when there's nowhere to go (Helm.dimmed), as Firefox's commands say.
  function doors() {
    back.toggleAttribute("disabled", document.getElementById("Browser:Back")?.hasAttribute("disabled") ?? true);
    forward.toggleAttribute("disabled", document.getElementById("Browser:Forward")?.hasAttribute("disabled") ?? true);
    foldDoor.hidden = !(folded() && bool("tranduil.sidebar.foldButton"));
  }

  // ---- Placing it ------------------------------------------------------------------------------

  function lay() {
    const sight = inSight();
    const above = sight && toolbar();
    root.toggleAttribute("tranduil-address", sight);
    root.toggleAttribute("tranduil-address-row", above);
    if (above) {
      const box = document.getElementById("tabbrowser-tabbox");
      if (row.parentNode !== box) {
        box.prepend(row);
      }
      if (line.parentNode !== row) {
        row.append(line);
      }
      pictures();
    } else {
      row.remove();
      if (sight) {
        const titlebar = document.getElementById("titlebar");
        if (titlebar && line.nextSibling !== titlebar) {
          titlebar.before(line);
        }
      } else {
        line.remove();
      }
    }
    if (!sight && gURLBar.hasAttribute("tranduil-at-line")) {
      gURLBar.view.close();
      gURLBar.blur();
    }
    doors();
    paint();
  }

  // ---- Editing in place ------------------------------------------------------------------------

  let bypass = false;

  /** Ctrl+L's floating field in the middle, whatever the line is set to: a blank tab's and Ctrl+T's. */
  function openFloating() {
    bypass = true;
    try {
      document.getElementById("Browser:OpenLocation")?.doCommand();
    } finally {
      bypass = false;
    }
  }

  /** Firefox's field over the line, the address in it to type over, the suggestions under it. It is
   * the line as long as it is open; a click elsewhere or Escape puts it away, as Firefox's does. */
  function editAtLine() {
    const bar = gURLBar;
    if (!line.isConnected || !line.getClientRects().length || bar.hasAttribute("tranduil-in-tab")) {
      openFloating();
      return;
    }
    const placeField = () => {
      const r = line.getBoundingClientRect();
      bar.style.setProperty("--tr-line-left", `${r.left}px`);
      bar.style.setProperty("--tr-line-top", `${r.top}px`);
      bar.style.setProperty("--tr-line-width", `${r.width}px`);
      bar.style.setProperty("--tr-line-height", `${r.height}px`);
    };
    placeField();
    bar.setAttribute("tranduil-at-line", "true");
    line.setAttribute("editing", "true");
    const grown = new ResizeObserver(placeField);
    grown.observe(line);
    let opened = false;
    const done = () => {
      watch.disconnect();
      grown.disconnect();
      bar.removeAttribute("tranduil-at-line");
      line.removeAttribute("editing");
    };
    // Zen floats the field as it opens: at the line it does not float.
    const watch = new MutationObserver(() => {
      if (bar.hasAttribute("zen-floating-urlbar")) {
        bar.removeAttribute("zen-floating-urlbar");
      }
      if (bar.hasAttribute("open")) {
        opened = true;
      } else if (opened) {
        done();
      }
    });
    watch.observe(bar, { attributes: true, attributeFilter: ["zen-floating-urlbar", "open"] });
    openFloating();
    // The field opens a moment after it is asked to; one that never does leaves the line as it was.
    setTimeout(() => {
      if (!opened && !bar.hasAttribute("open")) {
        done();
      }
    }, 1000);
  }

  // Ctrl+L (and Open Address…): the line while it is in sight, unless the floating field was chosen
  // (Browser.edit). A blank tab keeps its field in the middle.
  const openLocation = window.openLocation;
  window.openLocation = function (event, ...rest) {
    if (!bypass && inSight() && !floatingOnCommand() && !isBlank(gBrowser.selectedTab)) {
      editAtLine();
      return undefined;
    }
    return openLocation.call(this, event, ...rest);
  };

  // ---- Keeping up ------------------------------------------------------------------------------

  const progress = {
    onLocationChange(webProgress) {
      if (webProgress.isTopLevel) {
        paint();
        doors();
      }
    },
    QueryInterface: ChromeUtils.generateQI(["nsIWebProgressListener", "nsISupportsWeakReference"]),
  };

  const prefs = { observe: () => lay() };

  function start() {
    for (const name of PREFS) {
      Services.prefs.addObserver(name, prefs);
    }
    window.addEventListener("unload", () => {
      for (const name of PREFS) {
        Services.prefs.removeObserver(name, prefs);
      }
    }, { once: true });
    gBrowser.addProgressListener(progress);
    gBrowser.tabContainer.addEventListener("TabSelect", () => {
      paint();
      doors();
    });
    gBrowser.tabContainer.addEventListener("TabAttrModified", e => {
      if (e.target === gBrowser.selectedTab) {
        paint();
      }
    });
    // The column folding, narrowing to icons and full screen move or hide it.
    new MutationObserver(lay).observe(root, {
      attributes: true,
      attributeFilter: ["zen-compact-mode", "zen-sidebar-expanded", "inDOMFullscreen", "inFullscreen", "zen-little-window"],
    });
    for (const id of ["Browser:Back", "Browser:Forward"]) {
      const command = document.getElementById(id);
      if (command) {
        new MutationObserver(doors).observe(command, { attributes: true, attributeFilter: ["disabled"] });
      }
    }
    lay();
  }

  window.TranduilAddress = { inSight, toolbar, openFloating, editAtLine, lay };

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
