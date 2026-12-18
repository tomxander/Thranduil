/* Tranduil: Downloads as Search has it. A door at the column's foot, there while files come in and
 * five seconds after the last is in, while one is paused or failed, while its card is up, or always
 * with Settings › General › Always show the downloads button. An arrow in a circle at rest; the
 * ring of how far the files have come while they come in, turning when one doesn't say its size;
 * an arrow down once they are in. It swells for a moment as a download begins.
 * The door, Ctrl+Shift+J and Downloads… in the menu open Downloads where Settings › General ›
 * Open Downloads says: in a tab of its own (the default), floating by the button as a card, or in
 * the side panel. The card is as wide as the side panel and as tall as its list, up to half the
 * window, and goes with a click anywhere else, Escape, or the door again.
 * As Search's FetchDoor, FetchGlyph, DownloadsFloat and showDownloads (Fetching.swift:831-1000;
 * DownloadsFloat.swift; Browser.swift:2484-2495; Prefs.swift:177-192).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { gauge, doorShows, cardBox, opening, LINGER } = ChromeUtils.importESModule(
    "chrome://browser/content/zen-styles/tranduil-downloads.sys.mjs");
  const { DownloadsCommon } = ChromeUtils.importESModule(
    "moz-src:///browser/components/downloads/DownloadsCommon.sys.mjs");
  const SVG = "http://www.w3.org/2000/svg";
  const OPEN = "tranduil.downloads.open";
  const ALWAYS = "browser.download.autohideButton";
  const PANEL_WIDTH = "tranduil.sidepanel.width";
  const VIEW = "chrome://browser/content/downloads/contentAreaDownloadsView.xhtml";
  // The ring's circle: 12 across, a 1.5 stroke.
  const R = 5.25;
  const ROUND = 2 * Math.PI * R;

  const downloads = new Set();
  let doneAt = null;
  let linger = 0;
  let door = null;
  let card = null;
  let cardHiddenAt = 0;

  function svg(name, attrs = {}, parent = null) {
    const el = document.createElementNS(SVG, name);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, v);
    }
    parent?.append(el);
    return el;
  }

  // Search's SF glyphs at their sizes: arrow.down.circle 12 medium at rest, the ring while they
  // come in, arrow.down 10 semibold once they're in.
  function glyph() {
    const box = svg("svg", { class: "tranduil-dl-glyph", viewBox: "0 0 12 12", width: "12", height: "12" });
    const rest = svg("g", { class: "tranduil-dl-rest" }, box);
    svg("circle", { cx: "6", cy: "6", r: "5.4", fill: "none", "stroke-width": "1.1" }, rest);
    svg("path", { d: "M6 3.3V8.4M3.9 6.4L6 8.5L8.1 6.4", fill: "none", "stroke-width": "1.1", "stroke-linecap": "round", "stroke-linejoin": "round" }, rest);
    const ring = svg("g", { class: "tranduil-dl-ring" }, box);
    svg("circle", { class: "tranduil-dl-track", cx: "6", cy: "6", r: String(R), fill: "none", "stroke-width": "1.5" }, ring);
    svg("circle", { class: "tranduil-dl-arc", cx: "6", cy: "6", r: String(R), fill: "none", "stroke-width": "1.5", "stroke-linecap": "round",
      "stroke-dasharray": `0 ${ROUND}`, transform: "rotate(-90 6 6)" }, ring);
    const done = svg("g", { class: "tranduil-dl-done" }, box);
    svg("path", { d: "M6 1.9V9.7M2.8 6.6L6 9.8L9.2 6.6", fill: "none", "stroke-width": "1.35", "stroke-linecap": "round", "stroke-linejoin": "round" }, done);
    return box;
  }

  function makeDoor() {
    const foot = document.getElementById("zen-sidebar-foot-buttons");
    if (!foot) {
      return null;
    }
    const button = document.createXULElement("toolbarbutton");
    button.id = "tranduil-downloads-button";
    button.className = "toolbarbutton-1 chromeclass-toolbar-additional";
    button.setAttribute("tooltiptext", "Downloads (Ctrl+Shift+J)");
    button.setAttribute("aria-label", "Downloads");
    button.append(glyph());
    button.addEventListener("command", () => {
      // A click on the door with its card up: the card went as the press came in, and the door
      // only closes it.
      if (performance.now() - cardHiddenAt < 300) {
        return;
      }
      show({ toggles: true });
    });
    const spaces = document.getElementById("zen-workspaces-button");
    if (spaces?.parentNode === foot) {
      spaces.after(button);
    } else {
      foot.append(button);
    }
    return button;
  }

  // Only what came in while Tranduil was open: a file that failed last week doesn't keep the door.
  function state() {
    return gauge([...downloads].filter(d => d._tranduilThisRun || !d.stopped), doneAt, Date.now());
  }

  function draw() {
    door ??= makeDoor();
    if (!door) {
      return;
    }
    const g = state();
    const hanging = card?.state === "open" || card?.state === "showing";
    door.hidden = !doorShows(g, { always: !Services.prefs.getBoolPref(ALWAYS, true), hanging });
    const look = !g.showing ? "rest" : g.done ? "done" : g.fraction == null ? "spin" : "ring";
    door.setAttribute("tranduil-state", look);
    const arc = door.querySelector(".tranduil-dl-arc");
    if (look == "ring") {
      arc.setAttribute("stroke-dasharray", `${Math.max(0.02, g.fraction) * ROUND} ${ROUND}`);
    } else if (look == "spin") {
      arc.setAttribute("stroke-dasharray", `${0.3 * ROUND} ${ROUND}`);
    }
  }

  function settle() {
    const running = [...downloads].some(d => !d.stopped);
    clearTimeout(linger);
    if (!running && [...downloads].some(d => d.succeeded && d._tranduilThisRun)) {
      doneAt ??= Date.now();
      linger = setTimeout(draw, LINGER + 20);
    } else if (running) {
      doneAt = null;
    }
    draw();
  }

  // The door swells as a download begins: 1.35, a third of a second in all.
  function pulse() {
    if (!door) {
      return;
    }
    door.removeAttribute("tranduil-pulse");
    door.getBoundingClientRect();
    door.setAttribute("tranduil-pulse", "true");
  }

  const view = {
    onDownloadAdded(download) {
      downloads.add(download);
      if (!download.stopped) {
        download._tranduilThisRun = true;
        doneAt = null;
        draw();
        pulse();
      }
      settle();
    },
    onDownloadChanged(download) {
      if (!download.stopped) {
        download._tranduilThisRun = true;
      }
      settle();
    },
    onDownloadRemoved(download) {
      downloads.delete(download);
      settle();
    },
    onDownloadBatchStarting() {},
    onDownloadBatchEnded() {
      settle();
    },
  };

  // The card: the same list as Downloads' tab, beside the door.
  function makeCard() {
    const panel = document.createXULElement("panel");
    panel.id = "tranduil-downloads-card";
    panel.setAttribute("noautofocus", "true");
    panel.setAttribute("consumeoutsideclicks", "false");
    panel.setAttribute("aria-label", "Downloads");
    const frame = document.createElementNS("http://www.w3.org/1999/xhtml", "iframe");
    frame.id = "tranduil-downloads-frame";
    panel.append(frame);
    panel.addEventListener("popupshown", () => {
      draw();
      place();
    });
    panel.addEventListener("popuphidden", () => {
      cardHiddenAt = performance.now();
      door?.removeAttribute("open");
      draw();
    });
    document.getElementById("mainPopupSet").append(panel);
    return panel;
  }

  // How tall the list is, to show all it holds.
  function listHeight() {
    const doc = card?.querySelector("iframe")?.contentDocument;
    const list = doc?.getElementById("downloadsListBox");
    if (!list) {
      return null;
    }
    const rows = [...list.querySelectorAll("richlistitem")].filter(r => !r.hidden);
    if (!rows.length) {
      return 120;
    }
    return rows.reduce((sum, r) => sum + r.getBoundingClientRect().height, 0) + 16;
  }

  function place() {
    if (!card || !door || card.state == "closed") {
      return;
    }
    const b = door.getBoundingClientRect();
    const gap = 8;
    const box = cardBox({
      button: { left: b.left, top: b.top, right: b.right, bottom: b.bottom },
      room: { left: gap, top: gap, right: window.innerWidth - gap, bottom: window.innerHeight - gap },
      width: Services.prefs.getIntPref(PANEL_WIDTH, 380),
      windowHeight: window.innerHeight,
      content: listHeight(),
      onLeft: Services.prefs.getBoolPref("zen.tabs.vertical.right-side", false),
    });
    // The panel's box holds the room for its shadow round the card (--panel-shadow-margin), and its
    // edge.
    const margin = (parseFloat(getComputedStyle(card).getPropertyValue("--panel-shadow-margin")) || 0) + 1;
    // The card is its frame's size; the panel wraps it.
    const frame = card.querySelector("iframe");
    frame.style.width = `${box.width}px`;
    frame.style.height = `${box.height}px`;
    card.moveTo(window.mozInnerScreenX + box.left - margin, window.mozInnerScreenY + box.top - margin);
  }

  function float({ toggles }) {
    card ??= makeCard();
    if (card.state == "open" || card.state == "showing") {
      if (toggles) {
        card.hidePopup(true);
      }
      return;
    }
    // Its door to stand beside, there while the card is.
    door ??= makeDoor();
    if (door) {
      door.hidden = false;
    }
    if (!door || !door.getBoundingClientRect().width) {
      openTab();
      return;
    }
    const frame = card.querySelector("iframe");
    if (frame.getAttribute("src") != VIEW) {
      frame.setAttribute("src", VIEW);
      frame.addEventListener("load", () => setTimeout(place, 0), { once: true });
    }
    door.setAttribute("open", "true");
    const b = door.getBoundingClientRect();
    card.openPopupAtScreen(window.mozInnerScreenX + b.right + 18, window.mozInnerScreenY + b.top, false);
  }

  function openTab() {
    switchToTabHavingURI("about:downloads", true, { ignoreFragment: "whenComparing" });
  }

  function show({ toggles = false } = {}) {
    switch (opening(Services.prefs.getStringPref(OPEN, "tab"))) {
      case "float":
        float({ toggles });
        break;
      case "panel":
        if (window.TranduilSidePanel?.downloads(toggles)) {
          break;
        }
        openTab();
        break;
      default:
        openTab();
    }
  }

  function start() {
    door = makeDoor();
    // Ctrl+Shift+J and Downloads… in the menu (Tools:Downloads). Zen catches the command on its way
    // down to open its Library instead (zen-sets.js); the window hears it first.
    BrowserCommands.downloadsUI = () => show();
    window.addEventListener("command", event => {
      if (event.target?.id == "Tools:Downloads") {
        event.stopPropagation();
        show();
      }
    }, true);
    DownloadsCommon.getData(window).addView(view);
    const prefs = { observe: draw };
    Services.prefs.addObserver(ALWAYS, prefs);
    window.addEventListener("resize", () => place());
    window.addEventListener("deactivate", () => card?.hidePopup(true));
    window.addEventListener("unload", () => {
      DownloadsCommon.getData(window).removeView(view);
      Services.prefs.removeObserver(ALWAYS, prefs);
    }, { once: true });
    draw();
    window.TranduilDownloads = { show, state, card: () => card, door: () => door };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
