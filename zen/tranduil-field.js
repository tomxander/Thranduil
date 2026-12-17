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
          document.getElementById("Browser:OpenLocation")?.doCommand();
        }
      }, 0);
    }
    return result;
  };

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
})();
