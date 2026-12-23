/* Tranduil: Search's letters on pinned squares and rows that have no icon.
 *
 * Search draws a pinned square's or a row's letter where its icon would be when there is none
 * (Side.swift:2770-2788, Icons.swift:831-838): the pin's letter, which starts as the site's monogram, the first letter of its host
 * without "www.", upper-cased (Tab.swift:705-714). This puts that letter on each tab as an
 * attribute (and a variable for the rows); tranduil-look.css draws it while there's no icon.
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

  // A blank tab shows no mark at all in Search (Side.swift:3101).
  function blank(tab) {
    try {
      const spec = tab.linkedBrowser?.currentURI?.spec || "";
      return spec === "about:blank" || spec === "about:newtab" || spec === "about:home";
    } catch (e) {
      return false;
    }
  }

  function mark(tab) {
    if (!tab?.setAttribute) {
      return;
    }
    const letter = monogram(tab);
    if (tab.getAttribute("tranduil-letter") !== letter) {
      tab.setAttribute("tranduil-letter", letter);
      // Rows draw it from a pseudo-element inside the tab, which can't read the tab's attribute.
      tab.style.setProperty("--tr-letter", JSON.stringify(letter));
    }
    tab.toggleAttribute("tranduil-blank", blank(tab));
  }

  // A tab that has just opened or been pinned grows in (tranduil-look.css, tr-row-in): marked
  // for a moment, so moving it later doesn't play that again.
  function arrive(tab) {
    if (!tab?.setAttribute || document.documentElement.hasAttribute("tranduil-starting")) {
      return;
    }
    tab.setAttribute("tranduil-new", "");
    setTimeout(() => tab.removeAttribute("tranduil-new"), 600);
  }

  function start() {
    const tabs = gBrowser.tabContainer;
    tabs.addEventListener("TabOpen", e => arrive(e.target));
    tabs.addEventListener("TabPinned", e => arrive(e.target));
    for (const type of ["TabOpen", "TabPinned", "TabAttrModified", "TabSelect"]) {
      tabs.addEventListener(type, e => mark(e.target));
    }
    for (const tab of gBrowser.tabs) {
      mark(tab);
    }
    // Search's row reads "New tab", in sentence case (Side.swift:3377); Firefox's says "New Tab".
    // Zen makes one per space, some later, so this keeps watching.
    const relabel = () => {
      for (const button of document.querySelectorAll("#tabs-newtab-button")) {
        if (button.getAttribute("label") !== "New tab") {
          button.removeAttribute("data-l10n-id");
          button.setAttribute("label", "New tab");
          button.setAttribute("tooltiptext", "New tab");
        }
      }
    };
    relabel();
    new MutationObserver(relabel).observe(tabs, { childList: true, subtree: true });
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
