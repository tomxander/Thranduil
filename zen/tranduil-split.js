/* Tranduil: Search's split view commands (Browser.swift:5488-5830), on Zen's split view.
 *
 * Split Current Page (Ctrl+Alt+N, Search's Option+Cmd+N): an empty page beside the one in front;
 * two to four tabs picked in the column, those side by side; on a split, the split taken apart, as
 * the key that made it puts it away. Add Page to Split View: one more empty page beside the one
 * with the keys, up to four. Focus Left and Right Page: the page next to it on that side, none past
 * the ends. Swap Pages: the order turned round. Separate Split Tabs: every page a tab of its own
 * again. Close Both (All) Pages. Used by the menu button (tranduil-menu.js) and the keys
 * (tranduil-keys.js).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const splitter = () => window.gZenViewSplitter;

  /** The split on screen, Zen's record of it, or null. */
  function current() {
    const s = splitter();
    return s?.splitViewActive ? s._data[s.currentView] ?? null : null;
  }

  /** A split's panes in order, left to right and top to bottom. */
  function leaves(node) {
    return node.children?.length ? node.children.flatMap(leaves) : node.tab ? [node] : [];
  }

  function pages() {
    const data = current();
    return data ? leaves(data.layoutTree).map(node => node.tab) : [];
  }

  /** Two to four tabs picked in the column that aren't already the split on screen
   *  (Browser.pickedSplit). */
  function picked() {
    const tabs = gBrowser.selectedTabs;
    if (tabs.length < 2 || tabs.length > splitter().MAX_TABS || tabs.some(t => t.hasAttribute("zen-essential"))) {
      return null;
    }
    const data = current();
    return data && tabs.every(t => data.tabs.includes(t)) ? null : tabs;
  }

  window.TranduilSplit = {
    get on() {
      return !!current();
    },
    get count() {
      return pages().length;
    },
    get canSplit() {
      return !!splitter()?.canSplit;
    },
    get canAdd() {
      const data = current();
      return !!data && data.tabs.length < splitter().MAX_TABS;
    },
    /** What the key and the menu's first item say (App.swift:397). */
    get splitTitle() {
      return !current() || picked() ? "Split Current Page" : "Separate Split Tabs";
    },

    /** Ctrl+Alt+N, and Tabs › Split Current Page (Browser.splitKey). */
    key() {
      if (!picked() && current()) {
        this.separate();
        return;
      }
      const tabs = picked();
      if (tabs) {
        splitter().splitTabs(tabs, "vsep");
        return;
      }
      // After the key's own handling, as Zen's command does.
      setTimeout(() => splitter().createEmptySplit("right"), 0);
    },

    addPage() {
      if (this.canAdd) {
        setTimeout(() => splitter().createEmptySplit("right"), 0);
      }
    },

    focus(onLeft) {
      const list = pages();
      const at = list.indexOf(gBrowser.selectedTab);
      if (at < 0) {
        return;
      }
      const next = Math.min(Math.max(0, at + (onLeft ? -1 : 1)), list.length - 1);
      if (next != at) {
        gBrowser.selectedTab = list[next];
      }
    },

    swap() {
      const data = current();
      if (!data) {
        return;
      }
      const panes = leaves(data.layoutTree);
      for (let i = 0; i < Math.floor(panes.length / 2); i++) {
        splitter().swapNodes(panes[i], panes[panes.length - 1 - i]);
      }
      splitter().applyGridLayout(data.layoutTree);
    },

    separate() {
      if (current()) {
        splitter().unsplitCurrentView();
      }
    },

    closeAll() {
      const tabs = pages().filter(t => !t.hasAttribute("zen-empty-tab"));
      if (tabs.length) {
        gBrowser.removeTabs(tabs);
      }
    },
  };
})();
