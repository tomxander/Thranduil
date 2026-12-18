/* Tranduil: Search's bookmarks bar (BookmarksBar.swift), on Firefox's own.
 *
 * Bookmarks › Show Bookmarks Bar turns it on and off (Shortcuts.swift:399; tranduil-menu.js asks
 * TranduilBar). A right-click on the bar itself, not on one of its bookmarks, gives Search's menu:
 * New Folder… · Show Icons Only · Show Bookmarks… · Hide Bookmarks Bar. Show Icons Only (also in
 * Settings › Appearance › Advanced) shows each bookmark as its site's icon, its name on hover;
 * folders keep their names. The look is in tranduil-look.css.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const SHOWN = "browser.toolbars.bookmarks.visibility";
  const ICONS = "tranduil.bookmarks.iconsOnly";

  const shown = () => Services.prefs.getCharPref(SHOWN, "never") != "never";
  // The pref alone waits for a restart: every window's bar is told at once, as Settings does.
  function show(value) {
    Services.prefs.setCharPref(SHOWN, value);
    for (const win of Services.wm.getEnumerator("navigator:browser")) {
      const bar = win.document.getElementById("PersonalToolbar");
      if (bar && typeof win.setToolbarVisibility == "function") {
        win.setToolbarVisibility(bar, value, false);
      }
    }
  }
  // On asks for the bar always; Search's "only on new tabs" is its own setting in Settings.
  const toggle = () => show(shown() ? "never" : "always");
  const iconsOnly = () => Services.prefs.getBoolPref(ICONS, false);

  function markIcons() {
    document.documentElement.toggleAttribute("tranduil-bar-icons", iconsOnly());
  }

  function item(label, action, attrs = {}) {
    const el = document.createXULElement("menuitem");
    el.setAttribute("label", label);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    el.addEventListener("command", action);
    return el;
  }

  // New Folder…: Firefox's own dialog, the new folder at the bar's end.
  function newFolder() {
    PlacesUIUtils.showBookmarkDialog({
      action: "add",
      type: "folder",
      defaultInsertionPoint: new PlacesInsertionPoint({ parentGuid: PlacesUtils.bookmarks.toolbarGuid }),
      hiddenRows: ["folderPicker"],
    }, window.top);
  }

  function barMenu() {
    const popup = document.createXULElement("menupopup");
    popup.id = "tranduil-bar-menu";
    popup.addEventListener("popupshowing", event => {
      if (event.target != popup) {
        return;
      }
      popup.replaceChildren(
        item("New Folder…", newFolder),
        document.createXULElement("menuseparator"),
        item("Show Icons Only", () => Services.prefs.setBoolPref(ICONS, !iconsOnly()), {
          type: "checkbox", checked: String(iconsOnly()),
        }),
        item("Show Bookmarks…", () => document.getElementById("Browser:ShowAllBookmarks")?.doCommand()),
        item("Hide Bookmarks Bar", () => show("never")),
      );
    });
    document.getElementById("mainPopupSet").append(popup);
    return popup;
  }

  /* ---------- a bookmark's menu and a folder's (BookmarkActions, BookmarksBar.swift:245-330) ---------- */

  const B = () => PlacesUtils.bookmarks;
  const system = () => Services.scriptSecurityManager.getSystemPrincipal();
  const isFolder = node => node.type == Ci.nsINavHistoryResultNode.RESULT_TYPE_FOLDER;

  async function children(guid) {
    const tree = await PlacesUtils.promiseBookmarksTree(guid);
    return tree?.children ?? [];
  }
  // A folder's own bookmarks, not those of the folders in it, as Open All takes them.
  async function urlsIn(guid) {
    return (await children(guid)).filter(c => c.uri && !c.uri.startsWith("place:")).map(c => c.uri);
  }
  // Every folder of the bar's, the menu's and the others', a level of three spaces each, but the
  // one moved and those inside it.
  async function folders(moving) {
    const out = [];
    const walk = (node, depth) => {
      for (const c of node.children ?? []) {
        if (c.type == PlacesUtils.TYPE_X_MOZ_PLACE_CONTAINER && c.guid != moving) {
          out.push({ guid: c.guid, title: c.title || "Unnamed folder", depth });
          walk(c, depth + 1);
        }
      }
    };
    for (const root of [B().toolbarGuid, B().menuGuid, B().unfiledGuid]) {
      const tree = await PlacesUtils.promiseBookmarksTree(root);
      if (tree) {
        walk(tree, 0);
      }
    }
    return out;
  }

  function ask(title, detail, value) {
    const result = { value };
    return Services.prompt.prompt(window, title, detail ?? "", result, null, {}) ? result.value : null;
  }

  async function rename(node) {
    const folder = isFolder(node);
    const name = ask(folder ? "Rename Folder" : "Rename Bookmark",
      folder ? "" : "Without a name, the bookmarks bar shows its icon alone.", node.title);
    if (name == null || (folder && !name.trim())) {
      return;
    }
    await B().update({ guid: node.bookmarkGuid, title: name.trim() });
  }

  async function editAddress(node) {
    let typed = node.uri;
    for (;;) {
      typed = ask("Edit Address", typed == node.uri ? "" : `Tranduil can't open “${typed}” as a page.`, typed);
      if (typed == null) {
        return;
      }
      try {
        const { preferredURI } = Services.uriFixup.getFixupURIInfo(typed.trim(), Ci.nsIURIFixup.FIXUP_FLAG_NONE);
        if (preferredURI && /^(https?|file|ftp):$/.test(preferredURI.scheme + ":")) {
          await B().update({ guid: node.bookmarkGuid, url: preferredURI.spec });
          return;
        }
      } catch (e) {}
    }
  }

  // A folder with bookmarks in it is asked about first (Bookmarks.askRemove).
  async function remove(node) {
    if (isFolder(node)) {
      const count = (await PlacesUtils.promiseBookmarksTree(node.bookmarkGuid))?.itemsCount ?? 0;
      if (count > 0) {
        const detail = count == 1 ? "The bookmark in it goes too." : `The ${count} bookmarks in it go too.`;
        const ok = Services.prompt.confirmEx(window, `Remove “${node.title}”?`, detail,
          Services.prompt.BUTTON_POS_0 * Services.prompt.BUTTON_TITLE_IS_STRING +
          Services.prompt.BUTTON_POS_1 * Services.prompt.BUTTON_TITLE_CANCEL, "Remove", null, null, null, {}) == 0;
        if (!ok) {
          return;
        }
      }
    }
    await B().remove(node.bookmarkGuid);
  }

  function openAllInTabs(urls) {
    for (const url of urls) {
      openTrustedLinkIn(url, "tab", { inBackground: true, triggeringPrincipal: system() });
    }
  }

  async function openAllInGroup(urls, name) {
    const tabs = urls.map(url => gBrowser.addTrustedTab(url, { inBackground: true }));
    window.TranduilGroups?.newGroup(tabs, name);
  }

  function newFolderInside(guid) {
    PlacesUIUtils.showBookmarkDialog({
      action: "add",
      type: "folder",
      defaultInsertionPoint: new PlacesInsertionPoint({ parentGuid: guid }),
      hiddenRows: ["folderPicker"],
    }, window.top);
  }

  async function moveMenu(node) {
    const menu = document.createXULElement("menu");
    menu.setAttribute("label", "Move to");
    const popup = document.createXULElement("menupopup");
    const inFolder = node.parent?.bookmarkGuid != B().toolbarGuid;
    const targets = await folders(isFolder(node) ? node.bookmarkGuid : null);
    if (inFolder) {
      popup.append(item("Top Level", () => B().update({ guid: node.bookmarkGuid, parentGuid: B().toolbarGuid, index: B().DEFAULT_INDEX })));
      if (targets.length) {
        popup.append(document.createXULElement("menuseparator"));
      }
    }
    for (const target of targets) {
      popup.append(item("   ".repeat(target.depth) + target.title,
        () => B().update({ guid: node.bookmarkGuid, parentGuid: target.guid, index: B().DEFAULT_INDEX })));
    }
    menu.append(popup);
    return inFolder || targets.length ? menu : null;
  }

  /* ---------- a site's first letter where its icon isn't kept (BookmarksBar.Item, Mark) ---------- */

  function letter(url) {
    let host = "";
    try {
      host = Services.io.newURI(url).host.replace(/^www\./, "");
    } catch (e) {}
    const text = (host[0] ?? "•").toUpperCase().replace(/[<>&]/g, "");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 16 16">` +
      `<rect width="16" height="16" rx="3.5" fill="#808080" fill-opacity="0.16"/>` +
      `<text x="8" y="8" dy="0.35em" text-anchor="middle" font-family="system-ui, sans-serif" ` +
      `font-size="9" font-weight="500" fill="#8a8a8a">${text}</text></svg>`;
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }

  async function dress(el) {
    const node = el._placesNode;
    if (!node || isFolder(node) || !node.uri || node.uri.startsWith("place:")) {
      return;
    }
    let icon = null;
    try {
      icon = await PlacesUtils.favicons.getFaviconForPage(Services.io.newURI(node.uri));
    } catch (e) {}
    if (!icon) {
      el.setAttribute("tranduil-letter", letter(node.uri));
      el.setAttribute("image", el.getAttribute("tranduil-letter"));
    } else {
      el.removeAttribute("tranduil-letter");
    }
  }

  // Firefox's view sets each one's icon as it builds and again as icons arrive: a letter put on
  // goes back on, and a site whose icon comes in is looked at again.
  function watchLetters() {
    const box = document.getElementById("PlacesToolbarItems");
    if (!box) {
      return;
    }
    const run = () => box.querySelectorAll(":scope > .bookmark-item:not([container])").forEach(dress);
    run();
    new MutationObserver(records => {
      for (const r of records) {
        if (r.type == "childList") {
          r.addedNodes.forEach(n => n.classList?.contains("bookmark-item") && dress(n));
        } else if (r.target.hasAttribute("tranduil-letter") && r.target.getAttribute("image") != r.target.getAttribute("tranduil-letter")) {
          dress(r.target);
        }
      }
    }).observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["image"] });
  }

  let markNode = null;
  async function fillMarkMenu(popup) {
    const node = markNode;
    if (!node) {
      return;
    }
    const sep = () => document.createXULElement("menuseparator");
    const made = [];
    if (isFolder(node)) {
      const urls = await urlsIn(node.bookmarkGuid);
      const none = urls.length ? {} : { disabled: "true" };
      made.push(item("Open All in New Tabs", () => openAllInTabs(urls), none),
        item("Open All in New Window", () => OpenBrowserWindow({ args: urls.join("|") }), none),
        item("Open All in Tab Group", () => openAllInGroup(urls, node.title), none),
        sep(),
        item("Rename…", () => rename(node)),
        item("New Folder Inside…", () => newFolderInside(node.bookmarkGuid)));
    } else {
      const url = node.uri;
      made.push(item("Open in New Tab", () => openTrustedLinkIn(url, "tab", { triggeringPrincipal: system() })),
        item("Open in New Window", () => openTrustedLinkIn(url, "window", { triggeringPrincipal: system() })));
      if (window.gZenViewSplitter?.canSplit) {
        made.push(item("Open in Split View", () => gZenViewSplitter.splitLink({ url, triggeringPrincipal: system() })));
      }
      made.push(item("Open in Private Tab", () => openTrustedLinkIn(url, "window", { private: true, triggeringPrincipal: system() })),
        sep(),
        item("Rename…", () => rename(node)),
        item("Edit Address…", () => editAddress(node)),
        item("Copy Link", () => Cc["@mozilla.org/widget/clipboardhelper;1"].getService(Ci.nsIClipboardHelper).copyString(url)));
    }
    made.push(sep());
    const move = await moveMenu(node);
    if (move) {
      made.push(move);
    }
    made.push(item("Remove", () => remove(node)));
    popup.replaceChildren(...made);
  }

  function markMenu() {
    const popup = document.createXULElement("menupopup");
    popup.id = "tranduil-bookmark-menu";
    popup.addEventListener("popupshowing", event => {
      if (event.target == popup) {
        fillMarkMenu(popup);
      }
    });
    document.getElementById("mainPopupSet").append(popup);
    return popup;
  }

  function start() {
    const popup = barMenu();
    const marks = markMenu();
    // The bar itself, not one of its bookmarks or the » at its end: Search's menu for the bar. A
    // bookmark or folder on it, or in one of its folders' menus: Search's menu for that one.
    document.getElementById("PersonalToolbar")?.addEventListener("contextmenu", event => {
      const target = event.target;
      const mark = target.closest?.(".bookmark-item");
      if (mark?._placesNode && mark._placesNode.bookmarkGuid &&
          (isFolder(mark._placesNode) || (mark._placesNode.uri && !mark._placesNode.uri.startsWith("place:")))) {
        event.preventDefault();
        event.stopImmediatePropagation();
        markNode = mark._placesNode;
        marks.openPopupAtScreen(event.screenX, event.screenY, true, event);
        return;
      }
      if (target.closest?.(".bookmark-item, #PlacesChevron, toolbarbutton, toolbaritem:not(#personal-bookmarks), menupopup")) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      popup.openPopupAtScreen(event.screenX, event.screenY, true, event);
    }, true);
    watchLetters();
    markIcons();
    Services.prefs.addObserver(ICONS, markIcons);
    window.addEventListener("unload", () => Services.prefs.removeObserver(ICONS, markIcons), { once: true });
  }

  window.TranduilBar = { shown, toggle, iconsOnly };

  if (document.readyState == "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
