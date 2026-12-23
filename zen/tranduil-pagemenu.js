/* Tranduil: Search's right-click menu on a page (Tab.swift:3829-3996, ImageMenu.swift:261-286), on
 * Firefox's.
 *
 * Search keeps WebKit's short menu and adds a few: back, forward, reload; on a link, Open Link in New
 * Tab, in Split View, in Private Tab, Copy Link, Copy Clean Link, Download Linked File; on an image,
 * Open Image in New Tab, Copy Image, Copy Image Address, Download Image; on selected words, Copy and
 * Search with the engine; Translate; Inspect Element; and on a page whose address carries trackers,
 * Copy Clean Link. With Alt held, Open Link in New Tab becomes Open Link in New Tab and Go to It
 * (Tab.swift:4285-4302). With an address among the words selected, Go to it, in a new tab in front
 * (GoToSelection.swift; tranduil-goto.sys.mjs; tranduil.menu.goToSelection). Firefox decides which of its items suit what was clicked; after it has, the ones
 * Search doesn't have are hidden by name (anything new stays), Search's words are given, and the
 * dividers are tidied.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { addressIn, goToTitle, onThatLink } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-goto.sys.mjs");
  const MENU = "contentAreaContextMenu";
  const GOTO = "tranduil.menu.goToSelection";
  const NEW_TAB = "context-openlinkintab";
  // Firefox's link items, which it also offers on plain words that look like an address.
  const LINK = [NEW_TAB, "context-zenSplitLink", "context-openlinkinsplitview", "context-openlinkprivate",
    "context-copylink", "context-stripOnShareLink", "context-savelink"];
  const HIDE = [
    "context-bookmarkpage", "context-savepage", "context-openlinkincurrent", "context-openlinkincontainertab",
    "context-openlinkinusercontext-menu", "context-openlink", "context-openlinksmartwindow", "context-previewlink",
    "context-bookmarklink", "context-sendlinktodevice", "context-sendimage", "context-sendvideo", "context-sendaudio",
    "context-viewimageinfo", "context-viewimagedesc", "context-visual-search", "context-setDesktopBackground",
    "context-reloadimage", "context-imagetext", "context-take-screenshot", "context-use-mini-window",
    "context-searchselect-private", "context-ask-chat", "context-create-aitab", "context-turn-on-highlight-menu",
    "context-copy-link-to-highlight", "context-copy-clean-link-to-highlight", "context-remove-highlight",
    "context-showonlythisframe", "context-openframeintab", "context-openframe", "context-reloadframe",
    "context-bookmarkframe", "context-saveframe", "context-printframe", "context-viewframesource",
    "context-viewframeinfo", "context-frameOsPid", "frame", "context-bidi-text-direction-toggle",
    "context-bidi-page-direction-toggle", "context-viewpartialsource-selection", "context-viewsource",
    "context-inspect-a11y", "context-sendpagetodevice", "context-media-eme-learnmore", "context-print-selection",
    "context-add-engine", "context-zenOpenLinkInGlance",
  ];
  const WORDS = {
    "context-openlinkprivate": "Open Link in Private Tab",
    "context-openlinkinsplitview": "Open Link in Split View",
    "context-zenSplitLink": "Open Link in Split View",
    "context-savelink": "Download Linked File",
    "context-stripOnShareLink": "Copy Clean Link",
    "context-copyimage": "Copy Image Address",
    "context-saveimage": "Download Image",
    "context-inspect": "Inspect Element",
  };

  let altAtPress = false;

  function stripped(uri) {
    try {
      return Cc["@mozilla.org/url-query-string-stripper;1"].getService(Ci.nsIURLQueryStringStripper).stripForCopyOrShare(uri);
    } catch (e) {
      return null;
    }
  }

  function pageCleanItem(menu) {
    let el = document.getElementById("tranduil-page-clean");
    if (!el) {
      el = document.createXULElement("menuitem");
      el.id = "tranduil-page-clean";
      el.setAttribute("label", "Copy Clean Link");
      el.addEventListener("command", () => {
        const clean = stripped(gBrowser.selectedBrowser.currentURI);
        if (clean) {
          Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(clean.displaySpec);
        }
      });
      // Under the page's own items, before the divider that follows them.
      const anchor = document.getElementById("context-sep-navigation");
      anchor ? anchor.after(el) : menu.prepend(el);
    }
    return el;
  }

  /** Open Link in New Tab, or with Alt held the one that goes to it. */
  function nameNewTab(alt) {
    const el = document.getElementById(NEW_TAB);
    const words = alt ? "Open Link in New Tab and Go to It" : "Open Link in New Tab";
    if (el && el.getAttribute("label") != words) {
      el.removeAttribute("data-l10n-id");
      el.setAttribute("label", words);
    }
  }

  function onCommand(event) {
    if (event.target.id != NEW_TAB || !event.altKey || !window.gContextMenu) {
      return;
    }
    // Before Firefox's own listener, which would open it behind.
    event.stopPropagation();
    const menu = gContextMenu;
    window.openLinkIn(menu.linkURL, "tab", menu._openLinkInParameters({
      userContextId: menu.contentData.userContextId || 0,
      inBackground: false,
    }));
  }

  function selectedAddress() {
    if (!Services.prefs.getBoolPref(GOTO, true)) {
      return null;
    }
    const words = gContextMenu.selectionInfo?.fullText;
    if (!words || (gContextMenu.onLink && !onThatLink(words, gContextMenu.linkTextStr))) {
      return null;
    }
    return addressIn(words, host => {
      try {
        return Services.eTLD.hasKnownPublicSuffixFromHost(host);
      } catch (e) {
        return false;
      }
    });
  }

  /** Go to example.com: above Search with, or on a link after Copy Link and Copy Clean Link. */
  function goToItem() {
    let el = document.getElementById("tranduil-page-goto");
    if (!el) {
      el = document.createXULElement("menuitem");
      el.id = "tranduil-page-goto";
      el.addEventListener("command", () => {
        // As the page would open it, with nothing of the browser's own standing.
        window.openWebLinkIn(el.target, "tab", { inBackground: false, userContextId: el.container });
      });
    }
    const search = document.getElementById("context-searchselect");
    const url = gContextMenu.onLink || !search?.hidden ? selectedAddress() : null;
    el.hidden = !url;
    if (url) {
      el.target = url;
      el.container = gContextMenu.contentData?.userContextId || 0;
      el.setAttribute("label", goToTitle(url));
    }
    if (gContextMenu.onLink) {
      document.getElementById("context-stripOnShareLink")?.after(el);
    } else {
      search?.before(el);
    }
  }

  /** Dividers: none first or last, never two together. */
  function tidy(menu) {
    let last = null;
    for (const el of menu.children) {
      if (el.hidden || el.collapsed || getComputedStyle(el).display == "none") {
        continue;
      }
      if (el.localName == "menuseparator") {
        if (!last || last.localName == "menuseparator") {
          el.hidden = true;
          continue;
        }
      }
      last = el;
    }
    if (last?.localName == "menuseparator") {
      last.hidden = true;
    }
  }

  function onShowing(event) {
    const menu = event.target;
    if (menu.id != MENU || !window.gContextMenu) {
      return;
    }
    for (const id of HIDE) {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = true;
      }
    }
    for (const [id, words] of Object.entries(WORDS)) {
      const el = document.getElementById(id);
      if (el && el.getAttribute("label") != words) {
        el.removeAttribute("data-l10n-id");
        el.setAttribute("label", words);
      }
    }
    if (gContextMenu.onPlainTextLink) {
      for (const id of LINK) {
        const el = document.getElementById(id);
        if (el) {
          el.hidden = true;
        }
      }
    }
    nameNewTab(altAtPress);
    goToItem();
    // Search's order on a link: New Tab, Split View, Private Tab.
    const split = document.getElementById("context-zenSplitLink");
    const newTab = document.getElementById("context-openlinkintab");
    if (split && newTab && newTab.nextElementSibling !== split) {
      newTab.after(split);
    }
    // Select All only in a text box, as WebKit's menu has it (Search shows none on a page).
    const selectAll = document.getElementById("context-selectall");
    if (selectAll && !gContextMenu.onTextInput) {
      selectAll.hidden = true;
    }
    // The page's own address, when it carries trackers and nothing more particular was clicked.
    const plain = !gContextMenu.onLink && !gContextMenu.onImage && !gContextMenu.onVideo && !gContextMenu.onAudio &&
      !gContextMenu.isTextSelected && !gContextMenu.onTextInput;
    const page = gBrowser.selectedBrowser.currentURI;
    const clean = plain ? stripped(page) : null;
    pageCleanItem(menu).hidden = !clean || clean.spec == page.spec;
    tidy(menu);
  }

  // After Firefox has chosen its items for what was clicked (its own listener is on the menu).
  document.addEventListener("popupshowing", onShowing);
  // On the window: the menu itself isn't in the document yet as this runs.
  window.addEventListener("command", onCommand, true);
  // The event Firefox opens the menu with is a new one, without the keys held (ContextMenuParent):
  // the press on the page says whether Alt was.
  window.addEventListener("mousedown", event => {
    if (event.button == 2) {
      altAtPress = event.altKey;
    }
  }, true);
  // Alt pressed or let go while the menu is up is seen as the pointer moves over it.
  window.addEventListener("mousemove", event => {
    if (event.target.closest?.(`#${MENU}`)) {
      nameNewTab(event.altKey);
    }
  }, true);
  window.addEventListener("unload", () => document.removeEventListener("popupshowing", onShowing), { once: true });
})();
