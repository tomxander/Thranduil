/* Tranduil: the bookmarks bar in the column. With Settings › Appearance › Show the bookmarks bar in
 * the sidebar on (and the bar shown, and the tabs in the column), the bar's bookmarks and folders are
 * rows at the top of the column in every space, under the pins, with a line under them, and the bar
 * across the top goes. A bookmark opens as it does from the bar; a folder opens in place, what it
 * holds set in under it, a chevron saying which way it is. Its menu: Open in New Tab, Edit…, Remove.
 * As Search's SideBookmarks (BookmarksBar.swift:328-560; SettingsIndex.swift:476-480).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { lines, shows, INDENT, GUTTER } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-sidemarks.sys.mjs");
  const ON = "tranduil.bookmarks.side";
  const OPEN = "tranduil.bookmarks.sideOpen";
  const BAR = "browser.toolbars.bookmarks.visibility";
  const VERTICAL = "zen.tabs.vertical";
  const PREFS = [ON, BAR, VERTICAL];

  let box = null;
  let roots = [];
  let menu = null;
  let menuNode = null;

  function active() {
    return shows({
      vertical: Services.prefs.getBoolPref(VERTICAL, true),
      visibility: Services.prefs.getStringPref(BAR, "never"),
      on: Services.prefs.getBoolPref(ON, false),
    });
  }

  function opened() {
    try {
      return new Set(JSON.parse(Services.prefs.getStringPref(OPEN, "[]")));
    } catch (e) {
      return new Set();
    }
  }

  function toggleFolder(guid) {
    const open = opened();
    open.has(guid) ? open.delete(guid) : open.add(guid);
    Services.prefs.setStringPref(OPEN, JSON.stringify([...open]));
  }

  // The bar's folder as a tree: bookmarks and folders, separators left out.
  function tree(node) {
    return (node.children ?? []).flatMap(child => {
      if (child.type == "text/x-moz-place-container") {
        return [{ guid: child.guid, title: child.title || "Folder", folder: true, children: tree(child) }];
      }
      if (child.type == "text/x-moz-place" && child.uri) {
        let host = "";
        try {
          host = Services.io.newURI(child.uri).host.replace(/^www\./, "");
        } catch (e) {}
        return [{ guid: child.guid, title: child.title || host || child.uri, url: child.uri, folder: false }];
      }
      return [];
    });
  }

  async function load() {
    try {
      const bar = await PlacesUtils.promiseBookmarksTree(PlacesUtils.bookmarks.toolbarGuid);
      roots = tree(bar ?? {});
    } catch (e) {
      roots = [];
    }
    draw();
  }

  function make() {
    const essentials = document.getElementById("zen-essentials");
    if (!essentials) {
      return null;
    }
    const el = document.createXULElement("vbox");
    el.id = "tranduil-sidemarks";
    essentials.after(el);
    return el;
  }

  function go(node, event) {
    const where = event ? BrowserUtils.whereToOpenLink(event, false, true) : "current";
    openTrustedLinkIn(node.url, where == "window" ? "window" : where, {
      triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
    });
  }

  function row({ node, depth }, folders) {
    const r = document.createXULElement("hbox");
    r.className = "tranduil-sidemark";
    r.setAttribute("align", "center");
    r.style.paddingInlineStart = `${10 + depth * INDENT}px`;
    r.toggleAttribute("folder", node.folder);
    r.toggleAttribute("open", node.folder && folders.has(node.guid));
    r.setAttribute("tooltiptext", node.url ?? node.title);
    const chevron = document.createXULElement("box");
    chevron.className = "tranduil-sidemark-chevron";
    const icon = document.createXULElement("image");
    icon.className = "tranduil-sidemark-icon";
    if (!node.folder) {
      icon.setAttribute("src", "page-icon:" + node.url);
    }
    const label = document.createXULElement("label");
    label.className = "tranduil-sidemark-title";
    label.setAttribute("value", node.title);
    label.setAttribute("crop", "end");
    r.append(chevron, icon, label);
    r.addEventListener("click", event => {
      if (event.button == 2) {
        return;
      }
      if (node.folder) {
        toggleFolder(node.guid);
      } else if (event.button == 0 || event.button == 1) {
        go(node, event);
      }
    });
    r.addEventListener("contextmenu", event => {
      event.preventDefault();
      menuNode = node;
      menu ??= makeMenu();
      menu.querySelector(".tranduil-sidemark-newtab").hidden = node.folder;
      menu.openPopupAtScreen(event.screenX, event.screenY, true, event);
    });
    return r;
  }

  function makeMenu() {
    const popup = document.createXULElement("menupopup");
    popup.id = "tranduil-sidemarks-menu";
    const item = (cls, label, run) => {
      const el = document.createXULElement("menuitem");
      el.className = cls;
      el.setAttribute("label", label);
      el.addEventListener("command", run);
      popup.append(el);
    };
    item("tranduil-sidemark-newtab", "Open in New Tab", () => menuNode && openTrustedLinkIn(menuNode.url, "tab", {
      triggeringPrincipal: Services.scriptSecurityManager.createNullPrincipal({}),
    }));
    item("tranduil-sidemark-edit", "Edit…", async () => {
      const info = await PlacesUtils.bookmarks.fetch(menuNode.guid);
      if (info) {
        const node = await PlacesUIUtils.promiseNodeLikeFromFetchInfo(info);
        PlacesUIUtils.showBookmarkDialog({ action: "edit", node }, window);
      }
    });
    popup.append(document.createXULElement("menuseparator"));
    item("tranduil-sidemark-remove", "Remove", () => menuNode && PlacesUtils.bookmarks.remove(menuNode.guid).catch(console.error));
    document.getElementById("mainPopupSet").append(popup);
    return popup;
  }

  function draw() {
    const on = active() && roots.length > 0;
    document.documentElement.toggleAttribute("tranduil-sidemarks", active());
    box ??= on ? make() : null;
    if (!box) {
      return;
    }
    box.hidden = !on;
    if (!on) {
      box.replaceChildren();
      return;
    }
    const open = opened();
    const line = document.createXULElement("box");
    line.className = "tranduil-sidemarks-line";
    box.replaceChildren(...lines(roots, open).map(l => row(l, open)), line);
    box.style.setProperty("--tr-sidemark-gutter", `${GUTTER}px`);
  }

  function start() {
    const observer = { observe: () => (active() ? load() : draw()) };
    for (const pref of [...PREFS, OPEN]) {
      Services.prefs.addObserver(pref, observer);
    }
    const events = ["bookmark-added", "bookmark-removed", "bookmark-moved", "bookmark-title-changed", "bookmark-url-changed"];
    const changed = () => active() && load();
    PlacesUtils.observers.addListener(events, changed);
    window.addEventListener("unload", () => {
      for (const pref of [...PREFS, OPEN]) {
        Services.prefs.removeObserver(pref, observer);
      }
      PlacesUtils.observers.removeListener(events, changed);
    }, { once: true });
    if (active()) {
      load();
    } else {
      draw();
    }
    window.TranduilSideMarks = { active, load, rows: () => box?.querySelectorAll(".tranduil-sidemark").length ?? 0 };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
