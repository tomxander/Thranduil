/* Tranduil: Hide Elements in the window (Search's Browser: toggleHiding, undoHiding, peek,
 * restore, reveil; Browser.swift:1004-1110 and 9721-9770; the hint, App.swift:1174-1176; the
 * Hidden on This Site panel, Hidden.swift). Ctrl+Shift+H points at things to hide; Ctrl+Shift+U
 * lists what is hidden on this site. The keys are in tranduil-keys.js, what is kept in
 * tranduil-veil.sys.mjs, the pointing in the page (tranduil-veil-page.sys.mjs).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */
"use strict";

(() => {
  const { TranduilVeil, veilTarget, reshaped } = ChromeUtils.importESModule("chrome://browser/content/zen-styles/tranduil-veil.sys.mjs");
  TranduilVeil.register();

  const HINT = "Click anything to hide it   Alt-click all like it   ↑↓ wider, narrower   Ctrl+Z undo   Esc done";
  // Said when the page keeps what you picked on screen whatever its stylesheet says.
  const KEPT_ON_SCREEN = "The page keeps that on screen — try ↑ for what's around it";

  let veiling = false;
  let picking = null; // the browser doing the picking
  let reviewing = false;
  let hint = null;
  let panel = null;
  let panelSpot = null; // where the panel was dragged to in this window, while it is open

  const announce = text => window.TranduilDuskUI?.announce(text);
  const isPrivate = browser => !!browser?.browsingContext?.usePrivateBrowsing;
  const hereHost = () => TranduilVeil.host(gBrowser.selectedBrowser.currentURI);
  const hereVeils = () => TranduilVeil.veils(hereHost());
  const html = (tag, props = {}, ...kids) => {
    const el = document.createElementNS("http://www.w3.org/1999/xhtml", tag);
    for (const [k, v] of Object.entries(props)) {
      if (k.startsWith("on")) {
        el.addEventListener(k.slice(2), v);
      } else if (v != null && v !== false) {
        el.setAttribute(k, v === true ? "" : v);
      }
    }
    el.append(...kids.flat().filter(k => k != null));
    return el;
  };

  // The page area, in window coordinates: the hint and the panel float over it.
  function pageBox() {
    return gBrowser.selectedBrowser.getBoundingClientRect();
  }

  /* ---------- pointing ---------- */

  function showHint(on) {
    if (on && !hint) {
      hint = html("div", { id: "tranduil-veil-hint" }, HINT);
      document.documentElement.append(hint);
    }
    if (!hint) {
      return;
    }
    if (on) {
      const box = pageBox();
      hint.style.left = `${box.left + box.width / 2}px`;
      hint.style.bottom = `${window.innerHeight - box.bottom + 30}px`;
      hint.removeAttribute("leaving");
      hint.setAttribute("shown", "");
    } else {
      hint.setAttribute("leaving", "");
      hint.removeAttribute("shown");
    }
  }

  function toggleHiding() {
    if (veiling) {
      return stopHiding();
    }
    const browser = gBrowser.selectedBrowser;
    const actor = TranduilVeil.actor(browser);
    if (!actor) {
      return;
    }
    setReviewing(false);
    veiling = true;
    picking = browser;
    actor.sendAsyncMessage("Veil:On", { shapes: Services.prefs.getBoolPref("tranduil.hiding.shapes", false) });
    // The keyboard to the page, for ↑ and ↓: left in the address field or the column, they
    // would never reach it.
    browser.focus();
    showHint(true);
  }

  function stopHiding() {
    veiling = false;
    if (picking) {
      TranduilVeil.actor(picking)?.sendAsyncMessage("Veil:Off");
    }
    picking = null;
    showHint(false);
  }

  /** Ctrl+Z while pointing: the last thing you took off comes back. */
  function undoHiding() {
    const browser = gBrowser.selectedBrowser;
    if (isPrivate(browser)) {
      const list = TranduilVeil.passing.get(browser) ?? [];
      if (!list.length) {
        return;
      }
      list.pop();
      TranduilVeil.apply(browser);
      announce("It's back");
      return;
    }
    const host = hereHost();
    const back = host && TranduilVeil.undo(host);
    if (!back) {
      return;
    }
    TranduilVeil.reveil(host);
    announce(`${back.label} is back`);
    renderPanel();
  }

  async function stillShows(browser, veil) {
    try {
      return await TranduilVeil.actor(browser)?.sendQuery("Veil:StillShows", { selector: veilTarget(veil) });
    } catch (e) {
      return false;
    }
  }

  // What the page said: a pick, a move, trouble, or that its pointing ended (Veil.Relay).
  async function said(browser, data) {
    if (data.off) {
      if (picking === browser) {
        veiling = false;
        picking = null;
        showHint(false);
      }
      return;
    }
    if (data.trouble) {
      announce(`Couldn't hide that — ${data.trouble}`);
      return;
    }
    if (typeof data.selector != "string" || !data.selector) {
      return;
    }
    const host = TranduilVeil.host(browser.currentURI);
    if (!host) {
      return;
    }
    const num = v => (typeof v == "number" && isFinite(v) ? v : null);
    const shape = data.shape && typeof data.shape == "object"
      ? Object.fromEntries(["width", "height", "dx", "dy"].map(k => [k, num(data.shape[k])]).filter(([, v]) => v != null))
      : null;
    const veil = {
      selector: data.selector,
      label: String(data.label || data.selector),
      note: String(data.note ?? ""),
      date: new Date().toISOString(),
      print: data.print ? String(data.print) : null,
      family: data.family ? String(data.family) : null,
    };
    if (shape) {
      veil.shape = shape;
      const done = shape.width != null || shape.height != null ? "Resized" : "Moved";
      if (isPrivate(browser)) {
        const list = reshaped(veil, TranduilVeil.passing.get(browser) ?? []);
        if (!list) {
          return;
        }
        TranduilVeil.passing.set(browser, list);
        TranduilVeil.apply(browser);
        announce(`${done} on this page only. Ctrl+Z puts it back`);
        return;
      }
      TranduilVeil.shape(veil, host);
      TranduilVeil.reveil(host);
      announce(`${done}, kept for this site. Ctrl+Z puts it back`);
      return;
    }
    // A private tab writes nothing down, hidden.json included: taken off this page only.
    if (isPrivate(browser)) {
      const list = TranduilVeil.passing.get(browser) ?? [];
      list.push(veil);
      TranduilVeil.passing.set(browser, list);
      TranduilVeil.apply(browser);
      if (!(await stillShows(browser, veil))) {
        announce("Hidden on this page — Ctrl+Z puts it back");
        return;
      }
      TranduilVeil.passing.set(browser, list.filter(v => v.selector != veil.selector));
      TranduilVeil.apply(browser);
      announce(KEPT_ON_SCREEN);
      return;
    }
    TranduilVeil.hide(veil, host);
    TranduilVeil.reveil(host);
    // Said once the page shows it gone, not before: one the page keeps on screen is neither kept
    // nor listed.
    if (!(await stillShows(browser, veil))) {
      announce("Hidden — Ctrl+Z puts it back");
      renderPanel();
      return;
    }
    const kept = TranduilVeil.veils(host).find(v => v.selector == veil.selector);
    if (kept) {
      TranduilVeil.restore(kept, host);
    }
    TranduilVeil.reveil(host);
    announce(KEPT_ON_SCREEN);
  }

  /* ---------- the list of what is hidden here ---------- */

  function peek(veil) {
    const host = hereHost();
    TranduilVeil.actor(gBrowser.selectedBrowser)?.sendAsyncMessage("Veil:Peek", {
      css: TranduilVeil.css(host, veil.selector) + TranduilVeil.passingCss(gBrowser.selectedBrowser),
      sel: veilTarget(veil),
    });
  }

  function stopPeeking() {
    const browser = gBrowser.selectedBrowser;
    TranduilVeil.actor(browser)?.sendAsyncMessage("Veil:Unpeek", {
      css: TranduilVeil.css(TranduilVeil.host(browser.currentURI)) + TranduilVeil.passingCss(browser),
    });
  }

  function restore(veil) {
    const host = hereHost();
    if (!host) {
      return;
    }
    TranduilVeil.restore(veil, host);
    TranduilVeil.reveil(host);
    renderPanel();
  }

  function restoreAll() {
    const host = hereHost();
    if (!host) {
      return;
    }
    TranduilVeil.restoreAll(host);
    TranduilVeil.reveil(host);
    setReviewing(false);
    announce("Everything is back");
  }

  /** The top left when more of what was hidden here sat on the right of the page, so the panel
   *  isn't over the very thing a row brings back; else the top right (HiddenPanel.leading). */
  function leading(veils) {
    const sides = veils.map(v => (v.note ?? "").split(" ").pop());
    return sides.filter(s => s == "right").length > sides.filter(s => s == "left").length;
  }

  function setReviewing(on) {
    if (reviewing == on) {
      return;
    }
    reviewing = on;
    if (on) {
      panelSpot = { leading: leading(hereVeils()), x: 0, y: 0 };
      renderPanel();
    } else {
      stopPeeking();
      panel?.remove();
      panel = null;
      panelSpot = null;
    }
  }

  function renderPanel() {
    if (!reviewing) {
      return;
    }
    const veils = hereVeils();
    const rows = veils.flatMap((veil, i) => [
      i > 0 ? html("div", { class: "tr-rule" }) : null,
      html("div", { class: "tr-hidden-row", onmouseenter: () => peek(veil) },
        html("div", { class: "tr-hidden-text" },
          html("div", { class: "tr-hidden-label" }, veil.label),
          veil.note ? html("div", { class: "tr-hidden-note" }, veil.note) : null),
        html("button", { class: "tr-quick", onclick: () => restore(veil) }, "Restore")),
    ]);
    const body = veils.length
      ? html("div", { class: "tr-hidden-list" },
          html("div", { class: "tr-caption" }, "Hidden on this site — rest on a line to see it"),
          html("div", { class: "tr-hidden-scroll" }, html("div", { class: "tr-card" }, rows)))
      : html("div", { class: "tr-card" }, html("div", { class: "tr-nothing" }, "Nothing is hidden here."));
    const fresh = html("div", { id: "tranduil-hidden-panel", role: "dialog", "aria-label": "Hidden on this site", onmouseleave: () => stopPeeking() },
      html("div", { class: "tr-plate-head" },
        html("div", { class: "tr-plate-title" }, hereHost() ?? "This page"),
        html("button", { class: "tr-door", title: "Done   Esc", "aria-label": "Done", onclick: () => setReviewing(false) })),
      html("div", { class: "tr-plate-body" }, body),
      html("div", { class: "tr-plate-foot" },
        html("button", { class: "tr-pill filled", title: "Hide Something   Ctrl+Shift+H", onclick: () => toggleHiding() }, "Hide something…"),
        veils.length ? html("button", { class: "tr-pill", onclick: () => restoreAll() }, "Restore all") : null));
    // A drag anywhere on it moves it, kept inside the page area (HiddenPanelPlace).
    fresh.addEventListener("mousedown", event => {
      if (event.button != 0 || event.target.closest("button")) {
        return;
      }
      const start = { x: event.screenX, y: event.screenY, ox: panelSpot.x, oy: panelSpot.y };
      const move = e => {
        panelSpot.x = start.ox + e.screenX - start.x;
        panelSpot.y = start.oy + e.screenY - start.y;
        place(fresh);
      };
      const up = () => {
        window.removeEventListener("mousemove", move, true);
        window.removeEventListener("mouseup", up, true);
      };
      window.addEventListener("mousemove", move, true);
      window.addEventListener("mouseup", up, true);
    });
    if (panel) {
      panel.replaceWith(fresh);
    } else {
      document.documentElement.append(fresh);
    }
    panel = fresh;
    place(panel);
  }

  function place(el) {
    const box = pageBox();
    const width = 380;
    const margin = 14;
    const across = Math.max(0, box.width - width - 2 * margin);
    const x = panelSpot.leading ? Math.min(Math.max(panelSpot.x, 0), across) : Math.min(Math.max(panelSpot.x, -across), 0);
    const y = Math.min(Math.max(panelSpot.y, -8), Math.max(0, box.height - 8 - 60));
    panelSpot.x = x;
    panelSpot.y = y;
    el.style.top = `${box.top + 8 + y}px`;
    el.style.left = panelSpot.leading ? `${box.left + margin + x}px` : `${box.right - margin - width + x}px`;
  }

  /* ---------- keys and the page going away ---------- */

  // Esc and Ctrl+Z reach the window before the page does.
  window.addEventListener("keydown", event => {
    if (event.key == "Escape" && (veiling || reviewing)) {
      if (veiling) {
        stopHiding();
      } else {
        setReviewing(false);
      }
    } else if (veiling && event.ctrlKey && !event.shiftKey && !event.altKey && event.key.toLowerCase() == "z") {
      undoHiding();
    } else {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
  }, true);

  // What a page in one of this window's tabs said (TranduilVeilParent).
  const heard = (browser, topic, data) => {
    if (!browser || !gBrowser.getTabForBrowser(browser)) {
      return;
    }
    try {
      said(browser, JSON.parse(data));
    } catch (e) {}
  };
  Services.obs.addObserver(heard, "tranduil-veil-said");
  window.addEventListener("unload", () => Services.obs.removeObserver(heard, "tranduil-veil-said"), { once: true });

  // The tabs are there only once the window has loaded.
  function start() {
    gBrowser.addTabsProgressListener({
      onLocationChange(browser, webProgress, request, location, flags) {
        if (!webProgress.isTopLevel || flags & Ci.nsIWebProgressListener.LOCATION_CHANGE_SAME_DOCUMENT) {
          return;
        }
        // A new document has a picker of its own, asleep: pointing ends with the page it was in.
        if (picking === browser) {
          stopHiding();
        }
        if (reviewing && browser === gBrowser.selectedBrowser) {
          renderPanel();
        }
      },
    });
    gBrowser.tabContainer.addEventListener("TabSelect", () => {
      if (reviewing) {
        renderPanel();
      }
    });
  }
  if (document.readyState === "complete") {
    start();
  } else {
    window.addEventListener("load", start, { once: true });
  }

  window.TranduilVeilUI = {
    toggleHiding,
    stopHiding,
    undoHiding,
    review: () => setReviewing(!reviewing),
    said,
    get veiling() {
      return veiling;
    },
    get reviewing() {
      return reviewing;
    },
  };
})();
