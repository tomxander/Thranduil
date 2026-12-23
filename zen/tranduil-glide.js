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
  // Where the glide is heading. Mid-glide, a target that moves by a few pixels (rows around a new
  // tab settling) is left until the glide ends: each new target restarts a CSS transition at full
  // length, and a target nudged every frame made the glide crawl. A real move still retargets.
  const NUDGE = 4;
  let heading = null;
  let settleTimer = 0;
  // A new tab is opened, then selected: the follow that opening starts must not jump the
  // highlight to it in the frame the selection's glide begins (Side.swift:605, 2556-2591).
  let glidePending = false;

  const reducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  function rowFor(tab) {
    // A pin across the top is a square that is its own live fill (TabBar.swift:1101-1105).
    const square = tab?.pinned && !Services.prefs.getBoolPref("zen.tabs.vertical", true);
    if (!tab || tab.hidden || tab.hasAttribute("zen-essential") || tab.closing || square) {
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

  /* The row's fill where it will sit: a new tile or row scales in on its stack (tranduil-look.css,
     tr-tile-in / tr-row-in), and its scaled box moving each frame would retarget the glide every
     frame, slowing it to a crawl. The scale is undone about its origin. */
  function settledRect(tab, bg) {
    const r = bg.getBoundingClientRect();
    const stack = tab.querySelector(".tab-stack");
    const scale = stack ? parseFloat(getComputedStyle(stack).scale) : NaN;
    if (!stack || !Number.isFinite(scale) || scale <= 0 || Math.abs(scale - 1) < 0.001) {
      return r;
    }
    const t = tab.getBoundingClientRect();
    const [ox, oy] = getComputedStyle(stack).transformOrigin.split(" ").map(parseFloat);
    // The stack fills the tab, so its origin sits at the tab's corner plus the origin offset.
    const x = t.left + ox;
    const y = t.top + oy;
    const left = x + (r.left - x) / scale;
    const top = y + (r.top - y) / scale;
    return { left, top, width: r.width / scale, height: r.height / scale, bottom: top + r.height / scale };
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
    const r = settledRect(gBrowser.selectedTab, row.bg);
    const c = row.space.getBoundingClientRect();
    const top = r.top - c.top;
    const left = r.left - c.left;
    const now = performance.now();
    if (animate && !moved && !reducedMotion() && !document.documentElement.hasAttribute("tranduil-starting") && glide.style.opacity === "1") {
      glidingUntil = now + GLIDE_MS;
    } else if (moved) {
      glidingUntil = 0;
    }
    // Rows moving mid-glide retarget it rather than cutting it short.
    glide.toggleAttribute("gliding", now < glidingUntil);
    glide.style.width = `${r.width}px`;
    glide.style.height = `${r.height}px`;
    const gliding = now < glidingUntil;
    const nudged = gliding && !animate && heading &&
      Math.abs(heading.left - left) < NUDGE && Math.abs(heading.top - top) < NUDGE;
    if (nudged) {
      // Put it exactly in place once the glide has landed.
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => place(false), glidingUntil - now + 16);
    } else {
      heading = { left, top };
      glide.style.transform = `translate(${left}px, ${top}px)`;
    }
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
      if (!glidePending) {
        place(false);
      }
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
      glidePending = true;
      requestAnimationFrame(() => {
        glidePending = false;
        place(true);
      });
    });
    for (const type of ["TabOpen", "TabClose", "TabMove", "TabPinned", "TabUnpinned", "TabShow", "TabHide"]) {
      tabs.addEventListener(type, follow);
    }
    for (const type of ["transitionrun", "transitionend"]) {
      // The highlight's own glide is a transform too: following it would retarget the glide every
      // frame, and a new tile's target moves by fractions of a pixel as it scales in.
      tabs.addEventListener(type, e => e.target !== glide && MOVING.has(e.propertyName) && follow());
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
