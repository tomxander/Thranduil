/* Tranduil: Search's gliding highlight for the selected tab row.
 *
 * In Search the live row's fill is one shape that glides from row to row when the selected tab
 * changes (Side.swift:605, `.animation(Motion.glide, value: browser.activeID)`); Zen draws each
 * row's fill on its own. This keeps one highlight per window, behind the rows of the space the
 * selected tab is in, and moves it on Search's glide spring (--tr-glide, from scripts/zmotion.py).
 * While rows themselves move (opening, closing, a drag, scrolling) it follows them frame by frame
 * without a spring of its own. Pinned squares keep their own fill, so it hides for those.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const FOLLOW_MS = 600; // long enough to cover the settle spring (390 ms) moving rows
  const GLIDE_MS = 460; // Search's glide spring, settled (--tr-glide-duration)
  // Only these move rows; a fill or colour fading (as on every selection) doesn't.
  const MOVING = new Set(["grid-template-rows", "padding-block-start", "padding-block-end", "transform",
                          "margin-top", "margin-bottom", "height", "min-height", "max-height"]);

  let glide = null; // the highlight element
  let container = null; // the zen-workspace it sits in
  let followUntil = 0;
  let following = false;
  let glidingUntil = 0;

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rowFor(tab) {
    if (!tab || tab.hidden || tab.hasAttribute("zen-essential") || tab.closing) {
      return null;
    }
    const bg = tab.querySelector(".tab-background");
    const space = tab.closest("zen-workspace");
    return bg && space ? { bg, space } : null;
  }

  function ensureIn(space) {
    if (!glide) {
      glide = document.createXULElement("box");
      glide.id = "tranduil-glide";
      glide.setAttribute("aria-hidden", "true");
    }
    if (container !== space) {
      container = space;
      space.prepend(glide);
      return true; // a new space: no glide from where it was
    }
    return false;
  }

  function visibleIn(bg, space) {
    const scroller = bg.closest("arrowscrollbox, .zen-workspace-normal-tabs-section") || space;
    const r = bg.getBoundingClientRect();
    const s = scroller.getBoundingClientRect();
    return r.height > 0 && r.bottom > s.top + 1 && r.top < s.bottom - 1;
  }

  /* Puts the highlight on the selected row; `animate` glides it there. */
  function place(animate) {
    const row = rowFor(gBrowser.selectedTab);
    document.documentElement.toggleAttribute("tranduil-glide", !!row);
    if (!row) {
      if (glide) {
        glide.style.opacity = "0";
      }
      return;
    }
    const moved = ensureIn(row.space);
    const r = row.bg.getBoundingClientRect();
    const c = row.space.getBoundingClientRect();
    const top = r.top - c.top;
    const left = r.left - c.left;
    const now = performance.now();
    if (animate && !moved && !reducedMotion() && glide.style.opacity === "1") {
      glidingUntil = now + GLIDE_MS;
    } else if (moved) {
      glidingUntil = 0;
    }
    // Rows moving mid-glide retarget it rather than cutting it short.
    glide.toggleAttribute("gliding", now < glidingUntil);
    glide.style.width = `${r.width}px`;
    glide.style.height = `${r.height}px`;
    glide.style.transform = `translate(${left}px, ${top}px)`;
    glide.style.opacity = visibleIn(row.bg, row.space) ? "1" : "0";
  }

  /* Rows are moving on their own springs: keep the highlight on them, frame by frame. */
  function follow() {
    followUntil = performance.now() + FOLLOW_MS;
    if (following) {
      return;
    }
    following = true;
    const step = () => {
      place(false);
      if (performance.now() < followUntil) {
        requestAnimationFrame(step);
      } else {
        following = false;
      }
    };
    requestAnimationFrame(step);
  }

  function start() {
    const tabs = gBrowser.tabContainer;
    tabs.addEventListener("TabSelect", () => {
      followUntil = 0; // a glide wins over following
      requestAnimationFrame(() => place(true));
    });
    for (const type of ["TabOpen", "TabClose", "TabMove", "TabPinned", "TabUnpinned", "TabShow", "TabHide"]) {
      tabs.addEventListener(type, follow);
    }
    for (const type of ["transitionrun", "transitionend"]) {
      tabs.addEventListener(type, e => MOVING.has(e.propertyName) && follow());
    }
    tabs.addEventListener("scroll", follow, true);
    window.addEventListener("resize", follow);
    window.addEventListener("ZenWorkspacesChanged", follow);
    window.matchMedia("(prefers-reduced-motion: reduce)").addEventListener("change", () => place(false));
    place(false);
  }

  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", () => {
      // gBrowser and Zen's spaces are ready after the delayed startup.
      const ready = () => (window.gBrowser?.selectedTab && window.gZenWorkspaces ? start() : setTimeout(ready, 100));
      ready();
    }, { once: true });
  }
})();
