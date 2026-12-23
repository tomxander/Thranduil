/* Tranduil: Search's tab groups (TabGroup.swift, TabGroups.swift; Side.swift; TabBar.swift:2091-2113;
 * Browser.swift:7824-7860), carried by Firefox's own tab groups, which Zen leaves off.
 *
 * Ordinary tabs gather in named groups, which sit above the tabs in none. A new group is "Group N",
 * without a colour, its name ready to type. A click on its heading folds or opens it; its menu has
 * New Tab in Group · Rename Group · Expand or Collapse Group · Colour · Ungroup Tabs · Close Group.
 * A tab's menu has Move to Group (tranduil-tabmenu.js places it): New Group, the space's groups, and
 * Remove from Group. Colours are Search's six, None among them (tranduil-look.css draws them).
 * Zen's split views and folders are Firefox groups too; they are left alone.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  // Search's colours (Spaces.colours) by Firefox's names for them; "gray" stands for None.
  const COLOURS = [["None", "gray"], ["Blue", "blue"], ["Green", "green"], ["Orange", "orange"], ["Red", "red"], ["Violet", "purple"]];

  const isGroup = el => el?.localName == "tab-group" && !el.hasAttribute("split-view-group");
  const space = () => document.querySelector("zen-workspace[active]");
  const groups = () => gBrowser.tabGroups.filter(g => isGroup(g) && (!space() || g.closest("zen-workspace") == space()));
  const groupable = tab => tab && !tab.pinned && !tab.hasAttribute("zen-essential") && !tab.hasAttribute("zen-empty-tab") &&
    !tab.splitView && !PrivateBrowsingUtils.isWindowPrivate(window);
  // The tabs a right-click acts on: the picked ones when it landed among them (TabBar.carried).
  const picked = tab => (tab?.multiselected ? gBrowser.selectedTabs : [tab]).filter(groupable);

  /* ---------- what they do ---------- */

  // The tabs in no group, in the space's list: a new group goes before the first of them, so the
  // groups stay above them as Search keeps them.
  function firstLoose() {
    const section = space()?.querySelector(".zen-workspace-normal-tabs-section");
    return [...(section?.children ?? [])].find(el => el.localName == "tab" && !el.hidden && !el.group);
  }

  // NAME given (a bookmarks folder opened as a group): the group takes it and isn't renamed.
  function newGroup(tabs, name = null) {
    tabs = tabs.filter(groupable);
    if (!tabs.length) {
      return null;
    }
    const before = firstLoose() ?? tabs[0];
    const group = gBrowser.addTabGroup(tabs, { label: name || `Group ${groups().length + 1}`, color: "gray", insertBefore: before });
    if (group) {
      keepAbove();
      if (!name) {
        requestAnimationFrame(() => rename(group));
      }
    }
    return group;
  }

  function moveToGroup(tabs, group) {
    tabs = tabs.filter(t => groupable(t) && t.group != group);
    const left = new Set(tabs.map(t => t.group).filter(isGroup));
    if (tabs.length) {
      group.addTabs(tabs);
    }
    left.forEach(dropIfEmpty);
  }

  function removeFromGroup(tabs) {
    const left = new Set();
    for (const tab of tabs) {
      if (tab.group && isGroup(tab.group)) {
        left.add(tab.group);
        gBrowser.ungroupTab(tab);
      }
    }
    left.forEach(dropIfEmpty);
    keepAbove();
  }

  // Ungroup Tabs: Firefox's own walks the group's children, but Zen keeps the tabs one box down, so
  // it found none. Each tab leaves in turn, the last first, so they keep their order.
  function ungroup(group) {
    for (const tab of [...group.tabs].reverse()) {
      gBrowser.ungroupTab(tab);
    }
    dropIfEmpty(group);
    keepAbove();
  }

  // An emptied group goes, as Search's removeEmptyGroup: Firefox's own watch for it looks at the
  // group's children, and Zen keeps the tabs one box down.
  function dropIfEmpty(group) {
    if (group?.isConnected && !group.tabs.length) {
      group.dispatchEvent(new CustomEvent("TabGroupRemoved", { bubbles: true, detail: { adopting: false } }));
    }
  }

  // Which groups are folded, kept with the window's session: Zen's restore brings them back open.
  const FOLDED = "tranduil-folded-groups";
  function saveFolded() {
    try {
      SessionStore.setCustomWindowValue(window, FOLDED, JSON.stringify(gBrowser.tabGroups.filter(g => isGroup(g) && g.collapsed).map(g => g.id)));
    } catch (e) {}
  }
  function restoreFolded() {
    let ids = [];
    try {
      ids = JSON.parse(SessionStore.getCustomWindowValue(window, FOLDED) || "[]");
    } catch (e) {}
    for (const group of gBrowser.tabGroups) {
      if (isGroup(group) && ids.includes(group.id)) {
        group.collapsed = true;
      }
    }
  }

  // Move Group to Space (TabGroups.swift:303-313): the whole group into another space, still a group,
  // at the end of its tabs, as Zen moves a split view. You stay where you are: if the tab you're on
  // goes with it, another of this space's is picked first.
  function moveToSpace(group, uuid) {
    const target = gZenWorkspaces.workspaceElement(uuid)?.tabsContainer;
    if (!target || target.contains(group)) {
      return;
    }
    if (group.tabs.includes(gBrowser.selectedTab)) {
      const other = gBrowser.visibleTabs.find(t => !group.tabs.includes(t) && !t.hasAttribute("zen-empty-tab") && !t.closing);
      if (other) {
        gBrowser.selectedTab = other;
      } else {
        gZenWorkspaces.selectEmptyTab();
      }
    }
    gBrowser.zenHandleTabMove(group, () => {
      for (const tab of group.tabs) {
        tab.setAttribute("zen-workspace-id", uuid);
      }
      target.insertBefore(group, target.lastChild);
    });
    gBrowser.tabContainer._invalidateCachedTabs();
    keepAbove();
  }

  // The spaces a group can go to: shown only with spaces on and more than one (Browser.usesSpaces).
  function otherSpaces() {
    if (!Services.prefs.getBoolPref("tranduil.spaces.on", false) || !window.gZenWorkspaces) {
      return [];
    }
    const all = gZenWorkspaces.getWorkspaces();
    return all.length > 1 ? all.filter(w => w.uuid != gZenWorkspaces.activeWorkspace) : [];
  }

  // Search's New Tab in Group: a blank tab at the group's end, in front.
  function newTabInGroup(group) {
    group.collapsed = false;
    const tab = gBrowser.addTrustedTab(BROWSER_NEW_TAB_URL, { inBackground: false });
    group.addTabs([tab]);
    gBrowser.selectedTab = tab;
  }

  function foldAll(fold) {
    for (const group of groups()) {
      group.collapsed = fold;
    }
  }

  // A tab opened (at the top) or moved, or a group made or let go of, may leave a tab in none above a group: the groups go
  // back above them.
  function keepAbove() {
    for (const workspace of document.querySelectorAll("zen-workspace")) {
      const section = workspace.querySelector(".zen-workspace-normal-tabs-section");
      const items = [...(section?.children ?? [])].filter(el => (el.localName == "tab" && !el.hidden) || isGroup(el));
      const loose = items.find(el => el.localName == "tab");
      if (!loose) {
        continue;
      }
      for (const group of items.slice(items.indexOf(loose)).filter(isGroup)) {
        loose.before(group);
      }
    }
  }

  /* ---------- a group dragged by its name (TabGroups.swift:280-294) ---------- */

  // A group takes another's place among the groups (Browser.moveTabGroup): after it if it came from
  // above, before it if from below.
  function moveGroup(group, target) {
    if (!isGroup(group) || !isGroup(target) || group == target || group.parentNode != target.parentNode) {
      return;
    }
    const siblings = [...group.parentNode.children];
    const down = siblings.indexOf(group) < siblings.indexOf(target);
    gBrowser.zenHandleTabMove(group, () => (down ? target.after(group) : target.before(group)));
    gBrowser.tabContainer._invalidateCachedTabs();
    keepAbove();
  }

  // Past TRAVEL of travel the name follows the hand; the name of another group it is over lights with
  // the live grey (dropping: greys.wash), and let go there the group takes its place. Let go anywhere
  // else, or Escape, and nothing moves. A click that ends no drag still folds the group.
  const TRAVEL = 5;
  let held = null;

  function pickUp(event) {
    const heading = event.target.closest?.(".tab-group-label-container");
    const group = heading?.parentNode;
    if (event.button != 0 || !isGroup(group) || heading.hasAttribute("tranduil-renaming") ||
        event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) {
      return;
    }
    const across = !Services.prefs.getBoolPref("zen.tabs.vertical", true);
    const others = groups().filter(g => g != group && g.parentNode == group.parentNode)
      .map(g => ({ group: g, rect: g.labelContainerElement.getBoundingClientRect() }));
    held = { group, heading, across, others, x: event.screenX, y: event.screenY, on: false, over: null };
    window.addEventListener("mousemove", follow, true);
    window.addEventListener("mouseup", putDown, true);
    window.addEventListener("keydown", escape, true);
  }

  function follow(event) {
    if (!held) {
      return;
    }
    const dx = event.screenX - held.x, dy = event.screenY - held.y;
    if (!held.on) {
      if (Math.abs(dx) < TRAVEL && Math.abs(dy) < TRAVEL) {
        return;
      }
      held.on = true;
      held.heading.setAttribute("tranduil-carried", "true");
    }
    event.preventDefault();
    held.heading.style.translate = held.across ? `${dx}px 0` : `0 ${dy}px`;
    const over = held.others.find(({ rect }) => event.clientX >= rect.left && event.clientX <= rect.right &&
      event.clientY >= rect.top && event.clientY <= rect.bottom)?.group ?? null;
    if (over != held.over) {
      held.over?.labelContainerElement.removeAttribute("tranduil-dropping");
      over?.labelContainerElement.setAttribute("tranduil-dropping", "true");
      held.over = over;
    }
  }

  function letGoOfName() {
    window.removeEventListener("mousemove", follow, true);
    window.removeEventListener("mouseup", putDown, true);
    window.removeEventListener("keydown", escape, true);
    if (held) {
      held.heading.removeAttribute("tranduil-carried");
      held.heading.style.translate = "";
      held.over?.labelContainerElement.removeAttribute("tranduil-dropping");
    }
    held = null;
  }

  // The click that follows a drag would fold the group: not after one.
  function swallowClick(event) {
    event.preventDefault();
    event.stopPropagation();
  }

  function putDown(event) {
    if (!held) {
      return;
    }
    const { group, on, over } = held;
    letGoOfName();
    if (!on) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    window.addEventListener("click", swallowClick, { capture: true, once: true });
    setTimeout(() => window.removeEventListener("click", swallowClick, { capture: true }), 0);
    if (over) {
      moveGroup(group, over);
    }
  }

  function escape(event) {
    if (event.key == "Escape" && held?.on) {
      event.preventDefault();
      event.stopPropagation();
      letGoOfName();
    }
  }

  // Firefox's own drag of a group's name would start too: not while this one holds it.
  function noNativeDrag(event) {
    if (held && event.target.closest?.(".tab-group-label-container") == held.heading) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  /* ---------- the name, typed in place (GroupHeading's field) ---------- */

  function rename(group) {
    const container = group.labelContainerElement;
    const label = group.labelElement;
    if (!container || !label || container.querySelector(".tranduil-group-field")) {
      return;
    }
    group.collapsed = false;
    const field = document.createElementNS("http://www.w3.org/1999/xhtml", "input");
    field.className = "tranduil-group-field";
    field.value = group.label;
    field.setAttribute("placeholder", "Group name");
    container.setAttribute("tranduil-renaming", "true");
    container.append(field);
    let done = false;
    const finish = keep => {
      if (done) {
        return;
      }
      done = true;
      const name = field.value.trim();
      if (keep && name) {
        group.label = name;
      }
      field.remove();
      container.removeAttribute("tranduil-renaming");
    };
    field.addEventListener("keydown", event => {
      event.stopPropagation();
      if (event.key == "Enter") {
        finish(true);
      } else if (event.key == "Escape") {
        finish(false);
      }
    });
    field.addEventListener("blur", () => finish(true));
    for (const type of ["mousedown", "click", "dblclick"]) {
      field.addEventListener(type, event => event.stopPropagation());
    }
    field.focus();
    field.select();
  }

  /* ---------- menus ---------- */

  function item(label, action, attrs = {}) {
    const el = document.createXULElement("menuitem");
    el.setAttribute("label", label);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    el.addEventListener("command", action);
    return el;
  }

  // A tab's Move to Group (TabBar.groupMenu), filled as the tab menu opens.
  function tabMenu() {
    const menu = document.createXULElement("menu");
    menu.id = "tranduil-tab-group";
    menu.setAttribute("label", "Move to Group");
    const popup = document.createXULElement("menupopup");
    menu.append(popup);
    popup.addEventListener("popupshowing", event => {
      if (event.target != popup) {
        return;
      }
      const tabs = picked(TabContextMenu.contextTab);
      const made = [item("New Group", () => newGroup(tabs))];
      const list = groups();
      if (list.length) {
        made.push(document.createXULElement("menuseparator"));
      }
      for (const group of list) {
        made.push(item(group.label || "Unnamed group", () => moveToGroup(tabs, group),
          tabs.every(t => t.group == group) ? { disabled: "true" } : {}));
      }
      if (tabs.some(t => t.group && isGroup(t.group))) {
        made.push(document.createXULElement("menuseparator"), item("Remove from Group", () => removeFromGroup(tabs)));
      }
      popup.replaceChildren(...made);
    });
    document.getElementById("tabContextMenu")?.prepend(menu);
    document.getElementById("tabContextMenu")?.addEventListener("popupshowing", event => {
      if (event.target.id == "tabContextMenu") {
        menu.hidden = !picked(TabContextMenu.contextTab).length;
      }
    });
  }

  // A heading's menu (GroupHeadingShared), in place of Firefox's group editor.
  let headingGroup = null;
  function headingMenu() {
    const popup = document.createXULElement("menupopup");
    popup.id = "tranduil-group-menu";
    popup.addEventListener("popupshowing", event => {
      if (event.target != popup || !headingGroup) {
        return;
      }
      const group = headingGroup;
      const colours = document.createXULElement("menu");
      colours.setAttribute("label", "Colour");
      const swatches = document.createXULElement("menupopup");
      for (const [name, colour] of COLOURS) {
        swatches.append(item(name, () => (group.color = colour), {
          type: "radio", checked: String(group.color == colour || (colour == "gray" && !COLOURS.some(([, c]) => c == group.color))),
          class: "menuitem-iconic tranduil-group-swatch", "tranduil-colour": colour,
        }));
      }
      colours.append(swatches);
      const spaces = otherSpaces();
      let toSpace = null;
      if (spaces.length) {
        toSpace = document.createXULElement("menu");
        toSpace.setAttribute("label", "Move Group to Space");
        const list = document.createXULElement("menupopup");
        for (const space of spaces) {
          list.append(item(space.name || "Space", () => moveToSpace(group, space.uuid)));
        }
        toSpace.append(list);
      }
      popup.replaceChildren(...[
        item("New Tab in Group", () => newTabInGroup(group)),
        document.createXULElement("menuseparator"),
        item("Rename Group", () => rename(group)),
        item(group.collapsed ? "Expand Group" : "Collapse Group", () => (group.collapsed = !group.collapsed)),
        colours,
        toSpace,
        document.createXULElement("menuseparator"),
        item("Ungroup Tabs", () => ungroup(group)),
        item("Close Group", () => gBrowser.removeTabGroup(group)),
      ].filter(Boolean));
    });
    document.getElementById("mainPopupSet").append(popup);
    return popup;
  }

  function start() {
    tabMenu();
    const popup = headingMenu();
    // Firefox opens its group editor on a heading's right-click: Search's menu instead.
    gBrowser.tabContainer.addEventListener("mousedown", pickUp);
    gBrowser.tabContainer.addEventListener("dragstart", noNativeDrag, true);
    gBrowser.tabContainer.addEventListener("contextmenu", event => {
      const group = event.target.closest?.(".tab-group-label-container")?.parentElement;
      if (!isGroup(group)) {
        return;
      }
      event.preventDefault();
      event.stopImmediatePropagation();
      headingGroup = group;
      popup.openPopupAtScreen(event.screenX, event.screenY, true, event);
    }, true);
    // Firefox gives a group's colour only as inline style: the look reads it from an attribute.
    // And its first letter, for its heading in the column of icons (TabGroups.swift:147).
    const mark = group => {
      if (!isGroup(group)) {
        return;
      }
      if (group.getAttribute("tranduil-colour") != group.color) {
        group.setAttribute("tranduil-colour", group.color ?? "gray");
      }
      const initial = group.label?.trim().charAt(0).toUpperCase() || "•";
      if (group.labelElement && group.labelElement.getAttribute("tranduil-initial") != initial) {
        group.labelElement.setAttribute("tranduil-initial", initial);
      }
    };
    gBrowser.tabGroups.forEach(mark);
    new MutationObserver(records => {
      for (const record of records) {
        if (record.type == "attributes") {
          if (record.attributeName == "style" || record.attributeName == "label") {
            mark(record.target);
          }
        } else {
          record.addedNodes.forEach(node => node.localName == "tab-group" && mark(node));
        }
      }
      if (records.some(r => r.attributeName == "collapsed" && isGroup(r.target))) {
        saveFolded();
      }
    }).observe(gBrowser.tabContainer, { subtree: true, childList: true, attributes: true, attributeFilter: ["style", "collapsed", "label"] });
    window.addEventListener("SSWindowRestored", () => setTimeout(restoreFolded, 0));
    if (SessionStore.getCustomWindowValue(window, FOLDED)) {
      restoreFolded();
    }
    for (const type of ["TabOpen", "TabMove", "TabGrouped", "TabUngrouped", "TabGroupCreate"]) {
      window.addEventListener(type, () => requestAnimationFrame(keepAbove));
    }
    // A group left empty waits for Zen's closing animation before it goes, and that animation never
    // ends on a group the column draws through (display: contents): it goes here, a moment later.
    window.addEventListener("TabGroupRemoved", event => {
      const group = event.target;
      if (!isGroup(group)) {
        return;
      }
      setTimeout(() => {
        if (group.isConnected && !group.tabs.length) {
          group.dispatchEvent(new CustomEvent("TabGroupRemovedFromDOM", { bubbles: true }));
          group.remove();
        }
      }, 500);
    });
  }

  window.TranduilGroups = { newGroup, moveToGroup, removeFromGroup, ungroup, moveToSpace, moveGroup, newTabInGroup, foldAll, rename, groups, keepAbove };

  if (document.readyState == "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
