/* Tranduil: the wall behind a blank tab (Search's HomeBackground, HomeTheme.swift); the rules are in
 * wall/tranduil-wall.sys.mjs. Off unless chosen in Settings › Themes.
 *
 * A blank tab's page is empty and takes no clicks, so the wall is drawn in the window over it, one
 * layer in each blank tab's stack, as Search draws its own under a blank tab, not as a page: nothing
 * loads, and the field still floats over it. The wall comes off as soon as the tab goes somewhere.
 *
 *   tranduil.home.theme    off | solid | gradient | custom    (Search's home.theme)
 *   tranduil.home.tuning   one line of JSON: intensity, solid, gradientA, gradientB, angle, and the
 *                          field over it: fieldPosition, fieldSize, fieldClarity
 *   tranduil.home.behindTabs  the wall behind the column too, on a blank tab (home.theme.behindSidebar)
 *   tranduil.home.image    the kept copy of the picture, in the profile's Theme folder
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

(() => {
  const { readTuning, wallLayers, fieldLook } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-wall.sys.mjs");
  const BEHIND = "tranduil.home.behindTabs";
  const PREFS = ["tranduil.home.theme", "tranduil.home.tuning", "tranduil.home.image", "zen.view.window.scheme", BEHIND];
  const dark = window.matchMedia("(prefers-color-scheme: dark)");
  // Tranduil's own Appearance decides (zen.view.window.scheme: 0 dark, 1 light, 2 as Windows).
  const isDark = () => {
    const scheme = Services.prefs.getIntPref("zen.view.window.scheme", 2);
    return scheme == 0 || (scheme == 2 && dark.matches);
  };

  /** The picture as a file: URL, or null when it isn't there any more (a missing one is Off). */
  function imageURL() {
    const path = Services.prefs.getStringPref("tranduil.home.image", "");
    if (!path) {
      return null;
    }
    try {
      const file = Cc["@mozilla.org/file/local;1"].createInstance(Ci.nsIFile);
      file.initWithPath(path);
      return file.exists() ? Services.io.newFileURI(file).spec + "#" + file.lastModifiedTime : null;
    } catch (e) {
      return null;
    }
  }

  let layers = null;

  function readWall() {
    layers = wallLayers(
      Services.prefs.getStringPref("tranduil.home.theme", "off"),
      readTuning(Services.prefs.getStringPref("tranduil.home.tuning", "")),
      imageURL());
    const root = document.documentElement;
    const look = fieldLook(readTuning(Services.prefs.getStringPref("tranduil.home.tuning", "")));
    root.toggleAttribute("tranduil-field-upper", look.upper);
    root.style.setProperty("--tr-field-scale", String(look.scale));
    root.style.setProperty("--tr-field-ground", `${look.ground * 100}%`);
    if (layers) {
      root.style.setProperty("--tr-wall", isDark() ? layers.dark : layers.light);
      root.style.setProperty("--tr-wall-veil", String(layers.veil));
    } else {
      root.style.removeProperty("--tr-wall");
      root.style.removeProperty("--tr-wall-veil");
    }
    for (const browser of gBrowser.browsers) {
      mark(browser);
    }
    here();
  }

  // The tab in front shows the wall: the field over it takes its place, size and see-through look,
  // and with Show behind the tabs the wall reaches behind the column (Omnibox.swift:89-98).
  function here() {
    const root = document.documentElement;
    const shown = !!layers && blank(gBrowser.selectedBrowser);
    root.toggleAttribute("tranduil-wall-here", shown);
    root.toggleAttribute("tranduil-wall-behind", shown && Services.prefs.getBoolPref(BEHIND, false));
  }

  // Where each tab that is loading is going. A blank tab loads its blank page too (every one brought
  // back at a start does): its wall stays, or the page would flash white between the two.
  const going = new WeakMap();

  function blank(browser) {
    const spec = browser.currentURI?.spec ?? "about:blank";
    return isBlankPageURL(spec) &&
      (!browser.webProgress?.isLoadingDocument || isBlankPageURL(going.get(browser) ?? ""));
  }
  window.TranduilBlank = blank;

  function destination(request) {
    try {
      return request.QueryInterface(Ci.nsIChannel).originalURI.spec;
    } catch (e) {
      return "";
    }
  }

  /** One wall per blank tab, laid over its (empty) page in the tab's stack. */
  function mark(browser) {
    const stack = browser.parentNode;
    if (!stack) {
      return;
    }
    let wall = stack.querySelector(":scope > .tranduil-wall");
    const show = !!layers && blank(browser);
    if (show && !wall) {
      wall = document.createElement("div");
      wall.className = "tranduil-wall";
      wall.setAttribute("aria-hidden", "true");
      stack.append(wall);
    }
    wall?.toggleAttribute("shown", show);
    if (browser == gBrowser.selectedBrowser) {
      here();
    }
  }

  const listener = {
    onLocationChange(browser) {
      mark(browser);
    },
    onStateChange(browser, webProgress, request, flags) {
      if (webProgress.isTopLevel && flags & (Ci.nsIWebProgressListener.STATE_START | Ci.nsIWebProgressListener.STATE_STOP)) {
        if (flags & Ci.nsIWebProgressListener.STATE_START) {
          going.set(browser, destination(request));
        }
        mark(browser);
      }
    },
  };

  function start() {
    gBrowser.addTabsProgressListener(listener);
    gBrowser.tabContainer.addEventListener("TabOpen", e => Promise.resolve().then(() => mark(e.target.linkedBrowser)));
    gBrowser.tabContainer.addEventListener("TabSelect", here);
    for (const pref of PREFS) {
      Services.prefs.addObserver(pref, readWall);
    }
    dark.addEventListener("change", readWall);
    window.addEventListener("unload", () => {
      gBrowser.removeTabsProgressListener(listener);
      for (const pref of PREFS) {
        Services.prefs.removeObserver(pref, readWall);
      }
      dark.removeEventListener("change", readWall);
    }, { once: true });
    readWall();
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
