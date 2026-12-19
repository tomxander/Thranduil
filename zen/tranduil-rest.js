/* Tranduil: the tab you're on says where its page is in place of its title, as Search's does
 * (Settings › Tabs › Show the address on the tab you're on; Side.swift:3525, AtRestLine.swift).
 * Its site, with what comes before the registrable domain dim, and a port after it dim; Not secure
 * first on plain http. The title comes back under the pointer, in the same place, so nothing on the
 * row moves. Across the top, where a tab is a few words wide, a broken lock says Not secure and the
 * registrable domain alone stands for the host. Off, the tab you're on still says Not secure and a
 * look-alike name's punycode. The rules are in tabs/tranduil-rest.sys.mjs; the look in
 * tranduil-look.css (tr-rest).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { atRest, said, text } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-rest.sys.mjs");
  const PREF = "tranduil.tabs.address";
  const HTML = "http://www.w3.org/1999/xhtml";
  let marked = null;

  function restOf(browser) {
    let uri = null;
    try {
      uri = browser?.currentURI;
    } catch (e) {}
    if (!uri) {
      return null;
    }
    const scheme = uri.scheme;
    let asciiHost = "";
    let displayHost = "";
    let port = -1;
    try {
      asciiHost = uri.asciiHost;
      displayHost = uri.displayHost;
      port = uri.port;
    } catch (e) {}
    return atRest({
      scheme, asciiHost, displayHost, port,
      path: scheme == "file" ? uri.filePath : uri.pathQueryRef,
      baseDomain: host => Services.eTLD.getBaseDomainFromHost(host),
    });
  }

  function line(tab) {
    let el = tab.querySelector(".tr-rest");
    if (!el) {
      el = document.createElementNS(HTML, "div");
      el.className = "tr-rest";
      for (const part of ["warn", "lead", "name", "tail"]) {
        const span = document.createElementNS(HTML, "span");
        span.className = `tr-rest-${part}`;
        el.append(span);
      }
      el.querySelector(".tr-rest-warn").textContent = "Not secure";
      tab.querySelector(".tab-label-container")?.append(el);
    }
    return el;
  }

  function clear(tab) {
    tab?.removeAttribute("tranduil-rest");
  }

  function mark() {
    const tab = gBrowser.selectedTab;
    if (marked && marked !== tab) {
      clear(marked);
    }
    marked = tab;
    // Not on a pinned square, which has no title to stand in for (a tab being renamed is left to
    // the look: tranduil-look.css hides the line under tab-label-container-editing).
    const rest = tab.hasAttribute("zen-essential") ? null
      : said(restOf(tab.linkedBrowser), Services.prefs.getBoolPref(PREF, true));
    if (!rest) {
      clear(tab);
      return;
    }
    const el = line(tab);
    el.querySelector(".tr-rest-lead").textContent = rest.lead;
    el.querySelector(".tr-rest-name").textContent = rest.name;
    el.querySelector(".tr-rest-tail").textContent = rest.tail;
    el.setAttribute("kind", rest.kind);
    el.setAttribute("aria-label", text(rest));
    el.title = rest.kind == "notSecure" ? "Not secure" : "";
    tab.setAttribute("tranduil-rest", rest.kind);
  }

  function start() {
    const tabs = gBrowser.tabContainer;
    tabs.addEventListener("TabSelect", mark);
    tabs.addEventListener("TabAttrModified", e => e.target === gBrowser.selectedTab && mark());
    gBrowser.addTabsProgressListener({
      onLocationChange(browser) {
        if (browser === gBrowser.selectedBrowser) {
          mark();
        }
      },
    });
    Services.prefs.addObserver(PREF, mark);
    window.addEventListener("unload", () => Services.prefs.removeObserver(PREF, mark), { once: true });
    mark();
    window.TranduilRest = { mark };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", () => {
      const ready = () => (window.gBrowser?.tabs ? start() : setTimeout(ready, 100));
      ready();
    }, { once: true });
  }
})();
