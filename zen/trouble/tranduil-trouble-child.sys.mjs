/* Tranduil: the page side of what a page says when it doesn't load (tranduil-trouble.sys.mjs).
 * Firefox's network error page is left loaded underneath, its body hidden, and Tranduil's drawn beside
 * it, as Search's Trouble (Trouble.swift): the brand, the two-tone heading, the sentence, Try again,
 * and Go back when there is a page to go back to. A failed lookup is tried again on its own. Over
 * Firefox's certificate warning, Search's question: the site can't prove who it is, Go Back or
 * Continue Anyway (a temporary exception, gone when Tranduil quits); this PC's own addresses are let
 * through without asking (Dialogs.untrusted).
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { kindOf, wording, siteLabel, mayRetry, delay, artSvg, certWording, loopback } from "chrome://browser/content/zen-styles/tranduil-trouble.sys.mjs";

// The tries each tab's failed page has had: one map for the page's process, by tab and address.
const tries = new Map();

const SHEET = `
:root { color-scheme: light dark; }
body { display: none !important; }
html { background: light-dark(#ffffff, #1c1c1c) !important; }
#tranduil-trouble {
  --ink: light-dark(#171717, #ededed);
  --muted: light-dark(rgba(0, 0, 0, 0.4241), rgba(255, 255, 255, 0.5459));
  --ground: light-dark(#ffffff, #1c1c1c);
  --hairline: light-dark(rgba(0, 0, 0, 0.08), rgba(255, 255, 255, 0.08));
  --hover: light-dark(rgba(0, 0, 0, 0.0419), rgba(255, 255, 255, 0.0595));
  box-sizing: border-box;
  min-height: 100vh;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 36px;
  font: 14.5px/1.45 "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
  color: var(--ink);
  background: var(--ground);
}
#tranduil-trouble .row { display: flex; align-items: center; gap: 0; max-width: 460px; width: 100%; }
#tranduil-trouble .column { max-width: 460px; width: 100%; }
#tranduil-trouble .art { display: none; color: var(--ink); flex: none; width: clamp(210px, 27vw, 310px); aspect-ratio: 320 / 248; }
#tranduil-trouble .brand { display: flex; align-items: center; gap: 7px; margin-bottom: 28px; font-size: 12.5px; font-weight: 500; }
#tranduil-trouble .brand img { height: 15px; width: 15px; }
#tranduil-trouble h1 { margin: 0; font-size: 28px; font-weight: 500; line-height: 1.25; }
#tranduil-trouble h1 .lead { color: var(--muted); display: block; }
#tranduil-trouble p { margin: 16px 0 0; color: var(--muted); }
#tranduil-trouble code { font: 500 13.5px "Cascadia Mono", Consolas, monospace; color: var(--ink); }
#tranduil-trouble .actions { display: flex; gap: 10px; margin-top: 28px; }
#tranduil-trouble button {
  display: inline-flex; align-items: center; gap: 7px;
  padding: 9.5px 16px; border-radius: 999px;
  font: 500 13px "Segoe UI Variable Text", "Segoe UI", system-ui, sans-serif;
  border: 1px solid var(--hairline); background: var(--ground); color: var(--ink);
  cursor: pointer; transition: background-color 140ms ease-out, scale 140ms ease-out;
}
#tranduil-trouble button:hover { background: var(--hover); }
#tranduil-trouble button:active { scale: 0.97; opacity: 0.9; }
#tranduil-trouble button.filled { background: var(--ink); color: var(--ground); border-color: transparent; }
#tranduil-trouble button.filled:hover { background: color-mix(in srgb, var(--ink) 85%, transparent); }
#tranduil-trouble button .glyph { width: 10.5px; height: 10.5px; background: currentColor; }
#tranduil-trouble button.again .glyph { mask: url("chrome://global/skin/icons/reload.svg") center / contain no-repeat; }
#tranduil-trouble button.back .glyph { mask: url("chrome://global/skin/icons/arrow-left.svg") center / contain no-repeat; }
/* Wide: the drawing beside the words, 44 apart, the words 440 (Trouble.swift:20-37). */
@media (min-width: 740px) and (min-height: 420px) {
  #tranduil-trouble { padding: 36px 40px; }
  #tranduil-trouble h1 { font-size: 34px; }
  #tranduil-trouble .row { gap: 44px; max-width: calc(440px + 44px + clamp(210px, 27vw, 310px)); }
  #tranduil-trouble .column { max-width: none; flex: 1; }
  #tranduil-trouble .art { display: block; }
}
@media (max-height: 359px) {
  #tranduil-trouble { padding: 22px 26px; font-size: 12.5px; }
  #tranduil-trouble h1 { font-size: 21px; }
  #tranduil-trouble .brand { margin-bottom: 14px; }
  #tranduil-trouble p { margin-top: 8px; }
  #tranduil-trouble .actions { margin-top: 16px; }
}
@media (prefers-reduced-motion: reduce) { #tranduil-trouble button { transition: none; } }
`;

export class TranduilTroubleChild extends JSWindowActorChild {
  handleEvent(event) {
    if (event.type == "DOMContentLoaded") {
      this.draw();
    }
  }

  draw() {
    const doc = this.document;
    const win = this.contentWindow;
    if (!doc?.documentElement || doc.getElementById("tranduil-trouble")) {
      return;
    }
    const query = new URLSearchParams(doc.documentURI.split("?")[1] ?? "");
    const url = query.get("u") ?? "";
    if (doc.documentURI.startsWith("about:certerror")) {
      return this.drawCertificate(doc, win, query, url);
    }
    let kind = kindOf(query.get("e"));
    const key = `${this.browsingContext.id} ${url}`;
    let wait = null;
    if (kind == "notFound" && mayRetry(url)) {
      wait = delay(tries.get(key) ?? 0);
      if (wait != null) {
        kind = "retrying";
      }
    }
    try {
      win.windowUtils.loadSheetUsingURIString("data:text/css," + encodeURIComponent(SHEET), win.windowUtils.AUTHOR_SHEET);
    } catch (e) {
      return;
    }
    const words = wording(kind, siteLabel(url));
    const el = (tag, cls, text) => {
      const node = doc.createElement(tag);
      if (cls) {
        node.className = cls;
      }
      if (text != null) {
        node.textContent = text;
      }
      return node;
    };
    const root = el("div");
    root.id = "tranduil-trouble";
    const column = el("div", "column");
    const brand = el("div", "brand");
    const logo = el("img");
    logo.src = "chrome://branding/content/about-logo.png";
    logo.alt = "";
    brand.append(logo, el("span", null, "Tranduil"));
    const h1 = el("h1");
    h1.append(el("span", "lead", words.lead), el("span", "tail", words.tail));
    const p = el("p");
    for (const part of words.detail) {
      p.append(part.code ? el("code", null, part.text) : doc.createTextNode(part.text));
    }
    const actions = el("div", "actions");
    const button = (cls, label, run) => {
      const b = el("button", cls);
      b.type = "button";
      b.append(el("span", "glyph"), el("span", null, label));
      b.addEventListener("click", run);
      return b;
    };
    actions.append(button("again filled", "Try again", () => win.location.reload()));
    if (win.history.length > 1) {
      actions.append(button("back", "Go back", () => win.history.back()));
    }
    column.append(brand, h1, p, actions);
    const row = el("div", "row");
    row.append(column);
    try {
      const art = new win.DOMParser().parseFromString(artSvg(), "image/svg+xml").documentElement;
      row.append(doc.importNode(art, true));
    } catch (e) {
      // The words stand on their own.
    }
    root.append(row);
    // Beside the page's body, not in it: Firefox draws its error page into the body after it
    // loads, which took anything put there with it. The body is hidden; this stays.
    doc.documentElement.append(root);
    doc.title = `${words.lead} ${words.tail}`.trim();

    if (wait == null) {
      return;
    }
    // Asked for again while the tab is on screen; a tab out of sight waits until it is looked at;
    // the network coming back tries at once.
    let timer = 0;
    const again = () => {
      if (tries.size > 200) {
        tries.clear();
      }
      tries.set(key, (tries.get(key) ?? 0) + 1);
      win.location.reload();
    };
    const arm = () => {
      if (doc.visibilityState == "visible" && !timer) {
        timer = win.setTimeout(again, wait);
      }
    };
    doc.addEventListener("visibilitychange", arm);
    win.addEventListener("online", again, { once: true });
    arm();
  }
}

/** The certificate question drawn into the error page (Search's alert, as a page). */
TranduilTroubleChild.prototype.drawCertificate = function (doc, win, query, url) {
  let host = "";
  try {
    host = new URL(url).hostname;
  } catch (e) {
    return;
  }
  const top = this.browsingContext.parent == null;
  let overridable = false;
  try {
    overridable = !!doc.getFailedCertSecurityInfo().errorIsOverridable;
  } catch (e) {}
  // Firefox's own rule: never for a site that asked to only ever be reached securely, or in a frame.
  const canContinue = top && overridable && query.get("s") != "badStsCert";
  const proceed = () => doc.addCertException(true).then(() => win.location.reload(), () => {});
  // This PC itself is taken on trust: nothing on the network can stand in for it.
  if (canContinue && loopback(host)) {
    proceed();
    return;
  }
  try {
    win.windowUtils.loadSheetUsingURIString("data:text/css," + encodeURIComponent(SHEET), win.windowUtils.AUTHOR_SHEET);
  } catch (e) {
    return;
  }
  const words = certWording(host, canContinue);
  const el = (tag, cls, text) => {
    const node = doc.createElement(tag);
    if (cls) {
      node.className = cls;
    }
    if (text != null) {
      node.textContent = text;
    }
    return node;
  };
  const root = el("div");
  root.id = "tranduil-trouble";
  const column = el("div", "column");
  const brand = el("div", "brand");
  const logo = el("img");
  logo.src = "chrome://branding/content/about-logo.png";
  logo.alt = "";
  brand.append(logo, el("span", null, "Tranduil"));
  const h1 = el("h1");
  h1.append(el("span", "lead", words.lead), el("span", "tail", words.tail));
  const p = el("p", null, words.detail);
  const actions = el("div", "actions");
  const button = (cls, label, run) => {
    const b = el("button", cls);
    b.type = "button";
    b.append(el("span", "glyph"), el("span", null, label));
    b.addEventListener("click", run);
    return b;
  };
  actions.append(button("back filled", "Go Back", () => {
    if (win.history.length > 1) {
      win.history.back();
    } else {
      win.location.replace("about:blank");
    }
  }));
  if (canContinue) {
    actions.append(button("onward", "Continue Anyway", proceed));
  }
  column.append(brand, h1, p, actions);
  const row = el("div", "row");
  row.append(column);
  root.append(row);
  doc.documentElement.append(root);
  // Firefox names the tab after its own warning once its words come in: ours stays.
  const title = `${words.lead} ${words.tail}`;
  doc.title = title;
  new win.MutationObserver(() => {
    if (doc.title != title) {
      doc.title = title;
    }
  }).observe(doc.head ?? doc.documentElement, { subtree: true, childList: true, characterData: true });
};

/** The window side: nothing to do. */
export class TranduilTroubleParent extends JSWindowActorParent {}

export const TranduilTrouble = {
  register() {
    try {
      ChromeUtils.registerWindowActor("TranduilTrouble", {
        parent: { esModuleURI: "chrome://browser/content/zen-styles/tranduil-trouble-child.sys.mjs" },
        child: {
          esModuleURI: "chrome://browser/content/zen-styles/tranduil-trouble-child.sys.mjs",
          events: { DOMContentLoaded: {} },
        },
        matches: ["about:neterror?*", "about:certerror?*"],
        allFrames: false,
        messageManagerGroups: ["browsers"],
        // Error pages live in the site's own process, as Firefox's NetError actor does there.
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {
      // Registered already.
    }
  },
};
