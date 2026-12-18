/* Tranduil: the small window's own keys (zen/little/tranduil-little.sys.mjs). Only in Zen's Little
 * Window: Ctrl+O keeps it, Escape closes it. Its "Open in" pill says Ctrl+O, as Search's says ⌘O.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { littleKey } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-little.sys.mjs");

  function typing() {
    const el = document.commandDispatcher.focusedElement;
    return !!el && el.localName != "browser" && (el.isContentEditable || /^(input|textarea)$/i.test(el.localName));
  }

  function start() {
    const little = window.gZenLittleWindow;
    if (!little || !document.documentElement.hasAttribute("zen-little-window")) {
      return;
    }
    // Open File keeps its Ctrl+O in the main window only.
    document.getElementById("openFileKb")?.setAttribute("disabled", "true");
    const shortcut = document.getElementById("zen-little-window-open-shortcut");
    if (shortcut) {
      shortcut.value = "Ctrl+O";
      shortcut.hidden = false;
    }
    // After the page has had the key: a page's own Escape (closing its dialog) is the page's.
    window.addEventListener("keydown", event => {
      const action = littleKey({
        key: event.key, ctrlKey: event.ctrlKey, altKey: event.altKey, shiftKey: event.shiftKey,
        metaKey: event.metaKey, defaultPrevented: event.defaultPrevented,
        // Its pages: not Zen's empty tab, kept in every window, nor a peek.
        tabs: gBrowser.tabs.filter(t => !t.hasAttribute("zen-empty-tab") && !t.hasAttribute("zen-glance-tab")).length,
      });
      if (!action || (action == "close" && typing())) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();
      if (action == "keep") {
        little.openInSpace();
      } else {
        window.close();
      }
    });
    window.TranduilLittle = { littleKey };
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
