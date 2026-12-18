/* Tranduil's welcome, as Search's (Welcome.swift): Welcome · Bring things over · Two ways to hold
 * it (with Set Up Like Arc) · Links from other apps. Every page can be skipped; nothing here is
 * needed to start. Search's iCloud, Handoff and newsletter pages have nothing to stand for here.
 * Leaving it sets tranduil.welcomed, which takes it down (tranduil-welcome.js).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, {
  MigrationUtils: "moz-src:///browser/components/migration/MigrationUtils.sys.mjs",
  ShellService: "moz-src:///browser/components/shell/ShellService.sys.mjs",
});
const { LikeArc, readState } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-arc-prefs.sys.mjs");

const PAGES = 4;
const $ = id => document.getElementById(id);
const chrome = () => window.browsingContext.topChromeWindow;
let page = 0;
let arcSaid = null;

function isDefault() {
  try {
    return lazy.ShellService.isDefaultBrowser(false, false);
  } catch (e) {
    return false;
  }
}

function show(next) {
  const forward = next > page;
  page = Math.max(0, Math.min(PAGES - 1, next));
  for (const section of document.querySelectorAll(".page")) {
    const here = Number(section.dataset.page) == page;
    section.hidden = !here;
    section.classList.toggle("back", here && !forward);
  }
  $("dots").replaceChildren(...Array.from({ length: PAGES }, (_, i) => {
    const dot = document.createElement("i");
    dot.toggleAttribute("on", i == page);
    return dot;
  }));
  $("back").hidden = page == 0;
  $("skip").hidden = page == PAGES - 1;
  $("next").textContent = page < PAGES - 1 ? "Continue" : "Start browsing";
  draw();
}

function draw() {
  const layout = readState().layout;
  $("way-side").toggleAttribute("chosen", layout != "top");
  $("way-top").toggleAttribute("chosen", layout == "top");
  // Coming from Arc?: Undo while it's still as Set Up left it; "Set up like Arc" if it already is.
  const arc = $("arc");
  arc.disabled = false;
  arc.className = "big";
  if (arcSaid && LikeArc.undoable) {
    arc.textContent = "Undo";
  } else if (LikeArc.set) {
    // Already Arc's way: said, not offered.
    arc.textContent = arcSaid ? "" : "Set up like Arc";
    arc.className = "done";
    arc.disabled = true;
  } else {
    arc.textContent = "Set Up Like Arc";
  }
  $("arc-line").textContent = arcSaid
    ?? "Tabs on the left, spaces, Shift-click to peek, the video that floats on its own, and tabs that close after 12 hours.";
  const yes = isDefault();
  $("default").hidden = yes;
  if (yes) {
    $("default-said").textContent = "✓  Tranduil is the default browser";
  }
}

function finish() {
  Services.prefs.setBoolPref("tranduil.welcomed", true);
}

function start() {
  $("next").addEventListener("click", () => (page < PAGES - 1 ? show(page + 1) : finish()));
  $("back").addEventListener("click", () => show(page - 1));
  $("skip").addEventListener("click", finish);
  $("bring").addEventListener("click", () => {
    lazy.MigrationUtils.showMigrationWizard(chrome(), {
      entrypoint: lazy.MigrationUtils.MIGRATION_ENTRYPOINTS.NEWTAB,
    });
  });
  for (const way of document.querySelectorAll(".way")) {
    way.addEventListener("click", () => {
      const left = way.dataset.layout != "top";
      Services.prefs.setBoolPref("zen.tabs.vertical", left);
      if (left) {
        Services.prefs.setBoolPref("zen.tabs.vertical.right-side", false);
        Services.prefs.setBoolPref("zen.view.sidebar-expanded", true);
      }
      draw();
    });
  }
  $("arc").addEventListener("click", () => {
    if (arcSaid && LikeArc.undoable) {
      LikeArc.undo();
      arcSaid = null;
    } else {
      arcSaid = LikeArc.setUp();
    }
    draw();
  });
  $("default").addEventListener("click", () => {
    try {
      lazy.ShellService.setDefaultBrowser(false);
    } catch (e) {
      console.error("Welcome: couldn't ask to be the default", e);
    }
    $("default-said").textContent = "Windows asks in its own window";
    setTimeout(draw, 3000);
  });
  window.addEventListener("focus", draw);
  // Return is Continue, as Search's default action.
  window.addEventListener("keydown", event => {
    if (event.key == "Enter" && !event.target.closest?.("button:not(#next)")) {
      event.preventDefault();
      $("next").click();
    }
  });
  show(0);
  $("next").focus();
}

start();
