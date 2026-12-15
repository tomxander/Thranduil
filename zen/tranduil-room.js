/* Tranduil: where the page's room starts, for the floating address field.
 *
 * Search centres its address field in the room to the right of the column, not in the whole
 * window (App.swift:1231-1239), and makes it min(560, room − 28) wide (Omnibox.swift:91). CSS
 * can't read the column's live width (it moves with folding, resizing and Zen's compact mode),
 * so this keeps --tr-room-left on the root equal to the left edge of the page's room.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  function start() {
    const box = document.getElementById("tabbrowser-tabbox");
    if (!box) {
      return;
    }
    const root = document.documentElement;
    const update = () => {
      // The room begins where the column ends: the box's left edge, less the card's own gap when
      // the column is away (then the box starts 8 in from the window).
      const left = Math.max(0, Math.round(box.getBoundingClientRect().left));
      const value = `${left < 12 ? 0 : left}px`;
      if (root.style.getPropertyValue("--tr-room-left") !== value) {
        root.style.setProperty("--tr-room-left", value);
      }
    };
    new ResizeObserver(update).observe(box);
    new ResizeObserver(update).observe(root);
    const toolbox = document.getElementById("navigator-toolbox");
    if (toolbox) {
      new ResizeObserver(update).observe(toolbox);
    }
    update();
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", () => {
      const ready = () => (document.getElementById("tabbrowser-tabbox") ? start() : setTimeout(ready, 100));
      ready();
    }, { once: true });
  }
})();
