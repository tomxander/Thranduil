/* Tranduil: Search's menu bar, in the column's menu button (App.swift:103-640).
 *
 * Windows has no menu bar, so the button opens Search's as one menu: Search's app menu (About,
 * updates), then File, Edit, View, Tabs, Bookmarks and History, each a submenu in Search's order and
 * words, then Settings…, Passwords… and Quit. Every item runs what Tranduil already does, with its
 * key shown beside it. Search's items Tranduil can't do yet are left out, not offered empty
 * (docs/search-map/actions.md lists them). Firefox's own panel still shows its update notices.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const ID = "tranduil-menu";
  const lazy = {};
  ChromeUtils.defineESModuleGetters(lazy, {
    BookmarkHTMLUtils: "resource://gre/modules/BookmarkHTMLUtils.sys.mjs",
    MigrationUtils: "resource:///modules/MigrationUtils.sys.mjs",
    TranduilDusk: "chrome://browser/content/zen-styles/tranduil-dusk.sys.mjs",
  });

  /* ---------- what the items ask about ---------- */

  const tab = () => gBrowser.selectedTab;
  const uri = () => gBrowser.selectedBrowser.currentURI;
  // A page from the web or a file: not a new tab, Settings or another of Tranduil's own pages.
  const isWeb = () => ["http", "https", "file"].includes(uri().scheme);
  const isBlank = () => ["about:blank", "about:newtab", "about:home"].includes(uri().spec);
  const sidebar = () => Services.prefs.getBoolPref("zen.tabs.vertical", true);
  const finding = () => !!window.gFindBarInitialized && !gFindBar.hidden;
  const isPrivate = () => PrivateBrowsingUtils.isWindowPrivate(window);
  const split = () => window.TranduilSplit;
  const panel = () => window.TranduilSidePanel;
  const ARCHIVE = "chrome://browser/content/zen-styles/tranduil-archive.xhtml";

  function copy(text) {
    Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(text);
  }

  function run(command) {
    document.getElementById(command)?.doCommand();
  }

  /* ---------- what some items do ---------- */

  // File › Export Bookmarks…: the file every browser imports (BookmarksExport.swift).
  function exportBookmarks() {
    const picker = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    picker.init(window.browsingContext, "Export Bookmarks", Ci.nsIFilePicker.modeSave);
    picker.appendFilters(Ci.nsIFilePicker.filterHTML);
    picker.defaultString = "bookmarks.html";
    picker.open(result => {
      if (result != Ci.nsIFilePicker.returnCancel && picker.file) {
        lazy.BookmarkHTMLUtils.exportToFile(picker.file.path).catch(console.error);
      }
    });
  }

  // View's fold item (Fold.swift:57-75): a narrowed column gets its titles back; otherwise the
  // column, or the strip across the top, folds away or comes back.
  const narrowed = () => document.documentElement.getAttribute("zen-sidebar-expanded") != "true";
  const folded = () => !!window.gZenCompactModeManager?.preference;
  function foldTitle() {
    if (sidebar() && narrowed() && !folded()) {
      return "Show Sidebar Titles";
    }
    if (sidebar()) {
      return folded() ? "Show Sidebar" : "Hide Sidebar";
    }
    return folded() ? "Show Tab Bar" : "Hide Tab Bar";
  }
  function fold() {
    if (sidebar() && narrowed() && !folded()) {
      Services.prefs.setBoolPref("tranduil.sidebar.narrowed", false);
      Services.prefs.setBoolPref("zen.view.sidebar-expanded", true);
      return;
    }
    run("cmd_toggleCompactModeIgnoreHover");
  }

  // The update waiting to be put in, if there is one (Search's UpdateMenuItem).
  const update = () => AppMenuNotifications.notifications.find(n => n.id.startsWith("update-"));

  // History's last few places (History.recent: eight, newest first), each in a new tab in front.
  function recentlyVisited() {
    const history = PlacesUtils.history;
    const query = history.getNewQuery();
    const options = history.getNewQueryOptions();
    options.sortingMode = options.SORT_BY_DATE_DESCENDING;
    options.resultType = options.RESULTS_AS_URI;
    options.maxResults = 8;
    const root = history.executeQuery(query, options).root;
    root.containerOpen = true;
    const pages = [];
    for (let i = 0; i < root.childCount; i++) {
      const node = root.getChild(i);
      pages.push(page(node.title || node.uri.replace(/^https?:\/\/(www\.)?/, ""), node.uri, () =>
        openTrustedLinkIn(node.uri, "tab", { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() })));
    }
    root.containerOpen = false;
    return pages;
  }

  // The ten tabs closed last in this window, each back where it was.
  function recentlyClosed() {
    return SessionStore.getClosedTabDataForWindow(window).slice(0, 10).map((closed, index) => {
      const entry = closed.state.entries[closed.state.index - 1] ?? closed.state.entries.at(-1);
      return page(closed.title || entry?.url || "", entry?.url, () => SessionStore.undoCloseTab(window, index));
    });
  }

  // The bookmarks under the Bookmarks menu (BookmarkMenu, Bookmarks.swift:1856-2120). Search keeps
  // one list; Firefox keeps three roots, so they read as one: the bar's, the menu's, then the others.
  const ROOTS = () => [PlacesUtils.bookmarks.toolbarGuid, PlacesUtils.bookmarks.menuGuid, PlacesUtils.bookmarks.unfiledGuid];
  const pretty = url => url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "");

  // A folder's folders and bookmarks, in its order. Lines and Firefox's saved searches have no
  // place in Search's list.
  function bookmarks(guid) {
    const root = PlacesUtils.getFolderContents(guid, false, false).root;
    const out = [];
    for (let i = 0; i < root.childCount; i++) {
      const node = root.getChild(i);
      if (node.type == node.RESULT_TYPE_FOLDER) {
        out.push({ label: node.title, folder: node.bookmarkGuid });
      } else if (node.type == node.RESULT_TYPE_URI && !node.uri.startsWith("place:")) {
        // One without a name reads as its address.
        out.push({ label: node.title?.trim() || pretty(node.uri), bookmark: node.uri });
      }
    }
    root.containerOpen = false;
    return out;
  }

  // As Search's openBookmark: in place of a new tab, else in a new tab in front; with Ctrl, behind.
  function openBookmark(url, event) {
    const behind = !!event?.ctrlKey;
    const here = !behind && isBlank() && !tab().pinned;
    openTrustedLinkIn(url, here ? "current" : "tab", {
      inBackground: behind,
      triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
    });
  }

  // A folder's own bookmarks, not those of the folders in it, each in a new tab behind, at the end.
  function openAll(urls) {
    for (const url of urls) {
      openTrustedLinkIn(url, "tab", {
        inBackground: true,
        tabIndex: gBrowser.tabs.length,
        triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
      });
    }
  }

  // The bar's letter for a site whose icon isn't kept: the letter, muted, on a faint square.
  function letter(url) {
    let host = "";
    try {
      host = Services.io.newURI(url).host.replace(/^www\./, "");
    } catch {}
    const text = (host[0] ?? "\u2022").toUpperCase().replace(/[<>&]/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">` +
      `<rect width="16" height="16" rx="3.5" fill="#808080" fill-opacity="0.16"/>` +
      `<text x="8" y="8" dy="0.35em" text-anchor="middle" font-family="system-ui, sans-serif" ` +
      `font-size="9" font-weight="500" fill="#8a8a8a">${text}</text></svg>`;
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }

  /* ---------- the menu, as Search's menu bar has it ---------- */

  // An item: its words (or a function giving them), and a command id or a function to run.
  // off: greyed. when: left out when false. check: a tick. key: the key whose letters it shows.
  const item = (label, action, more = {}) => ({ label, action, ...more });

  /** Edit Site Style…: Zen's Boosts editor for the site in front (Search's editSiteStyle). */
  function editSiteStyle() {
    let domain = "";
    try {
      domain = gBrowser.currentURI.host;
    } catch (e) {}
    if (!domain) {
      return;
    }
    const { gZenBoostsManager } = ChromeUtils.importESModule("resource:///modules/zen/boosts/ZenBoostsManager.sys.mjs");
    const boost = gZenBoostsManager.createNewBoost(domain);
    if (boost) {
      gZenBoostsManager.openBoostWindow(window, boost, gBrowser.currentURI);
    }
  }
  const markdownHere = () => !!window.TranduilMarkdown?.here();
  const menu = (label, items) => ({ label, items });
  const heading = label => ({ label, heading: true });
  const page = (label, url, action) => ({ label, url, action });
  const SEP = "-";
  // A divider shown only when its when() says so.
  const SEP_ITEM = { sep: true };

  const FILE = () => [
    item("New Window", "cmd_newNavigator"),
    // The profiles, once there is more than one (App.swift:106-118; tranduil-profiles.js).
    { label: "Profile", items: [], profiles: true, when: () => !!window.TranduilProfiles?.several() },
    item("New Tab", "cmd_newNavigatorTab", { key: "key_newNavigatorTab" }),
    item("New Private Tab", "Tools:PrivateBrowsing"),
    item("Reopen Closed Tab", "History:RestoreLastClosedTabOrWindowOrSession", {
      off: () => !SessionStore.getClosedTabCountForWindow(window) && !SessionStore.getClosedWindowCount(),
    }),
    SEP,
    item("Open Address…", "Browser:OpenLocation"),
    item("Open File…", "Browser:OpenFile"),
    SEP,
    item("Bring Things Over…", () => lazy.MigrationUtils.showMigrationWizard(window, {
      entrypoint: lazy.MigrationUtils.MIGRATION_ENTRYPOINTS.FILE_MENU,
    })),
    item("Export Bookmarks…", exportBookmarks),
    SEP,
    // A .md file open for editing (App.swift:159-165).
    item("Save", () => window.TranduilMarkdown.ask("save"), { when: markdownHere, keyText: "Ctrl+S" }),
    item("Save As…", () => window.TranduilMarkdown.ask("saveAs"), { when: markdownHere, keyText: "Ctrl+Shift+S" }),
    { ...SEP_ITEM, when: markdownHere },
    item("Save Page As…", "Browser:SavePage", { off: () => !isWeb() }),
    item("Print…", "cmd_print", { off: () => !isWeb() }),
    SEP,
    item("Close Tab", "cmd_close"),
    item("Close Window", "cmd_closeWindow"),
    // A coding agent connected: Stop, one click away (StopAgentMenuItem; tranduil-agents.js).
    { ...SEP_ITEM, when: () => !!window.TranduilAgentsUI?.any() },
    item("Stop Agent", () => window.TranduilAgentsUI.stopAll(), { when: () => !!window.TranduilAgentsUI?.any() }),
  ];

  const EDIT = () => [
    item("Undo", "cmd_undo", { key: "key_undo" }),
    // Firefox's Redo key (Ctrl+Y) is Show History now; Ctrl+Shift+Z still redoes, with no key of its own.
    item("Redo", "cmd_redo", { keyText: "Ctrl+Shift+Z" }),
    SEP,
    item("Cut", "cmd_cut", { key: "key_cut" }),
    item("Copy", "cmd_copy", { key: "key_copy" }),
    item("Paste", "cmd_paste", { key: "key_paste" }),
    item("Paste and Match Style", "cmd_pasteNoFormatting"),
    item("Delete", "cmd_delete"),
    item("Select All", "cmd_selectAll", { key: "key_selectAll" }),
    item("Copy Clean Link", "Tranduil:CopyCleanLink", { off: isBlank }),
    SEP,
    item("Find on Page…", "cmd_find", { off: () => !isWeb() }),
    item("Find Next", "cmd_findAgain", { off: () => !finding() }),
    item("Find Previous", "cmd_findPrevious", { off: () => !finding() }),
  ];

  const VIEW = () => {
    const dusk = lazy.TranduilDusk;
    return [
      // A .md file from this PC: its source or its preview (App.swift:226-229, MarkdownEditMenu).
      item("Edit Markdown", () => window.TranduilMarkdown.ask("edit"), {
        when: markdownHere, check: () => !!window.TranduilMarkdown?.here()?.editing,
      }),
      item("Show Tabs in Sidebar", "Tranduil:TabsInSidebar", { check: sidebar }),
      item(foldTitle, fold, { key: "zen-compact-mode-toggle" }),
      SEP,
      // Every group of the space at once (Shortcuts.swift:278-279).
      item("Fold All Groups", "Tranduil:FoldAllGroups", { off: () => !window.TranduilGroups?.groups().length }),
      item("Unfold All Groups", "Tranduil:UnfoldAllGroups", { off: () => !window.TranduilGroups?.groups().length }),
      item("Reload Page", "Browser:Reload", { key: "key_reload" }),
      item("Reload Page From Origin", "Browser:ReloadSkipCache"),
      // Search's Clear Site Data and Reload… (App.swift:269-271; tranduil-sitedata.js).
      item("Clear Site Data and Reload…", "Tranduil:ClearSiteAndReload", { off: () => !window.TranduilSiteData?.site() }),
      item("Reading Mode", "View:ReaderView"),
      item("Float Video", "View:PictureInPicture"),
      // Websites in the side panel, only once they are on (Settings › General; App.swift:276-289).
      {
        ...menu("Side Panel", [
          item(() => panel()?.shown() ? "Close Side Panel" : "Show Side Panel", () => panel()?.toggle()),
          SEP,
          ...(panel()?.OFFERED ?? []).map(site => item(site.name, () => panel()?.site(site.url))),
          SEP,
          item("This Page", () => panel()?.thisPage(), { off: () => !["http", "https"].includes(uri().scheme) }),
        ]),
        when: () => !!panel()?.on(),
      },
      // Only once darkening is on (Settings › Appearance).
      { ...SEP_ITEM, when: () => dusk.on },
      item("Darken This Site", "Tranduil:Darken", {
        when: () => dusk.on, check: () => window.TranduilDuskUI?.dusked(), off: () => !window.TranduilDuskUI?.can(),
      }),
      item("Pause Darkening", "Tranduil:PauseDarkening", { when: () => dusk.on, check: () => dusk.paused }),
      SEP,
      item("Capture…", "Browser:Screenshot", { off: () => !isWeb() }),
      item("Hide Elements…", "Tranduil:HideElements"),
      item("Hidden on This Site…", "Tranduil:HiddenOnThisSite"),
      item("Edit Site Style…", editSiteStyle, { off: () => !isWeb() || PrivateBrowsingUtils.isWindowPrivate(window) }),
      SEP,
      item("Zoom In", "cmd_fullZoomEnlarge"),
      item("Zoom Out", "cmd_fullZoomReduce"),
      item(() => {
        const percent = Math.round(ZoomManager.getZoomForBrowser(gBrowser.selectedBrowser) * 100);
        return percent == 100 ? "Actual Size" : `Actual Size (${percent}%)`;
      }, "cmd_fullZoomReset"),
      SEP,
      item("Web Inspector", "Tranduil:WebInspector"),
      item("JavaScript Console", "Tranduil:JavaScriptConsole"),
      item("Inspect Element", "Tranduil:InspectElement"),
      SEP,
      item(() => window.fullScreen ? "Exit Full Screen" : "Enter Full Screen", "View:FullScreen"),
    ];
  };

  const TABS = () => [
    item("Back", "Browser:Back"),
    item("Forward", "Browser:Forward"),
    SEP,
    item("Next Tab", "Browser:NextTab"),
    item("Previous Tab", "Browser:PrevTab"),
    item("Search Tabs…", "Browser:SearchTabs"),
    SEP,
    // Split view (App.swift:395-427; tranduil-split.js). Focus Left and Right have no key: Search's
    // are Control+Cmd+arrows, and Ctrl+Win+arrows are Windows' own.
    item(() => split().splitTitle, () => split().key(), { off: () => !split().canSplit, key: keyFor("Tranduil:SplitPage") }),
    item("Add Page to Split View", () => split().addPage(), { when: () => split().on, off: () => !split().canAdd }),
    item("Focus Left Page", () => split().focus(true), { off: () => !split().on }),
    item("Focus Right Page", () => split().focus(false), { off: () => !split().on }),
    item("Swap Pages", () => split().swap(), { off: () => !split().on }),
    item("Separate Split Tabs", () => split().separate(), {
      when: () => split().splitTitle == "Split Current Page", off: () => !split().on,
    }),
    item(() => split().count > 2 ? "Close All Pages" : "Close Both Pages", () => split().closeAll(), { off: () => !split().on }),
    SEP,
    item(() => tab().pinned ? "Unpin Tab" : "Pin Tab", "cmd_zenTogglePinTab", {
      off: () => !tab().pinned && (!isWeb() || isPrivate()),
    }),
    item("Rename Tab", () => gZenTabRenamer.start({ target: tab(), type: "command" })),
    item("Duplicate Tab", "Browser:DuplicateTab", { off: () => !isWeb() }),
    item("Copy Address", () => copy(uri().displaySpec), { off: () => !isWeb() }),
    item("Copy as Markdown Link", () => copy(`[${tab().label}](${uri().displaySpec})`), { off: () => !isWeb() }),
    item("Paste and Go", "Tranduil:PasteAndGo"),
    SEP,
    item("Close Other Tabs", () => gBrowser.removeAllTabsBut(tab()), { off: () => gBrowser.visibleTabs.length < 2 }),
    item(() => sidebar() ? "Close Tabs Above" : "Close Tabs to the Left", () => gBrowser.removeTabsToTheStartFrom(tab()), {
      off: () => !gBrowser._getTabsToTheStartFrom(tab()).length,
    }),
    item(() => sidebar() ? "Close Tabs Below" : "Close Tabs to the Right", () => gBrowser.removeTabsToTheEndFrom(tab()), {
      off: () => !gBrowser._getTabsToTheEndFrom(tab()).length,
    }),
    item("Put Tab to Sleep", () => gBrowser.explicitUnloadTabs([tab()]), { off: () => !isWeb() || !!tab().splitView }),
    item("Stop Sound in Tab", "cmd_toggleMute"),
  ];

  const BOOKMARKS = () => [
    item(() => document.getElementById("star-button")?.hasAttribute("starred") ? "Edit Bookmark…" : "Add This Page",
      "Browser:AddBookmarkAs", { off: () => !isWeb() }),
    item("Bookmark All Tabs…", "Browser:BookmarkAllTabs"),
    item("Show Bookmarks…", "Browser:ShowAllBookmarks"),
    // Shortcuts.swift:399 (tranduil-bar.js).
    item("Show Bookmarks Bar", () => window.TranduilBar?.toggle(), { check: () => !!window.TranduilBar?.shown() }),
    SEP,
    ...ROOTS().flatMap(bookmarks),
  ];

  const HISTORY = () => {
    const closed = recentlyClosed();
    return [
      heading("Recently Visited"),
      ...recentlyVisited(),
      ...(closed.length ? [SEP, heading("Recently Closed"), ...closed] : []),
      SEP,
      item("Show History…", "Browser:ShowAllHistory"),
      item("Downloads…", "Tools:Downloads"),
      // Only while tabs close by themselves (Settings › Tabs; Archive.swift:12-17).
      item("Archived Tabs…", () => switchToTabHavingURI(ARCHIVE, true), {
        when: () => Services.prefs.getIntPref("tranduil.tabs.closeAfter.hours", 0) > 0,
      }),
      SEP,
      item("Clear Browsing Data…", "Tools:Sanitize"),
      item("Clear History…", "Tools:Sanitize", { key: "" }),
    ];
  };

  const TOP = () => [
    item("About Tranduil", () => openPreferences("paneAbout")),
    item(() => update()?.id == "update-restart" ? "Restart to Update" : "Check for Updates…", () => {
      const waiting = update();
      if (waiting?.mainAction) {
        waiting.mainAction.callback();
      } else {
        openAboutDialog();
      }
    }),
    SEP,
    menu("File", FILE()),
    menu("Edit", EDIT()),
    menu("View", VIEW()),
    menu("Tabs", TABS()),
    menu("Bookmarks", BOOKMARKS()),
    menu("History", HISTORY()),
    SEP,
    item("Settings…", () => openPreferences(), { key: "key_preferences" }),
    item("Passwords…", "Tranduil:Passwords"),
    SEP,
    item("Quit Tranduil", "cmd_quitApplication"),
  ];

  /* ---------- building it ---------- */

  // The key that runs a command, for the letters beside the item: Tranduil's own first, then one
  // with Ctrl, then any. Firefox's edit keys name no command: their items name them.
  function keyFor(command) {
    const keys = [...document.querySelectorAll("key")].filter(k =>
      k.id && k.getAttribute("disabled") != "true" && (k.getAttribute("key") || k.getAttribute("keycode")) &&
      k.getAttribute("command") == command);
    const best = keys.find(k => k.id.startsWith("tranduil-key")) ??
      keys.find(k => /accel|control/.test(k.getAttribute("modifiers") ?? "")) ?? keys[0];
    return best?.id;
  }

  const value = x => typeof x == "function" ? x() : x;

  function build(popup, entries) {
    const made = [];
    for (const entry of entries) {
      if (entry == SEP || entry.sep) {
        if (entry.when && !entry.when()) {
          continue;
        }
        // No divider first, last, or twice.
        if (made.length && made.at(-1).localName != "menuseparator") {
          made.push(document.createXULElement("menuseparator"));
        }
        continue;
      }
      if (entry.when && !entry.when()) {
        continue;
      }
      if (entry.folder) {
        made.push(folder(entry));
        continue;
      }
      if (entry.bookmark) {
        made.push(bookmark(entry));
        continue;
      }
      if (entry.items) {
        const sub = document.createXULElement("menu");
        sub.setAttribute("label", entry.label);
        const inner = document.createXULElement("menupopup");
        if (entry.profiles) {
          window.TranduilProfiles.fill(inner);
        } else {
          build(inner, entry.items);
        }
        sub.append(inner);
        made.push(sub);
        continue;
      }
      const el = document.createXULElement("menuitem");
      el.setAttribute("label", value(entry.label));
      if (entry.heading) {
        el.setAttribute("disabled", "true");
        el.classList.add("tranduil-menu-heading");
        made.push(el);
        continue;
      }
      if (entry.url) {
        el.classList.add("menuitem-iconic");
        el.setAttribute("image", "page-icon:" + entry.url);
        el.setAttribute("tooltiptext", entry.url);
      }
      const command = typeof entry.action == "string" ? entry.action : null;
      const key = entry.key ?? (command && keyFor(command));
      if (key) {
        el.setAttribute("key", key);
      } else if (entry.keyText) {
        el.setAttribute("acceltext", entry.keyText);
      }
      if (entry.check) {
        el.setAttribute("type", "checkbox");
        el.toggleAttribute("checked", !!entry.check());
      }
      const greyed = (entry.off && entry.off()) ||
        (command && document.getElementById(command)?.getAttribute("disabled") == "true");
      if (greyed) {
        el.setAttribute("disabled", "true");
      }
      el.addEventListener("command", () => (command ? run(command) : entry.action()));
      made.push(el);
    }
    while (made.at(-1)?.localName == "menuseparator") {
      made.pop();
    }
    popup.replaceChildren(...made);
  }

  // A bookmark folder: its items made as it opens, as Search's are.
  function folder(entry) {
    const sub = document.createXULElement("menu");
    sub.setAttribute("label", entry.label);
    sub.classList.add("menu-iconic", "bookmark-item");
    sub.setAttribute("container", "true");
    const inner = document.createXULElement("menupopup");
    inner.addEventListener("popupshowing", event => {
      if (event.target != inner) {
        return;
      }
      const kids = bookmarks(entry.folder);
      const made = kids.map(kid => (kid.folder ? folder(kid) : bookmark(kid)));
      if (!made.length) {
        const empty = document.createXULElement("menuitem");
        empty.setAttribute("label", "Empty");
        empty.setAttribute("disabled", "true");
        made.push(empty);
      }
      const urls = kids.filter(kid => kid.bookmark).map(kid => kid.bookmark);
      if (urls.length > 1) {
        const all = document.createXULElement("menuitem");
        all.setAttribute("label", "Open All in New Tabs");
        all.addEventListener("command", () => openAll(urls));
        made.push(document.createXULElement("menuseparator"), all);
      }
      inner.replaceChildren(...made);
    });
    sub.append(inner);
    return sub;
  }

  // A bookmark: its site's icon, or the letter when none is kept.
  function bookmark(entry) {
    const el = document.createXULElement("menuitem");
    el.setAttribute("label", entry.label);
    el.classList.add("menuitem-iconic", "bookmark-item");
    el.setAttribute("tooltiptext", entry.bookmark);
    el.setAttribute("image", "page-icon:" + entry.bookmark);
    try {
      PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(entry.bookmark)).then(icon => {
        if (!icon) {
          el.setAttribute("image", letter(entry.bookmark));
        }
      }, () => {});
    } catch {}
    el.addEventListener("command", event => openBookmark(entry.bookmark, event));
    return el;
  }

  let hiddenAt = 0;

  function popup() {
    let el = document.getElementById(ID);
    if (!el) {
      el = document.createXULElement("menupopup");
      el.id = ID;
      el.addEventListener("popupshowing", event => {
        if (event.target != el) {
          return;
        }
        // Undo, Cut, Copy and the rest follow what has focus, as Firefox's Edit menu does.
        goUpdateGlobalEditMenuItems(true);
        build(el, TOP());
        PanelUI.menuButton.setAttribute("open", "true");
      });
      el.addEventListener("popuphidden", event => {
        if (event.target == el) {
          PanelUI.menuButton.removeAttribute("open");
          hiddenAt = Date.now();
        }
      });
      document.getElementById("mainPopupSet").append(el);
    }
    return el;
  }

  // The button's mousedown and Enter call this (panelUI.js:330).
  PanelUI.toggle = function (event) {
    if (document.documentElement.hasAttribute("customizing")) {
      return;
    }
    const el = popup();
    // The click that closed the menu by landing on the button doesn't open it again.
    if (el.state == "open" || el.state == "showing" || Date.now() - hiddenAt < 200) {
      el.hidePopup();
      return;
    }
    const button = PanelUI.menuButton;
    const anchor = button.querySelector(".toolbarbutton-badge-stack") ?? button;
    el.openPopup(anchor, "after_start", 0, 0, false, false, event?.type == "mousedown" ? event : null);
  };
})();
