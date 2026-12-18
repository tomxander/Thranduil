/* Tranduil: Markdown shown as pages (zen/markdown), as Search's: files from this PC, Markdown pages
 * from the web, and in reading mode a page's own Markdown (Reader.swift's `twin`). Registered once
 * for the app; each window asks.
 *
 * Reading Mode (Ctrl+Shift+R, View › Reading Mode) first asks the page for its own Markdown: if it
 * has some, that is drawn in the page's place in the reading look, and the same command puts the
 * page back. Otherwise Firefox's Reader View opens as before.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-markdown-child.sys.mjs").TranduilMarkdown.register();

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
