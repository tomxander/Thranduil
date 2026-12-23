/* Tranduil: a window opens with its rows in place.
 *
 * Search draws its first frame from the saved row (Browser.swift:4550, restoreSession). Zen shows the
 * window first, then moves the rows into the space, brings the saved ones in and picks a tab, each step
 * in sight. The rows stay hidden (tranduil-look.css) until that is over. Never for long: if Zen's start
 * fails, they show anyway. */
"use strict";

(() => {
  const LONGEST = 3000;
  const root = document.documentElement;
  root.setAttribute("tranduil-starting", "");

  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));

  async function settled() {
    await window.gZenWorkspaces?.promiseInitialized;
    // The rows' own code answers a tab opened or picked in the frames after it.
    await frame();
    await frame();
  }

  function start() {
    Promise.race([settled(), new Promise(resolve => setTimeout(resolve, LONGEST))])
      .catch(console.error)
      .finally(() => {
        for (const tab of gBrowser.tabs) {
          tab.removeAttribute("tranduil-new");
        }
        root.removeAttribute("tranduil-starting");
      });
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }
})();
