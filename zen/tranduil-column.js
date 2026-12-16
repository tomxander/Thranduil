/* Tranduil: Search's column menu (ColumnMenu.swift:18-67), for a right-click on the column itself:
 * its empty part, the band at the top, the foot, the new-tab row. Tabs keep their own menu.
 *
 *   New Tab · Reopen Closed Tab · New Folder · New Live Folder… · [Paste and Go] ·
 *   Hide Sidebar (or Show Sidebar) · Sidebar Settings…
 *
 * Zen builds the column's menu on Firefox's toolbar menu and fills it with toolbar items (compact
 * mode, extensions, the theme picker, profiles). Opened on the column, the menu shows only the items
 * marked tranduil-keep (the CSS hides the rest), so nothing Firefox or Zen sets is overwritten and
 * the toolbar menu elsewhere is untouched.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

(() => {
  const MENU = "toolbar-context-menu";
  // Zen's own items Search's menu has.
  const KEEP = ["toolbar-context-openANewTab", "zen-context-menu-new-folder-toolbar", "zen-panel-ui-live-folder-create"];

  function item(id, label, run, attrs = {}) {
    const el = document.createXULElement("menuitem");
    el.id = id;
    el.setAttribute("label", label);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    el.setAttribute("tranduil-item", "true");
    el.setAttribute("tranduil-keep", "true");
    el.addEventListener("command", run);
    return el;
  }

  function separator(id) {
    const el = document.createXULElement("menuseparator");
    el.id = id;
    el.setAttribute("tranduil-item", "true");
    el.setAttribute("tranduil-keep", "true");
    return el;
  }

  /** The clipboard's text, if it is an address (ColumnMenu.pasted). */
  function pastedAddress() {
    try {
      const text = (readFromClipboard() || "").trim();
      if (!text || /\s/.test(text) || text.length > 2048) {
        return null;
      }
      const { preferredURI } = Services.uriFixup.getFixupURIInfo(text, Ci.nsIURIFixup.FIXUP_FLAG_NONE);
      return preferredURI && /^(https?|file|about):/.test(preferredURI.scheme + ":") && text.includes(".") ? preferredURI.spec : null;
    } catch (e) {
      return null;
    }
  }

  function build(menu) {
    if (document.getElementById("tranduil-column-reopen")) {
      return;
    }
    const newTab = document.getElementById("toolbar-context-openANewTab");
    const live = document.getElementById("zen-panel-ui-live-folder-create") ?? document.getElementById("zen-context-menu-new-folder-toolbar") ?? newTab;
    newTab?.after(item("tranduil-column-reopen", "Reopen Closed Tab", () => undoCloseTab(), { key: "key_undoCloseTab" }));
    const tail = [
      separator("tranduil-column-paste-sep"),
      item("tranduil-column-paste", "Paste and Go", () => {
        const url = pastedAddress();
        if (url) {
          openTrustedLinkIn(url, "tab", { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        }
      }),
      separator("tranduil-column-fold-sep"),
      item("tranduil-column-fold", "Hide Sidebar", () => {
        document.getElementById("cmd_toggleCompactModeIgnoreHover")?.doCommand();
      }, { key: "zen-compact-mode-toggle" }),
      item("tranduil-column-settings", "Sidebar Settings…", () => openPreferences("appearance")),
    ];
    (live ?? menu.lastElementChild).after(...tail);
  }

  function onShowing(event) {
    const menu = event.target;
    if (menu.id != MENU) {
      return;
    }
    build(menu);
    const node = menu.triggerNode;
    const inColumn = !!node?.closest?.("#navigator-toolbox") && !node.closest(".tabbrowser-tab");
    menu.toggleAttribute("tranduil-column", inColumn);
    if (!inColumn) {
      return;
    }
    for (const id of KEEP) {
      document.getElementById(id)?.setAttribute("tranduil-keep", "true");
    }
    // Firefox shows New Tab only on the tab strip itself; Search's menu has it anywhere on the
    // column. Firefox sets it again each time the menu opens, so elsewhere it stays Firefox's.
    const newTab = document.getElementById("toolbar-context-openANewTab");
    if (newTab) {
      newTab.hidden = false;
    }
    const reopen = document.getElementById("tranduil-column-reopen");
    reopen.disabled = !SessionStore.getClosedTabCountForWindow(window);
    const pasted = !!pastedAddress();
    document.getElementById("tranduil-column-paste").hidden = !pasted;
    document.getElementById("tranduil-column-paste-sep").hidden = !pasted;
    // As View says it (Fold.swift:57-75): a folded column says Show.
    const folded = !!gZenCompactModeManager?.preference;
    document.getElementById("tranduil-column-fold").setAttribute("label", folded ? "Show Sidebar" : "Hide Sidebar");
  }

  document.addEventListener("popupshowing", onShowing);
  window.addEventListener("unload", () => document.removeEventListener("popupshowing", onShowing), { once: true });
})();
