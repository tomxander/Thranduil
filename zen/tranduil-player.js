/* Tranduil: what plays in another tab, at the foot of the column (Search's PlayerRow, Player.swift).
 *
 * A row for each tab making a sound out of sight, the newest at the top: not the tab on screen nor
 * the other pages of its split. Its icon and title, and a pause; a click on the row goes to the tab,
 * in its own space. Paused from here, the row stays with a play, and a cross to put it away, until
 * it plays again, the tab closes or sleeps. Only with titles down the side: icons alone have no room.
 * Pausing is Firefox's own media control for the tab: nothing runs in the page.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  // When each tab started playing, for the newest at the top.
  const since = new WeakMap();
  // Tabs paused from here, kept until they play again, close, sleep or are put away.
  const stilled = new WeakSet();
  let box = null;

  function onScreen(tab) {
    return tab.selected || (tab.splitView && gBrowser.selectedTab.splitView && window.gZenViewSplitter?.splitViewBrowsers?.includes(tab.linkedBrowser));
  }

  function rows() {
    return gBrowser.tabs
      .filter(tab => !tab.closing && tab.linkedPanel && (tab.soundPlaying || stilled.has(tab)) && !onScreen(tab))
      .sort((a, b) => (since.get(b) ?? 0) - (since.get(a) ?? 0));
  }

  function controller(tab) {
    return tab.linkedBrowser?.browsingContext?.mediaController;
  }

  function button(kind, help, act) {
    const el = document.createElement("button");
    el.className = `tranduil-player-button ${kind}`;
    el.title = help;
    el.setAttribute("aria-label", help);
    el.addEventListener("click", event => {
      event.stopPropagation();
      act();
      draw();
    });
    return el;
  }

  function row(tab) {
    const el = document.createElement("div");
    el.className = "tranduil-player-row";
    el.setAttribute("role", "button");
    el.setAttribute("title", "Go to the tab");
    const icon = document.createElement("img");
    icon.className = "tranduil-player-icon";
    icon.src = tab.getAttribute("image") || "chrome://global/skin/icons/defaultFavicon.svg";
    icon.alt = "";
    const title = document.createElement("span");
    title.className = "tranduil-player-title";
    title.textContent = tab.label;
    el.append(icon, title);
    // Firefox keeps a tab's sound mark a few seconds after it stops: paused from here is paused now.
    const paused = stilled.has(tab);
    if (paused) {
      el.append(button("put-away", "Put Away", () => stilled.delete(tab)));
    }
    el.append(paused
      ? button("play", "Play", () => {
        stilled.delete(tab);
        controller(tab)?.play();
      })
      : button("pause", "Pause", () => {
        stilled.add(tab);
        // As a person pausing it ("user"): this Firefox asks why.
        controller(tab)?.pause("user");
      }));
    el.addEventListener("click", async () => {
      await window.gZenWorkspaces?.switchTabIfNeeded?.(tab);
      gBrowser.selectedTab = tab;
    });
    return el;
  }

  function draw() {
    if (!box) {
      const foot = document.getElementById("zen-sidebar-foot-buttons");
      if (!foot) {
        return;
      }
      box = document.createElement("div");
      box.id = "tranduil-player";
      foot.before(box);
    }
    const list = rows();
    box.replaceChildren(...list.map(row));
    box.hidden = !list.length;
  }

  function onAttr(event) {
    const tab = event.target;
    if (!event.detail?.changed?.some(a => a == "soundplaying" || a == "pending" || a == "image" || a == "label")) {
      return;
    }
    // Playing again, by the page or from here: newest at the top, and no longer paused from here.
    if (event.detail.changed.includes("soundplaying") && tab.soundPlaying) {
      since.set(tab, Date.now());
      stilled.delete(tab);
    }
    if (tab.hasAttribute("pending")) {
      // Asleep: its sound has gone with its page.
      stilled.delete(tab);
    }
    draw();
  }

  function start() {
    gBrowser.tabContainer.addEventListener("TabAttrModified", onAttr);
    for (const type of ["TabSelect", "TabClose", "ZenSplitViewTabsSplit"]) {
      gBrowser.tabContainer.addEventListener(type, () => setTimeout(draw, 0));
    }
    draw();
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
