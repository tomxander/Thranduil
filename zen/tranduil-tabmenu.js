/* Tranduil: Search's tab right-click menu (TabBar.swift:2212-2428), on Firefox's and Zen's.
 *
 *   [Move to Group] · [Move to Folder] · Pin / Unpin · [pin: Keep in Every Space or Only in This Space, Back to Pinned
 *   Page, Edit Pinned URL] · Open in Split View, or on a split: Swap Pages · [Remove from Split View] ·
 *   Separate Split Tabs · Close Both Pages ·
 *   Move to New Window
 *   ———
 *   Rename · Duplicate · Site Information… · [Block Ads and Trackers] · [Keep This Site Awake] ·
 *   [Darken This Site] ·
 *   Copy Address · Copy as Markdown Link · Copy Clean Link ·
 *   Share… · Mute Tab · Put to Sleep
 *   ———
 *   Close Tab · Close Other Tabs · Close Tabs Above · Close Tabs Below · Reopen Closed Tab
 *
 * Firefox's and Zen's own items are moved into that order and given Search's words; the ones Search
 * doesn't have are hidden (by name only: anything Zen adds later stays visible). With several tabs
 * picked it is Search's menu for several (TabBar.swift:2339-2415): Move to Group · Pin or Unpin 3 Tabs ·
 * Open 3 Tabs in Split View · Copy Addresses · Share… · Mute 3 Tabs · Put 3 Tabs to Sleep · Close 3 Tabs ·
 * Close Other Tabs, Pin only when every one can be pinned. Block Ads and Trackers is the
 * switch Search's site card has (SiteCard.swift:715-733), here until Tranduil has a site card: off
 * for the tab's site and its subdomains, and the page reloads. Darken This Site is the card's dark
 * pages switch (SiteCard.swift:531-537, 694-718), with its key: on the page at once.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const MENU = "tabContextMenu";
  // Firefox's and Zen's items Search's menu doesn't have (Search: setting-dependent or absent).
  const HIDE = ["context_reloadTab",
    "context_zen-edit-tab-icon", "context_bookmarkTab", "context_reopenInContainer", "context_selectAllTabs",
    "context_closeDuplicateTabs", "context_closeTabOptions", "context_moveTabOptions",
    "context_zen-add-domain-to-routing", "context_zenShareSplitView",
    // Firefox's group items: Search's Move to Group takes their place (tranduil-groups.js).
    "context_moveTabToNewGroup", "context_moveTabToGroup", "context_ungroupTab"];
  // Search's words for Firefox's and Zen's items, with one tab.
  const WORDS = {
    "context_pinTab": "Pin",
    "context_unpinTab": "Unpin",
    // Zen's essentials are Search's pins kept in every space (TabBar.swift:2494).
    "context_zen-add-essential": "Keep in Every Space",
    "context_zen-remove-essential": "Only in This Space",
    "context_zenSplitTabs": "Open in Split View",
    "context_openTabInWindow": "Move to New Window",
    "context_zen-edit-tab-title": "Rename",
    "context_duplicateTab": "Duplicate",
    "context_unloadTab": "Put to Sleep",
    "context_zen-reset-pinned-tab": "Back to Pinned Page",
    "context_closeTab": "Close Tab",
    "context_closeOtherTabs": "Close Other Tabs",
    "context_closeTabsToTheStart": "Close Tabs Above",
    "context_closeTabsToTheEnd": "Close Tabs Below",
    "context_shareTabURL": "Share…",
  };
  // Search's words with several tabs picked, `n` of them.
  const MANY = {
    "context_pinSelectedTabs": n => `Pin ${n} Tabs`,
    "context_unpinSelectedTabs": n => `Unpin ${n} Tabs`,
    "context_zenSplitTabs": n => `Open ${n} Tabs in Split View`,
    "context_unloadTab": n => `Put ${n} Tabs to Sleep`,
    "context_closeTab": n => `Close ${n} Tabs`,
    "context_closeOtherTabs": () => "Close Other Tabs",
    "context_shareTabURL": () => "Share…",
    "context_shareSelectedTabs": () => "Share…",
  };
  // What Search's menu for several tabs doesn't have.
  const HIDE_MANY = ["context_reloadSelectedTabs", "context_duplicateTab", "context_duplicateTabs",
    "context_bookmarkSelectedTabs", "context_zen-add-essential", "context_zen-remove-essential",
    "context_zen-edit-tab-title", "context_closeTabsToTheStart",
    "context_closeTabsToTheEnd", "context_undoCloseTab", "tranduil-tab-info", "tranduil-tab-copy-markdown",
    "tranduil-tab-copy-clean"];
  // The order, top to bottom; "-" is a divider of ours. Missing ids are skipped.
  const ORDER = [
    "tranduil-tab-group", "context_zenMoveToFolder", "context_pinTab", "context_pinSelectedTabs",
    "context_unpinTab", "context_unpinSelectedTabs", "context_zen-add-essential",
    "context_zen-remove-essential", "context_zen-reset-pinned-tab",
    "context_zen-edit-pinned-page", "tranduil-tab-swap", "context_zenSplitTabs", "tranduil-tab-separate",
    "tranduil-tab-close-split", "context_openTabInWindow", "-",
    "context_zen-edit-tab-title", "context_duplicateTab", "tranduil-tab-info", "tranduil-tab-shield", "tranduil-tab-awake", "tranduil-tab-dusk", "tranduil-tab-copy",
    "tranduil-tab-copy-markdown", "tranduil-tab-copy-clean", "context_shareTabURL", "context_shareSelectedTabs", "tranduil-tab-sidepanel",
    "context_toggleMuteTab", "context_toggleMuteSelectedTabs",
    "context_unloadTab", "-",
    "context_closeTab", "context_closeOtherTabs", "context_closeTabsToTheStart", "context_closeTabsToTheEnd",
    "context_undoCloseTab",
  ];

  const { TranduilShield } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-shield.sys.mjs");
  const tab = () => TabContextMenu.contextTab;
  const tabs = () => (tab()?.multiselected ? gBrowser.selectedTabs : [tab()]).filter(Boolean);

  function copy(text) {
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text);
  }

  function cleanLink(uri) {
    try {
      const stripped = Cc["@mozilla.org/url-query-string-stripper;1"]
        .getService(Ci.nsIURLQueryStringStripper).stripForCopyOrShare(uri);
      return (stripped ?? uri).displaySpec;
    } catch (e) {
      return uri.displaySpec;
    }
  }

  function item(id, label, run) {
    const el = document.createXULElement("menuitem");
    el.id = id;
    el.setAttribute("label", label);
    el.addEventListener("command", run);
    return el;
  }

  /** The tab's split brought to the front, as Search's focusPane does, then `run` on it. */
  function onSplit(run) {
    const t = tab();
    if (!t || !window.TranduilSplit) {
      return;
    }
    if (gBrowser.selectedTab !== t) {
      gBrowser.selectedTab = t;
    }
    run(window.TranduilSplit);
  }

  function build(menu) {
    if (document.getElementById("tranduil-tab-copy")) {
      return;
    }
    const own = [
      item("tranduil-tab-info", "Site Information…", () => {
        // The tab's site card: Firefox's Page Info for it (Search: the site card, Site.swift).
        gBrowser.selectedTab = tab();
        document.getElementById("View:PageInfo")?.doCommand();
      }),
      item("tranduil-tab-shield", "Block Ads and Trackers", () => {
        const browser = tab()?.linkedBrowser;
        const host = browser?.currentURI?.host;
        if (host) {
          TranduilShield.pause(host, TranduilShield.isPaused(host) ? false : true);
          browser.reload();
        }
      }),
      // Search's site card switch (SiteCard.swift:463): never slept or closed on its own.
      item("tranduil-tab-awake", "Keep This Site Awake", () => {
        const t = tab();
        window.TranduilAwake?.keep(t, !window.TranduilAwake.keeps(t));
      }),
      // Search's site card switch (SiteCard.swift:531-537): the site darkened, or left as it is.
      item("tranduil-tab-dusk", "Darken This Site", () => {
        const browser = tab()?.linkedBrowser;
        if (browser && window.TranduilDuskUI) {
          window.TranduilDuskUI.dusk(!window.TranduilDuskUI.dusked(browser), browser);
        }
      }),
      item("tranduil-tab-copy", "Copy Address", () => copy(tabs().map(t => t.linkedBrowser.currentURI.displaySpec).join("\n"))),
      item("tranduil-tab-copy-markdown", "Copy as Markdown Link", () =>
        copy(tabs().map(t => `[${t.label}](${t.linkedBrowser.currentURI.displaySpec})`).join("\n"))),
      item("tranduil-tab-copy-clean", "Copy Clean Link", () => copy(tabs().map(t => cleanLink(t.linkedBrowser.currentURI)).join("\n"))),
      // A split tab's own items (TabBar.swift:2542-2556), on the split it is in.
      item("tranduil-tab-swap", "Swap Pages", () => onSplit(s => s.swap())),
      item("tranduil-tab-separate", "Separate Split Tabs", () => onSplit(s => s.separate())),
      item("tranduil-tab-close-split", "Close Both Pages", () => onSplit(s => s.closeAll())),
      // Search's Open in Side Panel (TabBar.swift:2622-2624).
      item("tranduil-tab-sidepanel", "Open in Side Panel", () => window.TranduilSidePanel?.thisPage(tab())),
    ];
    for (const el of own) {
      menu.append(el);
    }
    // Firefox's share item has no id of its own.
    const share = [...menu.children].find(m => m.classList.contains("share-tab-url-item") || m.getAttribute("data-l10n-id") == "tab-context-share-url");
    if (share && !share.id) {
      share.id = "context_shareTabURL";
    }
    // Into Search's order: each in turn goes to the end of the menu.
    for (const id of ORDER) {
      if (id == "-") {
        const sep = document.createXULElement("menuseparator");
        sep.setAttribute("tranduil-sep", "true");
        menu.append(sep);
        continue;
      }
      const el = document.getElementById(id);
      if (el) {
        menu.append(el);
      }
    }
  }

  function relabel(el, label, single) {
    if (!el) {
      return;
    }
    if (single) {
      if (!el.hasAttribute("tranduil-l10n")) {
        el.setAttribute("tranduil-l10n", el.getAttribute("data-l10n-id") ?? "");
      }
      el.removeAttribute("data-l10n-id");
      el.setAttribute("label", label);
    } else if (el.getAttribute("tranduil-l10n")) {
      // Several tabs: Firefox's counted words again.
      document.l10n.setAttributes(el, el.getAttribute("tranduil-l10n"), JSON.parse(el.getAttribute("data-l10n-args") || "{}"));
    }
  }

  /** Several tabs picked: Search's words, and Pin or Unpin only when every one of them can take it. */
  function forMany(picked) {
    for (const [id, words] of Object.entries(MANY)) {
      relabel(document.getElementById(id), words(picked.length), true);
    }
    const mute = document.getElementById("context_toggleMuteSelectedTabs");
    // Firefox turns them all the way the clicked one isn't.
    relabel(mute, `${tab().hasAttribute("muted") ? "Unmute" : "Mute"} ${picked.length} Tabs`, true);
    const web = t => /^https?$/.test(t.linkedBrowser?.currentURI?.scheme ?? "");
    const pin = document.getElementById("context_pinSelectedTabs");
    const unpin = document.getElementById("context_unpinSelectedTabs");
    if (pin) {
      pin.hidden = !picked.every(t => !t.pinned && web(t));
    }
    if (unpin) {
      unpin.hidden = !picked.every(t => t.pinned && !t.hasAttribute("zen-essential"));
    }
  }

  function onShowing(event) {
    const menu = event.target;
    if (menu.id != MENU) {
      return;
    }
    build(menu);
    // Firefox makes its Share item anew each time the menu opens, where it always stood: the new
    // one takes the old one's place in Search's order.
    const placed = document.getElementById("context_shareTabURL");
    for (const share of menu.querySelectorAll(":scope > .share-tab-url-item")) {
      if (share !== placed && placed) {
        placed.replaceWith(share);
        share.id = "context_shareTabURL";
      }
    }
    const single = !tab()?.multiselected;
    for (const [id, words] of Object.entries(WORDS)) {
      relabel(document.getElementById(id), words, single);
    }
    const picked = tabs();
    if (!single) {
      forMany(picked);
    }
    for (const id of single ? HIDE : [...HIDE, ...HIDE_MANY]) {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = true;
      }
    }
    for (const id of single ? HIDE_MANY.filter(i => i.startsWith("tranduil-")) : []) {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = false;
      }
    }
    document.getElementById("tranduil-tab-copy")?.setAttribute("label", single ? "Copy Address" : "Copy Addresses");
    // Firefox's own dividers go; ours stand where Search's are.
    for (const sep of menu.querySelectorAll(":scope > menuseparator:not([tranduil-sep])")) {
      sep.hidden = true;
    }
    // On a tab in a split, Search's split items (TabBar.swift:2442-2556). Zen's split item takes
    // that tab out of it: Remove from Split View, with more than two pages only; with two, Separate
    // Split Tabs does the same. Pin pins the whole split, as Pin Split View.
    const split = document.getElementById("context_zenSplitTabs");
    const inSplit = single && !!tab()?.group?.hasAttribute("split-view-group");
    const pages = inSplit ? tab().group.tabs?.length ?? 2 : 0;
    if (split && inSplit) {
      split.removeAttribute("data-l10n-id");
      split.setAttribute("label", "Remove from Split View");
      split.hidden = pages <= 2;
    }
    for (const id of ["tranduil-tab-swap", "tranduil-tab-separate", "tranduil-tab-close-split"]) {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = !inSplit;
      }
    }
    document.getElementById("tranduil-tab-close-split")?.setAttribute("label", pages > 2 ? "Close All Pages" : "Close Both Pages");
    const pin = document.getElementById("context_pinTab");
    if (pin && inSplit && !pin.hidden) {
      pin.setAttribute("label", "Pin Split View");
    }
    // Keep in Every Space is a pin's (Search's pin menu): not offered on a tab that isn't pinned.
    const everywhere = document.getElementById("context_zen-add-essential");
    if (everywhere) {
      everywhere.hidden = !tab()?.pinned || tab().hasAttribute("zen-essential") || everywhere.hidden;
    }
    // Block Ads and Trackers: for one web page, with blocking on.
    const shield = document.getElementById("tranduil-tab-shield");
    if (shield) {
      const uri = tab()?.linkedBrowser?.currentURI;
      const web = /^https?$/.test(uri?.scheme ?? "") && !!uri?.host;
      shield.hidden = !single || !web || !TranduilShield.on;
      shield.setAttribute("type", "checkbox");
      shield.setAttribute("checked", String(web && !TranduilShield.isPaused(uri.host)));
    }
    // Open in Side Panel: with websites in the side panel on; greyed for a page not of the web or
    // a private tab's.
    const panel = document.getElementById("tranduil-tab-sidepanel");
    if (panel) {
      const browser = tab()?.linkedBrowser;
      panel.hidden = !single || !window.TranduilSidePanel?.on();
      panel.disabled = !/^https?$/.test(browser?.currentURI?.scheme ?? "") ||
        (!!browser && PrivateBrowsingUtils.isBrowserPrivate(browser));
    }
    const awake = document.getElementById("tranduil-tab-awake");
    if (awake) {
      const host = window.TranduilAwake?.host(tab());
      awake.hidden = !single || !host;
      awake.setAttribute("type", "checkbox");
      awake.setAttribute("checked", String(!!host && window.TranduilAwake.keeps(tab())));
    }
    // Darken This Site: only while dark pages are on and doing something (SiteCard.swift:534).
    const dusk = document.getElementById("tranduil-tab-dusk");
    if (dusk) {
      const browser = tab()?.linkedBrowser;
      const can = single && !!browser && !!window.TranduilDuskUI?.can(browser);
      dusk.hidden = !can;
      dusk.setAttribute("type", "checkbox");
      dusk.setAttribute("acceltext", "Ctrl+Shift+D");
      dusk.setAttribute("checked", String(can && window.TranduilDuskUI.dusked(browser)));
    }
    // Close Other / Above / Below are only offered where there's something to close.
    for (const id of ["context_closeOtherTabs", "context_closeTabsToTheStart", "context_closeTabsToTheEnd"]) {
      const el = document.getElementById(id);
      if (el) {
        el.hidden = el.disabled || (!single && HIDE_MANY.includes(id));
      }
    }
  }

  document.addEventListener("popupshowing", onShowing);
  window.addEventListener("unload", () => document.removeEventListener("popupshowing", onShowing), { once: true });
})();
