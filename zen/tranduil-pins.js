/* Tranduil: Search's letters on pinned squares that have no icon.
 *
 * Search draws a pinned square's letter where its icon would be when there is none (Side.swift:
 * 2770-2788): the pin's letter, which starts as the site's monogram, the first letter of its host
 * without "www.", upper-cased (Tab.swift:705-714). This puts that letter on each pinned square
 * as an attribute; tranduil-look.css draws it while the square has no icon.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  function monogram(tab) {
    let uri = null;
    try {
      uri = tab.linkedBrowser?.currentURI;
    } catch (e) {}
    if (uri?.schemeIs?.("file")) {
      const name = decodeURIComponent(uri.filePath.split("/").filter(Boolean).pop() || "").replace(/^[./]+/, "");
      return name ? name[0].toUpperCase() : "•";
    }
    let host = "";
    try {
      host = uri?.host || "";
    } catch (e) {}
    host = host.replace(/^www\./, "");
    if (host) {
      return host[0].toUpperCase();
    }
    const label = (tab.label || "").trim();
    return label ? label[0].toUpperCase() : "•";
  }

  function mark(tab) {
    if (tab?.hasAttribute?.("zen-essential")) {
      const letter = monogram(tab);
      if (tab.getAttribute("tranduil-letter") !== letter) {
        tab.setAttribute("tranduil-letter", letter);
      }
    }
  }

  function start() {
    const tabs = gBrowser.tabContainer;
    for (const type of ["TabOpen", "TabPinned", "TabAttrModified", "TabSelect"]) {
      tabs.addEventListener(type, e => mark(e.target));
    }
    for (const tab of gBrowser.tabs) {
      mark(tab);
    }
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
