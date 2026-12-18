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

  function start() {
    const popup = barMenu();
    // The bar itself, not one of its bookmarks or the » at its end: Search's menu for the bar.
    document.getElementById("PersonalToolbar")?.addEventListener("contextmenu", event => {
      const target = event.target;
      if (target.closest?.(".bookmark-item, #PlacesChevron, toolbarbutton, toolbaritem:not(#personal-bookmarks)")) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      popup.openPopupAtScreen(event.screenX, event.screenY, true, event);
    }, true);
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
