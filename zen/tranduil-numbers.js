/* Tranduil: Search's tab numbers (SettingsIndex.swift:578-580, Browser.swift:8096-8160,
 * TabShortcutHint.swift, Shortcuts.swift:149-164; Cmd as Ctrl).
 *
 * Ctrl+1 to Ctrl+8 go to the first eight places in the row, Ctrl+9 to the last, counted as Search
 * counts them (Browser.numberedTabs): the pins, then the groups, then the tabs in none. A folded group
 * is one place, the tab you're on if it is the group's or else the one you were on last, and is passed
 * over when none of its tabs holds a page. In an open group a tab that holds no page (asleep, or not
 * opened since the start) is passed over, but not the tab you're on. A split counts once.
 *
 * With Settings › Tabs › Advanced › Show tab numbers while Ctrl is held, each of those places shows
 * its number while Ctrl alone is held: on a pin and a tab down to its mark in place of the mark, at the
 * end of a row or a tab across the top, and on a folded group's name. */
(function () {
  const PREF = "tranduil.tabs.numbers";
  const isGroup = el => el?.localName == "tab-group" && !el.hasAttribute("split-view-group");
  // A tab holding no page: put to sleep, or not opened since the start. The tab you're on never is.
  const asleep = tab => !tab.selected && (tab.hasAttribute("pending") || !tab.linkedPanel);

  // Where Ctrl+1-9 go, in order: { el, tab }, el being what the number is drawn on.
  function targets() {
    const here = window.gZenWorkspaces?.activeWorkspace;
    const folded = new Set();
    const list = [];
    for (const tab of gBrowser.tabs) {
      if (tab.closing || tab.hidden || tab.hasAttribute("zen-glance-tab") || tab.hasAttribute("zen-empty-tab")) {
        continue;
      }
      if (here && !tab.hasAttribute("zen-essential") && tab.getAttribute("zen-workspace-id") != here) {
        continue;
      }
      const group = tab.group;
      if (group?.hasAttribute("split-view-group")) {
        if (group.tabs[0] == tab) {
          list.push({ el: tab, tab });
        }
        continue;
      }
      if (isGroup(group)) {
        if (!group.collapsed) {
          if (!asleep(tab)) {
            list.push({ el: tab, tab });
          }
          continue;
        }
        if (folded.has(group)) {
          continue;
        }
        folded.add(group);
        const members = group.tabs.filter(t => !t.closing);
        const current = members.find(t => t.selected);
        if (!current && !members.some(t => !asleep(t))) {
          continue;
        }
        const pick = current ?? members.reduce((a, b) => ((b.lastAccessed || 0) > (a.lastAccessed || 0) ? b : a));
        list.push({ el: group, tab: pick });
        continue;
      }
      if (tab.visible === false) {
        continue;
      }
      list.push({ el: tab, tab });
    }
    return list;
  }

  // Only nine: 1-8 the first eight, 9 the last when there are more.
  function numbered(list = targets()) {
    const shown = list.slice(0, 8).map((entry, i) => ({ ...entry, number: i + 1 }));
    if (list.length > 8) {
      shown.push({ ...list.at(-1), number: 9 });
    }
    return shown;
  }

  /* ---------- the numbers, while Ctrl is held ---------- */

  let showing = false;

  function clear() {
    for (const el of document.querySelectorAll(".tranduil-number")) {
      el.remove();
    }
    for (const el of document.querySelectorAll("[tranduil-numbered]")) {
      el.removeAttribute("tranduil-numbered");
    }
  }

  function draw() {
    clear();
    for (const { el, number } of numbered()) {
      const host = isGroup(el) ? el.labelContainerElement : el.querySelector(".tab-content");
      if (!host) {
        continue;
      }
      const mark = document.createElementNS("http://www.w3.org/1999/xhtml", "span");
      mark.className = "tranduil-number";
      mark.textContent = String(number);
      host.append(mark);
      (isGroup(el) ? host : el).setAttribute("tranduil-numbered", "true");
    }
  }

  function show(on) {
    if (on == showing) {
      return;
    }
    showing = on;
    if (on) {
      draw();
    } else {
      clear();
    }
  }

  // Ctrl alone, or with Alt; not with Shift (Shortcuts.holdsNumbers).
  function keys(event) {
    show(Services.prefs.getBoolPref(PREF, false) && event.ctrlKey && !event.shiftKey && !event.metaKey);
  }

  /* ---------- Ctrl+1-9 ---------- */

  function selectTabAtIndex(index, { event } = {}) {
    const list = targets();
    const entry = index < 0 ? list.at(index) : list[index];
    if (event) {
      event.preventDefault();
      event.stopPropagation();
    }
    if (entry) {
      gBrowser.selectedTab = entry.tab;
    }
  }

  function start() {
    gBrowser.selectTabAtIndex = selectTabAtIndex;
    window.addEventListener("keydown", keys, true);
    window.addEventListener("keyup", keys, true);
    window.addEventListener("blur", () => show(false));
    for (const type of ["TabSelect", "TabOpen", "TabClose", "TabMove", "TabGroupCollapse", "TabGroupExpand"]) {
      window.addEventListener(type, () => showing && requestAnimationFrame(() => showing && draw()));
    }
  }

  window.TranduilNumbers = { targets, numbered, show };

  if (document.readyState == "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
