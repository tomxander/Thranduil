/* Tranduil: Markdown shown as pages (zen/markdown), as Search's: files from this PC, Markdown pages
 * from the web, and in reading mode a page's own Markdown (Reader.swift's `twin`); a file from this
 * PC edited and saved there. Registered once for the app; each window asks.
 *
 * Reading Mode (Ctrl+Shift+R, View › Reading Mode) first asks the page for its own Markdown: if it
 * has some, that is drawn in the page's place in the reading look, and the same command puts the
 * page back. Otherwise Firefox's Reader View opens as before.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

const { TranduilMarkdown: TranduilMarkdownActor } =
  ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-markdown-child.sys.mjs");
TranduilMarkdownActor.register();

/** A .md file from this PC open for editing in the tab in front (Search's markdownTab): the File
 *  menu's Save and Save As…, and View › Edit Markdown, for tranduil-menu.js. */
window.TranduilMarkdown = {
  here: () => TranduilMarkdownActor.state(gBrowser.selectedBrowser),
  ask: what => TranduilMarkdownActor.ask(gBrowser.selectedBrowser, what),
};

// Ctrl+S and Ctrl+Shift+S save it even when the address field has the keys, not the page.
window.addEventListener("keydown", event => {
  if (!event.ctrlKey || event.altKey || event.metaKey || event.code != "KeyS" ||
      event.target?.localName == "browser" || !window.TranduilMarkdown.here()) {
    return;
  }
  event.preventDefault();
  event.stopImmediatePropagation();
  if (!event.repeat) {
    window.TranduilMarkdown.ask(event.shiftKey ? "saveAs" : "save");
  }
}, true);

(() => {
  const asking = new WeakSet();

  async function readingMode() {
    const browser = gBrowser.selectedBrowser;
    let answer = "none";
    if (!asking.has(browser)) {
      asking.add(browser);
      try {
        answer = await browser.browsingContext.currentWindowGlobal.getActor("TranduilMarkdown")
          .sendQuery("Markdown:Twin");
      } catch (e) {
        // A page the actor isn't on, or one that went meanwhile.
      } finally {
        asking.delete(browser);
      }
    } else {
      return;
    }
    if (answer == "drawn" || browser != gBrowser.selectedBrowser) {
      return;
    }
    if (answer == "undo") {
      browser.reload();
      return;
    }
    AboutReaderParent.toggleReaderMode({ target: { documentGlobal: window } });
  }

  window.addEventListener("command", event => {
    if (event.target?.id != "View:ReaderView") {
      return;
    }
    // Leaving Reader View, or a page with no address of its own: Firefox's, as it was.
    const uri = gBrowser.selectedBrowser.currentURI;
    if (!/^https?$/.test(uri?.scheme ?? "")) {
      return;
    }
    event.stopImmediatePropagation();
    readingMode();
  }, true);
})();
