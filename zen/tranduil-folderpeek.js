/* Tranduil: Search's FolderPeek (FolderPeek.swift, TabGroups.swift:107-110 and 160-169,
 * PinFolders.swift:230-252, SettingsIndex.swift:824-828).
 *
 * A look into a folded tab group or folder: rest the pointer on its heading for half a second and a
 * small list beside the column shows its own pages, the one looked at last first. A click on one goes
 * to it as its row would, and the group stays folded. The list never takes the keys from the page. It
 * goes once the pointer has been off the heading and the list a moment, at a key or a click elsewhere,
 * as the group opens or its pages change, and as the window loses focus. With the tabs along the top
 * the list hangs below the heading. Settings › Spaces & Pins › Advanced › Peek into folded folders and
 * groups; off unless turned on. */
(function () {
  const PREF = "tranduil.groups.peek";
  const DELAY = 500; // FolderPeek.delay: the rest on a heading before the list comes
  const GRACE = 300; // FolderPeek.grace: off both, crossing from one to the other
  const WIDTH = 240; // FolderPeekList.width
  const ROW = 26; // FolderPeekList.row
  const MOST = 12; // rows shown before the list scrolls
  const HTML = "http://www.w3.org/1999/xhtml";

  const isGroup = el => (el?.localName == "tab-group" && !el.hasAttribute("split-view-group")) || el?.localName == "zen-folder";
  const asleep = tab => !tab.selected && (tab.hasAttribute("pending") || !tab.linkedPanel);
  const on = () => Services.prefs.getBoolPref(PREF, false);

  let panel = null; // the list on screen
  let folder = null; // the group it is for
  let pages = []; // its tabs, as listed
  let waiting = null; // the timer before it comes
  let watching = null; // the timer that looks again while it is up
  let awaySince = null;
  let pointer = { x: -1, y: -1 };
  let buttons = 0;

  /** A group's own pages, the one looked at last first; one never looked at after every one that
   * has, in the group's order. Not the pages of a folder inside it. */
  function listed(group) {
    if (!isGroup(group) || !group.collapsed) {
      return [];
    }
    const now = Date.now();
    const own = group.tabs.filter(tab => tab.group === group && !tab.closing && !tab.hasAttribute("zen-empty-tab"));
    const looked = tab => (tab.selected ? now : tab.lastAccessed > 0 && Number.isFinite(tab.lastAccessed) ? tab.lastAccessed : null);
    return own
      .map((tab, at) => ({ tab, at, when: looked(tab) }))
      .sort((a, b) => {
        if (a.when != null && b.when != null && a.when != b.when) {
          return b.when - a.when;
        }
        if (a.when != null && b.when == null) {
          return -1;
        }
        if (a.when == null && b.when != null) {
          return 1;
        }
        return a.at - b.at;
      })
      .map(item => item.tab);
  }

  /** Why the list for `group` would not be shown now, null when it would. `opening`: a button held
   * down is a drag or a click on its way, but once the list is up it is the click on one of its rows. */
  function refusal(group, opening = true) {
    if (!on()) {
      return "off";
    }
    if (!isGroup(group) || !group.isConnected || !group.collapsed) {
      return "not a folded folder";
    }
    if (group.labelContainerElement?.hasAttribute("tranduil-renaming")) {
      return "being renamed";
    }
    if (!listed(group).length) {
      return "no pages";
    }
    const rect = group.labelContainerElement?.getBoundingClientRect();
    if (!rect || !rect.width || !rect.height) {
      return "column away";
    }
    if (opening && buttons) {
      return "a button is down";
    }
    if (Services.focus.activeWindow !== window) {
      return "window not in front";
    }
    return null;
  }

  function hover(group) {
    clearTimeout(waiting);
    waiting = null;
    // Back on the heading from its list: the list stays as it is.
    if (panel && folder === group) {
      return;
    }
    if (refusal(group)) {
      return;
    }
    waiting = setTimeout(() => {
      waiting = null;
      show(group);
    }, DELAY);
  }

  function mark(tab) {
    const icon = tab.getAttribute("image");
    let el;
    if (icon) {
      el = document.createElementNS(HTML, "img");
      el.src = icon;
    } else {
      el = document.createElementNS(HTML, "span");
      el.textContent = (tab.label || "").trim().charAt(0).toUpperCase() || "•";
    }
    el.className = "tranduil-peek-mark";
    if (asleep(tab)) {
      el.setAttribute("dim", "true");
    }
    return el;
  }

  function show(group) {
    if (refusal(group)) {
      return;
    }
    hide();
    const tabs = listed(group);
    const list = document.createElementNS(HTML, "div");
    list.id = "tranduil-peek";
    const name = document.createElementNS(HTML, "div");
    name.className = "tranduil-peek-name";
    name.textContent = group.label || "";
    const rows = document.createElementNS(HTML, "div");
    rows.className = "tranduil-peek-rows";
    rows.style.height = `${ROW * Math.min(tabs.length, MOST)}px`;
    for (const tab of tabs) {
      const row = document.createElementNS(HTML, "div");
      row.className = "tranduil-peek-row";
      row.setAttribute("role", "button");
      row.setAttribute("aria-label", tab.label);
      const title = document.createElementNS(HTML, "span");
      title.className = "tranduil-peek-title";
      title.textContent = tab.label;
      row.append(mark(tab), title);
      row.addEventListener("click", () => open(tab));
      // A glance at its page, as its row in the column gives (tranduil-tabcard.js).
      row.addEventListener("mouseenter", () => window.TranduilCard?.hover(true, tab, row));
      row.addEventListener("mouseleave", () => window.TranduilCard?.hover(false, tab, row));
      rows.append(row);
    }
    list.append(name, rows);
    list.style.width = `${WIDTH}px`;
    (document.getElementById("zen-main-app-wrapper") || document.documentElement).append(list);

    // Beside the heading, on the page's side of it, its top 6 above the heading's; below it with the
    // tabs along the top. Kept in the window.
    const rect = group.labelContainerElement.getBoundingClientRect();
    const size = list.getBoundingClientRect();
    const vertical = Services.prefs.getBoolPref("zen.tabs.vertical", true);
    const right = Services.prefs.getBoolPref("zen.tabs.vertical.right-side", false);
    let x = right ? rect.left - 6 - size.width : rect.right + 6;
    let y = rect.top - 6;
    if (!vertical) {
      x = rect.left;
      y = rect.bottom + 6;
    }
    x = Math.max(4, Math.min(x, window.innerWidth - size.width - 4));
    y = Math.max(4, Math.min(y, window.innerHeight - size.height - 4));
    list.style.left = `${x}px`;
    list.style.top = `${y}px`;

    panel = list;
    folder = group;
    pages = tabs;
    awaySince = null;
    watch();
  }

  /** Looked at again ten times a second while it is up: the pointer, the group and its pages. */
  function watch() {
    watching = setTimeout(() => {
      watching = null;
      if (!panel || !folder || refusal(folder, false)) {
        return hide();
      }
      const now = listed(folder);
      if (now.length != pages.length || now.some((tab, at) => tab !== pages[at])) {
        return hide();
      }
      const inside = (r, dx, dy) =>
        pointer.x >= r.left - dx && pointer.x <= r.right + dx && pointer.y >= r.top - dy && pointer.y <= r.bottom + dy;
      const heading = folder.labelContainerElement.getBoundingClientRect();
      if (inside(heading, 4, 2) || inside(panel.getBoundingClientRect(), 4, 4)) {
        awaySince = null;
      } else if (awaySince == null) {
        awaySince = Date.now();
      } else if (Date.now() - awaySince > GRACE) {
        return hide();
      }
      watch();
    }, 100);
  }

  /** A row clicked: its page, as a click on the tab's own row goes to it. */
  function open(tab) {
    hide();
    if (tab.isConnected && !tab.closing) {
      gBrowser.selectedTab = tab;
    }
  }

  function hide() {
    if (panel) {
      window.TranduilCard?.hide(panel);
    }
    clearTimeout(waiting);
    waiting = null;
    clearTimeout(watching);
    watching = null;
    folder = null;
    pages = [];
    panel?.remove();
    panel = null;
  }

  const headingOf = target => {
    const container = target?.closest?.(".tab-group-label-container");
    return container && isGroup(container.parentElement) ? container.parentElement : null;
  };

  // Where the pointer is, read from every move over the window; entering the page or leaving the
  // window counts as away.
  const track = event => {
    pointer = { x: event.clientX, y: event.clientY };
    buttons = event.buttons;
  };
  window.addEventListener("mousemove", track, true);
  window.addEventListener("mouseover", event => {
    track(event);
    const group = headingOf(event.target);
    if (group) {
      hover(group);
    }
  }, true);
  window.addEventListener("mouseout", event => {
    track(event);
    const group = headingOf(event.target);
    if (group && headingOf(event.relatedTarget) !== group) {
      clearTimeout(waiting);
      waiting = null;
    }
    if (!event.relatedTarget) {
      pointer = { x: -1, y: -1 };
    }
  }, true);
  window.addEventListener("mouseup", track, true);
  // Away at a click, a key or a scroll anywhere but the list.
  for (const type of ["mousedown", "keydown", "wheel"]) {
    window.addEventListener(type, event => {
      if (type == "mousedown") {
        track(event);
        clearTimeout(waiting);
        waiting = null;
      }
      if (panel && !(type != "keydown" && panel.contains(event.target))) {
        hide();
      }
    }, true);
  }
  window.addEventListener("deactivate", hide);
  window.addEventListener("blur", () => {
    if (Services.focus.activeWindow !== window) {
      hide();
    }
  });
  // On the window, not the tab strip: this runs before the window has its tabs.
  window.addEventListener("TabGroupExpand", hide);
  window.addEventListener("TabGroupRemoved", hide);

  window.TranduilPeek = { listed, refusal, show, hide, open, get shown() { return panel; } };
})();
