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

  /* Carrying a tab along the row (TabBar.swift:1435-1837, Carried). Zen's own dragging is laid out for
   * the column, so across the top a pressed tab is carried here instead: past TRAVEL of travel it
   * follows the hand exactly, the others make way on settle as it passes half of a step, and every
   * tab wears the tile grey meanwhile (the look). Escape puts it back. More than SLACK above or below
   * the strip, or out of the window, lifts it; let go there and it becomes a window of its own. Pins
   * and pinned tabs stay where they are. Groups (TabGroups.swift:18-97, GroupDropFrames): let go on a
   * group's name, or a folded or empty one, a tab joins it at its end; among its tabs it joins it
   * there; along its own group's run it stays in it; elsewhere it leaves its group for the tabs in
   * none, before the one it is let go before. Where things were drawn as it was picked up decides. */
  const TRAVEL = 5;
  const SLACK = 8;
  let carry = null;

  const section = () => document.querySelector("zen-workspace[active] .zen-workspace-normal-tabs-section");
  const isGroup = el => el?.localName == "tab-group" && !el.hasAttribute("split-view-group");
  const shown = el => el.getClientRects().length > 0;
  // Every tab drawn in the row, in its order: in no group or in one.
  const drawnTabs = () => [...(section()?.querySelectorAll(".tabbrowser-tab:not([hidden])") ?? [])]
    .filter(t => shown(t) && !t.pinned && !t.hasAttribute("zen-essential") && (!t.group || isGroup(t.group)));

  // Where each group's name and tabs, and each tab in none, were drawn.
  function frames(carried) {
    const groups = [...(section()?.children ?? [])].filter(isGroup).map(group => {
      const heading = group.labelContainerElement?.getBoundingClientRect();
      const members = group.tabs.filter(t => shown(t) && t != carried).map(t => ({ tab: t, rect: t.getBoundingClientRect() }));
      const own = carried.group == group ? [carried.getBoundingClientRect()] : [];
      const rects = [heading, ...members.map(m => m.rect), ...own].filter(r => r && r.width);
      const left = Math.min(...rects.map(r => r.left));
      const right = Math.max(...rects.map(r => r.right));
      return { group, heading, members, left, right };
    });
    const loose = drawnTabs().filter(t => !t.group && t != carried).map(t => ({ tab: t, rect: t.getBoundingClientRect() }));
    return { groups, loose };
  }

  // Where a tab let go at X lands (GroupDropFrames.resolve, then leaving).
  function resolve(x, carried, drawn) {
    for (const g of drawn.groups) {
      if (x < g.left || x > g.right) {
        continue;
      }
      const onName = g.heading && x >= g.heading.left && x <= g.heading.right;
      if (onName || g.group.collapsed || !g.members.length) {
        return { group: g.group };
      }
      const next = g.members.find(m => x < m.rect.left + m.rect.width / 2);
      return next ? { group: g.group, before: next.tab } : { group: g.group, after: g.members.at(-1).tab };
    }
    const next = drawn.loose.find(m => x < m.rect.left + m.rect.width / 2);
    return next ? { before: next.tab } : { after: drawn.loose.at(-1)?.tab };
  }

  function land(tab, where) {
    if (where.group) {
      if (tab.group != where.group) {
        window.TranduilGroups?.moveToGroup([tab], where.group);
      }
      if (where.before) {
        gBrowser.moveTabBefore(tab, where.before);
      } else if (where.after) {
        gBrowser.moveTabAfter(tab, where.after);
      }
      return;
    }
    if (tab.group) {
      window.TranduilGroups?.removeFromGroup([tab]);
    }
    if (where.before) {
      gBrowser.moveTabBefore(tab, where.before);
    } else if (where.after) {
      gBrowser.moveTabAfter(tab, where.after);
    }
    window.TranduilGroups?.keepAbove();
  }

  function press(event) {
    const tab = event.target.closest?.(".tabbrowser-tab");
    if (!across() || event.button != 0 || !tab || tab.pinned || tab.hasAttribute("zen-essential") ||
        event.target.closest(".tab-close-button") || event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) {
      return;
    }
    const row = drawnTabs();
    const index = row.indexOf(tab);
    if (index < 0) {
      return;
    }
    carry = { tab, row, index, to: index, x: event.screenX, y: event.screenY, on: false, lifted: false, drawn: frames(tab),
      step: tab.getBoundingClientRect().width + 2, strip: document.getElementById("navigator-toolbox").getBoundingClientRect() };
    window.addEventListener("mousemove", move, true);
    window.addEventListener("mouseup", letGo, true);
    window.addEventListener("keydown", escape, true);
  }

  function place(to) {
    carry.to = to;
    carry.row.forEach((other, i) => {
      if (other == carry.tab) {
        return;
      }
      let shift = 0;
      if (carry.index < to && i > carry.index && i <= to) {
        shift = -carry.step;
      } else if (carry.index > to && i < carry.index && i >= to) {
        shift = carry.step;
      }
      other.style.translate = shift ? `${shift}px 0` : "";
    });
  }

  function move(event) {
    if (!carry) {
      return;
    }
    const dx = event.screenX - carry.x;
    if (!carry.on) {
      if (Math.abs(dx) < TRAVEL && Math.abs(event.screenY - carry.y) < SLACK) {
        return;
      }
      carry.on = true;
      gBrowser.tabContainer.setAttribute("tranduil-carrying", "true");
      carry.tab.setAttribute("tranduil-carried", "true");
    }
    event.preventDefault();
    const top = carry.strip.top - SLACK, bottom = carry.strip.bottom + SLACK;
    const out = event.clientY < top || event.clientY > bottom || event.clientX < 0 || event.clientX > window.innerWidth;
    if (out != carry.lifted) {
      carry.lifted = out;
      carry.tab.toggleAttribute("tranduil-lifted", out);
    }
    carry.tab.style.translate = `${dx}px ${out ? event.screenY - carry.y : 0}px`;
    // The slot it is over: past half of a neighbour's step it takes that neighbour's place.
    const to = out ? carry.index : Math.max(0, Math.min(carry.row.length - 1, carry.index + Math.round(dx / carry.step)));
    if (to != carry.to) {
      place(to);
    }
  }

  function settle() {
    window.removeEventListener("mousemove", move, true);
    window.removeEventListener("mouseup", letGo, true);
    window.removeEventListener("keydown", escape, true);
    gBrowser.tabContainer.removeAttribute("tranduil-carrying");
    if (carry) {
      carry.tab.removeAttribute("tranduil-carried");
      carry.tab.removeAttribute("tranduil-lifted");
      for (const tab of carry.row) {
        tab.style.translate = "";
      }
    }
    carry = null;
  }

  /** The other window a carried tab let go at this point on the screen goes into (Browser.dragOut):
   * over this window's own page none, so it becomes a window of its own; elsewhere the window there
   * nearest the front that can take it (not a popup, and private only with private). */
  function windowAt(x, y) {
    const inside = win => x >= win.screenX && x < win.screenX + win.outerWidth && y >= win.screenY && y < win.screenY + win.outerHeight;
    if (inside(window)) {
      return null;
    }
    const { BrowserWindowTracker } = ChromeUtils.importESModule("resource:///modules/BrowserWindowTracker.sys.mjs");
    const { PrivateBrowsingUtils } = ChromeUtils.importESModule("resource://gre/modules/PrivateBrowsingUtils.sys.mjs");
    const shy = PrivateBrowsingUtils.isWindowPrivate(window);
    return BrowserWindowTracker.orderedWindows.find(win => win !== window && !win.closed && win.toolbar?.visible &&
      PrivateBrowsingUtils.isWindowPrivate(win) == shy && inside(win)) ?? null;
  }

  function letGo(event) {
    if (!carry) {
      return;
    }
    const { tab, on, lifted, drawn } = carry;
    if (!on) {
      settle();
      return;
    }
    carriedAt = Date.now();
    event.preventDefault();
    event.stopPropagation();
    settle();
    if (lifted) {
      // Over another window: into it, picked there, in the space it shows (Browser.receive).
      const over = windowAt(event.screenX, event.screenY);
      if (over) {
        const moved = over.gBrowser.adoptTab(tab, { selectTab: true, spaceId: over.gZenWorkspaces?.activeWorkspace ?? null });
        if (moved) {
          over.focus();
        }
        return;
      }
      if (gBrowser.visibleTabs.length > 1) {
        gBrowser.replaceTabWithWindow(tab);
      }
      return;
    }
    land(tab, resolve(event.clientX, tab, drawn));
  }

  function escape(event) {
    if (event.key == "Escape" && carry?.on) {
      event.preventDefault();
      event.stopPropagation();
      settle();
    }
  }

  /* ---------- The address in the tab you're on (TabBar.swift:1166-1176, 1262-1266; Browser.swift:3136-3165) ----------
   * Across the top a click on the tab you're on puts its address in a field in the tab itself, the tab
   * growing to 340 or the room there is, the field's list under it: Firefox's own field, its float
   * turned off and laid over the tab. Not the click whose press picked the tab, not a pin, not the end
   * of a carry. A split's page in focus edits in its half. The tab is as before once the field closes. */
  let wasLive = null; // the tab under the press, when it was already the one you're on
  let carriedAt = 0;

  function notePress(event) {
    const tab = event.target.closest?.(".tabbrowser-tab");
    wasLive = event.button == 0 && tab?.selected ? tab : null;
  }

  function clickTab(event) {
    const tab = event.target.closest?.(".tabbrowser-tab");
    if (!across() || event.button != 0 || !tab || tab !== wasLive || !tab.selected || tab.pinned ||
        tab.hasAttribute("zen-essential") || event.target.closest(".tab-close-button") ||
        event.ctrlKey || event.shiftKey || event.metaKey || event.altKey || Date.now() - carriedAt < 400) {
      return;
    }
    editInTab(tab);
  }

  function editInTab(tab) {
    const bar = document.getElementById("urlbar");
    if (!bar || bar.hasAttribute("tranduil-in-tab")) {
      return;
    }
    tab.setAttribute("tranduil-editing", "true");
    bar.setAttribute("tranduil-in-tab", "true");
    const place = () => {
      const r = tab.getBoundingClientRect();
      bar.style.setProperty("--tr-intab-left", `${r.left}px`);
      bar.style.setProperty("--tr-intab-top", `${r.top}px`);
      bar.style.setProperty("--tr-intab-width", `${r.width}px`);
    };
    place();
    const grown = new ResizeObserver(place);
    grown.observe(tab);
    let opened = false;
    const done = () => {
      watch.disconnect();
      grown.disconnect();
      tab.removeAttribute("tranduil-editing");
      bar.removeAttribute("tranduil-in-tab");
    };
    // Zen floats the field over the page as it opens: in the tab it does not float.
    const watch = new MutationObserver(() => {
      if (bar.hasAttribute("zen-floating-urlbar")) {
        bar.removeAttribute("zen-floating-urlbar");
      }
      if (bar.hasAttribute("open")) {
        opened = true;
      } else if (opened) {
        done();
      }
    });
    watch.observe(bar, { attributes: true, attributeFilter: ["zen-floating-urlbar", "open"] });
    document.getElementById("Browser:OpenLocation").doCommand();
    // The field opens a moment after it is asked to; one that never does leaves the tab as it was.
    setTimeout(() => {
      if (!opened && !bar.hasAttribute("open")) {
        done();
      }
    }, 1000);
  }

  // Firefox's own drag of a tab would start too: not while this one carries it.
  function noNativeDrag(event) {
    if (carry && event.target.closest?.(".tabbrowser-tab") == carry.tab) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function start() {
    turn();
    tabs().addEventListener("mousedown", press);
    tabs().addEventListener("mousedown", notePress, true);
    tabs().addEventListener("click", clickTab);
    tabs().addEventListener("dragstart", noNativeDrag, true);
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

/* Search's Sidebar button (Prefs.foldButton; FoldDoor, Side.swift:4176-4191): off unless turned on
 * in Settings › Appearance › advanced. A door between the window's buttons and Back that hides the
 * sidebar as the key does; with the sidebar out over the page, the same click keeps it out. Only
 * with titles in the column, and only where the row has room for it beside the lights and the
 * three doors (Side.swift:303-318): narrower, it goes, and the key and the column's menu still fold
 * the column. */
(() => {
  const PREF = "tranduil.sidebar.foldButton";
  // The row's 216 (tranduil-options.js) and the door with its 4 of air; the lights may give back
  // 8 of their 80 for it, down to Search's 72, the door 3 clear of the last light
  // (Metrics.sideLightsLeast). Tranduil's menu door, which Search's row doesn't have, takes 30 more,
  // so under 240 the row is squeezed a little further, to fit the column's default 232 (Tom's call,
  // 19 Dec): the lights 1 clear of the door, 2 between the door and Back and before the menu door.
  const FOLD_ROOM = 232;
  const FOLD_SNUG = 240;
  const FOLD_EASY = 246;
  const root = document.documentElement;
  const folded = () => !!window.gZenCompactModeManager?.preference;

  function keyText() {
    const key = document.getElementById("zen-compact-mode-toggle");
    try {
      return key ? ShortcutUtils.prettifyShortcut(key) : "";
    } catch (e) {
      return "";
    }
  }

  function words(door) {
    const said = folded() ? "Keep the Sidebar Out" : "Hide Sidebar";
    const key = keyText();
    door.setAttribute("tooltiptext", key ? `${said}   ${key}` : said);
    door.setAttribute("aria-label", folded() ? "Show Sidebar" : "Hide Sidebar");
  }

  function start() {
    const row = document.getElementById("zen-sidebar-top-buttons-customization-target");
    const toolbox = document.getElementById("navigator-toolbox");
    if (!row || !toolbox) {
      return;
    }
    const door = document.createXULElement("toolbarbutton");
    door.id = "tranduil-fold-door";
    door.className = "toolbarbutton-1 chromeclass-toolbar-additional";
    door.setAttribute("removable", "false");
    door.addEventListener("command", () => document.getElementById("cmd_toggleCompactModeIgnoreHover")?.doCommand());
    door.addEventListener("mouseenter", () => words(door));
    row.prepend(door);
    words(door);

    const mark = () => {
      const width = toolbox.getBoundingClientRect().width;
      const on = Services.prefs.getBoolPref(PREF, false) && width >= FOLD_ROOM;
      root.toggleAttribute("tranduil-fold-door", on);
      root.toggleAttribute("tranduil-fold-tight", on && width < FOLD_EASY);
      root.toggleAttribute("tranduil-fold-snug", on && width < FOLD_SNUG);
    };
    const observer = { observe: mark };
    Services.prefs.addObserver(PREF, observer);
    const room = new ResizeObserver(mark);
    room.observe(toolbox);
    mark();
    window.addEventListener("unload", () => {
      Services.prefs.removeObserver(PREF, observer);
      room.disconnect();
    }, { once: true });
  }

  window.addEventListener("load", start, { once: true });
})();
