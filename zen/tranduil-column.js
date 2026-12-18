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
    newTab?.after(item("tranduil-column-reopen", "Reopen Closed Tab", () => document.getElementById("History:UndoCloseTab")?.doCommand(), { key: "key_undoCloseTab" }));
    const tail = [
      separator("tranduil-column-paste-sep"),
      item("tranduil-column-paste", "Paste and Go", () => {
        const url = pastedAddress();
        if (url) {
          openTrustedLinkIn(url, "tab", { triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal() });
        }
      }),
      separator("tranduil-column-fold-sep"),
      // Narrow (icons only or the strip): titles back, in Search's words (Fold.swift:57-75).
      item("tranduil-column-titles", "Show Sidebar Titles", () => {
        Services.prefs.setBoolPref("tranduil.sidebar.narrowed", false);
        Services.prefs.setBoolPref("zen.view.sidebar-expanded", true);
      }),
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
    document.getElementById("tranduil-column-titles").hidden =
      document.documentElement.getAttribute("zen-sidebar-expanded") == "true";
    // As View says it (Fold.swift:57-75): a folded column says Show.
    const folded = !!gZenCompactModeManager?.preference;
    document.getElementById("tranduil-column-fold").setAttribute("label", folded ? "Show Sidebar" : "Hide Sidebar");
    // Across the top the strip's menu (ColumnMenu.make(strip: true)): no folders, no fold item, and
    // Tab Settings… in place of Sidebar Settings….
    const strip = !Services.prefs.getBoolPref("zen.tabs.vertical", true);
    for (const id of ["zen-context-menu-new-folder-toolbar", "zen-panel-ui-live-folder-create"]) {
      const el = document.getElementById(id);
      if (el && strip) {
        el.removeAttribute("tranduil-keep");
      }
    }
    if (strip) {
      document.getElementById("tranduil-column-titles").hidden = true;
    }
    document.getElementById("tranduil-column-fold").hidden = strip;
    document.getElementById("tranduil-column-settings").setAttribute("label", strip ? "Tab Settings…" : "Sidebar Settings…");
  }

  document.addEventListener("popupshowing", onShowing);
  window.addEventListener("unload", () => document.removeEventListener("popupshowing", onShowing), { once: true });

  /* A folded tile's tooltip, as Search's (SideIcons.swift:74-87): the title, where the page is (a tile
   * has no room to say it), and what a row would have said beside it. */
  function where(uri) {
    try {
      if (!/^https?$/.test(uri.scheme) || !uri.host) {
        return null;
      }
      let host = uri.host;
      if (host.startsWith("www.") && host.split(".").length > 2) {
        host = host.slice(4);
      }
      const port = uri.port > 0 && uri.port != (uri.scheme == "https" ? 443 : 80) ? `:${uri.port}` : "";
      return (uri.scheme == "http" ? "Not secure — " : "") + host + port;
    } catch (e) {
      return null;
    }
  }

  function tip(tab) {
    const lines = [tab.label || "New Tab"];
    const address = where(tab.linkedBrowser?.currentURI);
    if (address) {
      lines.push(address);
    }
    const marks = [];
    if (PrivateBrowsingUtils.isWindowPrivate(window)) {
      marks.push("Private");
    }
    if (tab.hasAttribute("sharing")) {
      marks.push("Recording");
    }
    if (!tab.hasAttribute("busy")) {
      if (tab.hasAttribute("muted")) {
        marks.push("Muted");
      } else if (tab.hasAttribute("soundplaying")) {
        marks.push("Playing sound");
      }
    }
    if (marks.length) {
      lines.push(marks.join(" · "));
    }
    return lines.join("\n");
  }

  function installTooltip() {
    const createTooltip = gBrowser.createTooltip.bind(gBrowser);
    gBrowser.createTooltip = event => {
      createTooltip(event);
      const tooltip = event.target;
      const tab = tooltip?.triggerNode?.closest?.(".tabbrowser-tab");
      const folded = document.documentElement.getAttribute("zen-sidebar-expanded") != "true";
      if (tab && folded && !tab.hasAttribute("zen-essential") && tooltip.getAttribute("label")) {
        tooltip.setAttribute("label", tip(tab));
      }
    };
  }
  // gBrowser comes with the window's delayed startup, after this script runs.
  const ready = () => (window.gBrowser?.createTooltip ? installTooltip() : setTimeout(ready, 100));
  if (document.readyState === "complete") {
    ready();
  } else {
    window.addEventListener("load", ready, { once: true });
  }
})();

/* Tabs across the top (TabBar.swift; tranduil-look.css): Zen turns the outer tab list on its side
 * when zen.tabs.vertical is off, but not each space's own list, so its tabs stayed in a column out
 * of sight. Each space's list is turned with it, spaces made later too, and the tab you pick is
 * brought into view when the row scrolls (TabBar.reveal). */
(() => {
  const PREF = "zen.tabs.vertical";
  const across = () => !Services.prefs.getBoolPref(PREF, true);

  function turn() {
    // The toolbar that names the strip's menu gave its parts to the strip (tranduil-look.css), so a
    // right-click on the empty strip found no menu: the strip names it itself.
    const toolbox = document.getElementById("navigator-toolbox");
    if (across()) {
      toolbox?.setAttribute("context", "toolbar-context-menu");
    } else if (toolbox?.getAttribute("context") == "toolbar-context-menu") {
      toolbox.removeAttribute("context");
    }
    const orient = across() ? "horizontal" : "vertical";
    for (const box of document.querySelectorAll("#tabbrowser-tabs .workspace-arrowscrollbox")) {
      if (box.getAttribute("orient") != orient) {
        box.setAttribute("orient", orient);
      }
    }
  }

  function reveal() {
    if (!across()) {
      return;
    }
    const tab = gBrowser.selectedTab;
    tab?.closest(".workspace-arrowscrollbox")?.ensureElementIsVisible?.(tab, true);
  }

  // Closing one after another from the row (TabBar.hold): a cross or a middle-click keeps the rest
  // at the width they had until 500 ms pass with no other close; the look lets them settle then.
  const tabs = () => gBrowser.tabContainer;
  let byHand = 0;
  let release = 0;
  function closingByHand(event) {
    const tab = event.target.closest?.(".tabbrowser-tab:not([zen-essential])");
    if (!across() || !tab) {
      return;
    }
    if (event.button == 1 || (event.button == 0 && event.target.closest(".tab-close-button"))) {
      byHand = Date.now();
    }
  }
  function hold(event) {
    if (!across() || Date.now() - byHand > 1000 || event.target.hasAttribute("zen-essential")) {
      return;
    }
    const width = event.target.getBoundingClientRect().width;
    if (!tabs().hasAttribute("tranduil-held")) {
      tabs().style.setProperty("--tr-held", width + "px");
      tabs().setAttribute("tranduil-held", "true");
    }
    clearTimeout(release);
    release = setTimeout(() => {
      tabs().removeAttribute("tranduil-held");
      tabs().style.removeProperty("--tr-held");
    }, 500);
  }

  function start() {
    turn();
    tabs().addEventListener("mousedown", closingByHand, true);
    tabs().addEventListener("TabClose", hold);
    Services.prefs.addObserver(PREF, turn);
    window.addEventListener("unload", () => Services.prefs.removeObserver(PREF, turn), { once: true });
    const list = document.getElementById("tabbrowser-arrowscrollbox");
    if (list) {
      new MutationObserver(turn).observe(list, { childList: true });
    }
    gBrowser.tabContainer.addEventListener("TabSelect", () => requestAnimationFrame(reveal));
  }

  if (document.readyState == "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
