/* Tranduil: the floating address field leaves as Search's does.
 *
 * Search's field comes and goes with a scale to 97% and a fade (Omnibox.swift:166), on the quick
 * ease-out (0.14 s) when it goes (App.swift:1416). Zen takes its floating field away at once, so at
 * the moment Zen starts closing it (gZenUIManager.onUrlbarClose, while it is still drawn) this takes
 * a picture of it and lets the picture go Search's way. The dim behind it fades in CSS.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const RADIUS = 14; // the field's corners, as tranduil-look.css draws them

  function reduced() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  function leave() {
    const bar = document.getElementById("urlbar");
    if (!bar?.hasAttribute("zen-floating-urlbar") || reduced()) {
      return;
    }
    const box = bar.querySelector(".urlbar-background") ?? bar;
    const r = box.getBoundingClientRect();
    if (!r.width || !r.height) {
      return;
    }
    const scale = window.devicePixelRatio;
    const canvas = document.createElementNS("http://www.w3.org/1999/xhtml", "canvas");
    canvas.width = Math.ceil(r.width * scale);
    canvas.height = Math.ceil(r.height * scale);
    const ctx = canvas.getContext("2d");
    ctx.scale(scale, scale);
    ctx.beginPath();
    ctx.roundRect(0, 0, r.width, r.height, RADIUS);
    ctx.clip();
    try {
      ctx.drawWindow(window, r.left, r.top, r.width, r.height, "rgba(0,0,0,0)");
    } catch (e) {
      return; // no picture, no harm: the field just goes at once, as Zen's does
    }
    Object.assign(canvas.style, {
      position: "fixed",
      left: `${r.left}px`,
      top: `${r.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      pointerEvents: "none",
      zIndex: "2147483647",
      borderRadius: `${RADIUS}px`,
    });
    canvas.id = "tranduil-field-leaving";
    document.getElementById("tranduil-field-leaving")?.remove();
    (document.body ?? document.documentElement).appendChild(canvas);
    canvas
      .animate(
        [
          { opacity: 1, transform: "scale(1)" },
          { opacity: 0, transform: "scale(0.97)" },
        ],
        { duration: 140, easing: "ease-out", fill: "forwards" }
      )
      .finished.finally(() => canvas.remove());
  }

  function start() {
    const ui = window.gZenUIManager;
    if (!ui || typeof ui.onUrlbarClose !== "function" || ui._tranduilFieldLeaves) {
      return;
    }
    const close = ui.onUrlbarClose;
    ui.onUrlbarClose = function (...args) {
      try {
        leave();
      } catch (e) {
        console.error("Tranduil field:", e);
      }
      return close.apply(this, args);
    };
    ui._tranduilFieldLeaves = true;
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }

  // A blank tab's field and Ctrl+T's float in the middle, even with the address bar always in sight
  // (App.swift:1315; tranduil-address.js sends Ctrl+L to that bar).
  function openFloating() {
    if (window.TranduilAddress) {
      window.TranduilAddress.openFloating();
    } else {
      document.getElementById("Browser:OpenLocation")?.doCommand();
    }
  }

  // Ctrl+T (and the + row) as Search's launch(): Firefox opens a real blank tab at the end; the field
  // then floats over it as Ctrl+L floats it, centred, so the address loads into that tab
  // (Browser.swift:5919-5971). A tab opened with an address of its own gets no field.
  const openTab = BrowserCommands.openTab.bind(BrowserCommands);
  BrowserCommands.openTab = (options = {}, ...rest) => {
    const before = gBrowser.selectedTab;
    const result = openTab(options, ...rest);
    const tab = gBrowser.selectedTab;
    if (tab !== before && !options?.url) {
      setTimeout(() => {
        if (gBrowser.selectedTab === tab) {
          openFloating();
        }
      }, 0);
    }
    return result;
  };

  // A blank tab keeps its field, as Search's does: the field shows while editing or while the tab is
  // blank (Browser.swift:704), so clicking away from it on a blank tab never leaves nowhere to type
  // (Tom, 19 Dec 2026). Selecting a blank tab puts the cursor in it (Browser.swift:6120). Zen closes
  // its field in a few steps after a blur or a switch, so the field comes back a moment later.
  const LATER = 80;
  let sent = null; // the blank tab an address was just sent from: it is about to load, leave it be
  let sentTimer = 0;

  function isBlank(tab) {
    if (!tab || tab.closing || tab.hasAttribute("busy") || tab.hasAttribute("pending")) {
      return false;
    }
    if (tab.hasAttribute("zen-empty-tab") || tab.hasAttribute("tranduil-blank")) {
      return true;
    }
    try {
      const spec = tab.linkedBrowser?.currentURI?.spec || "";
      return spec === "about:blank" || spec === "about:newtab" || spec === "about:home";
    } catch (e) {
      return false;
    }
  }

  // Something else of the window's own is in use: a menu or panel open, or another text box.
  function busyElsewhere() {
    if (document.querySelector(':is(menupopup, panel)[state="open"]:not(#urlbar *)')) {
      return true;
    }
    const focused = document.activeElement;
    return !!focused && focused !== gURLBar.inputField && !gURLBar.contains(focused) &&
      (focused.localName == "input" || focused.localName == "textarea" || focused.isContentEditable);
  }

  function keepField() {
    const tab = gBrowser.selectedTab;
    if (!isBlank(tab) || tab === sent || !document.hasFocus() || busyElsewhere()) {
      return;
    }
    if (gURLBar.focused && gURLBar.hasAttribute("zen-floating-urlbar")) {
      return;
    }
    openFloating();
  }

  function soon() {
    setTimeout(keepField, LATER);
  }

  // An address sent from the field (Return, or a suggestion picked) loads into the blank tab: it isn't
  // busy yet for a moment, so it is left alone until it is, and given up on after a few seconds.
  function sending(event) {
    if (event.type == "keydown" && (event.key != "Enter" || event.ctrlKey || event.altKey || event.metaKey)) {
      return;
    }
    if (!isBlank(gBrowser.selectedTab)) {
      return;
    }
    sent = gBrowser.selectedTab;
    clearTimeout(sentTimer);
    sentTimer = setTimeout(() => {
      sent = null;
      soon();
    }, 3000);
  }

  // Escape on an empty blank tab takes it away, back to the tab touched last; anything typed is
  // cleared first, by Firefox's own Escape. The only tab open stays (App.swift:2484-2502).
  function escapeBlank(event) {
    if (event.key != "Escape" || event.ctrlKey || event.altKey || event.shiftKey || event.metaKey) {
      return;
    }
    const tab = gBrowser.selectedTab;
    if (!isBlank(tab) || gURLBar.value !== "" || gURLBar.searchMode) {
      return;
    }
    const others = gBrowser.visibleTabs.filter(t => t !== tab && !t.closing);
    if (!others.length) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const back = others.reduce((a, b) => ((b.lastAccessed || 0) > (a.lastAccessed || 0) ? b : a));
    gBrowser.selectedTab = back;
    gBrowser.removeTab(tab, { animate: true });
  }

  function keepOnBlank() {
    gBrowser.tabContainer.addEventListener("TabSelect", soon);
    gBrowser.tabContainer.addEventListener("TabClose", () => {
      if (sent?.closing) {
        sent = null;
      }
    });
    window.addEventListener("focus", soon);
    window.addEventListener("focusout", soon, true);
    window.addEventListener("popuphidden", soon, true);
    window.addEventListener("ZenURLBarClosed", soon);
    gURLBar.inputField.addEventListener("keydown", sending, true);
    gURLBar.inputField.addEventListener("keydown", escapeBlank, true);
    gURLBar.view.panel.addEventListener("click", sending, true);
    soon();
  }

  // Ctrl+Return opens what is typed in a new tab behind, Ctrl+Shift+Return in a new tab in front, as
  // Search's Cmd+Return (App.swift:2550-2556). Firefox has those the other way round once its .com
  // completion is off (browser.urlbar.ctrlCanonizesURLs), so Shift is turned over.
  const turned = new WeakSet();
  const turnShift = event => {
    if (event.key != "Enter" || !event.ctrlKey || event.altKey || turned.has(event)) {
      return;
    }
    event.preventDefault();
    event.stopImmediatePropagation();
    const swapped = new KeyboardEvent("keydown", {
      key: "Enter", code: "Enter", keyCode: 13, ctrlKey: true, shiftKey: !event.shiftKey, bubbles: true, cancelable: true,
    });
    turned.add(swapped);
    gURLBar.handleCommand(swapped);
  };
  // gURLBar is made the first time it is asked for: never before the window has loaded, or it stays
  // empty and the window never finishes starting.
  if (document.readyState === "complete") {
    gURLBar.inputField.addEventListener("keydown", turnShift, true);
  } else {
    window.addEventListener("load", () => gURLBar.inputField.addEventListener("keydown", turnShift, true), { once: true });
  }
  if (document.readyState === "complete") {
    keepOnBlank();
  } else {
    window.addEventListener("load", keepOnBlank, { once: true });
  }
})();
