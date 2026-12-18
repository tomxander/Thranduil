/* Tranduil: a Markdown file shown as a page in the reading look, not as its raw text, as Search's
 * local and remote Markdown (LocalMarkdownView.swift, RemoteMarkdown.swift; Reader.swift's sheet):
 * one opened from this PC (file:, ending .md or .markdown), or one a site serves as Markdown (said so
 * in its type, or plain text at an address ending .md). The text Firefox shows is read, rendered by tranduil-markdown.sys.mjs, and
 * put in its place. A file from this PC can be edited there and saved, as Search's
 * (LocalMarkdownView.swift, MarkdownDocument.swift): Preview and Edit over the page, the source
 * beside its preview from 720 wide, Save and Save As…. The window side does the writing.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import {
  render, isMarkdown, twinPlaces, twinFits, forEditing, forSaving, sameBytes, EDIT_LARGEST, splitsSideBySide,
} from "chrome://browser/content/zen-styles/tranduil-markdown.sys.mjs";

const lazy = {};
ChromeUtils.defineESModuleGetters(lazy, { FileUtils: "resource://gre/modules/FileUtils.sys.mjs" });

/** The most text drawn: a larger file is left as text (Search's LocalText.largest). */
const LARGEST = 4000000;

// Reading mode's look (Reader.swift:18-80): a 38em column, 18 serif on 1.72, 30 semibold headings.
const SHEET = `
:root { color-scheme: light; --r-ground: #fff; --r-ink: #171717; --r-quiet: #a3a3a3; --r-aside: #555; --r-rule: #e8e8e8; --r-code: #f5f5f5; }
@media (prefers-color-scheme: dark) {
  :root { color-scheme: dark; --r-ground: #1c1c1c; --r-ink: #e0e0e0; --r-quiet: #8a8a8a; --r-aside: #a8a8a8; --r-rule: #333; --r-code: #2a2a2a; }
}
html, body { background: var(--r-ground) !important; margin: 0 !important; padding: 0 !important; }
#tranduil-reader { max-width: 38em; margin: 0 auto; padding: 72px 24px 160px; font: 400 18px/1.72 Georgia, "Times New Roman", serif; color: var(--r-ink); }
#tranduil-reader h1 { font: 600 30px/1.24 "Segoe UI Variable Display", "Segoe UI", system-ui, sans-serif; margin: 0 0 8px; letter-spacing: -0.01em; }
#tranduil-reader .from { font: 400 12px/1 "Segoe UI", system-ui, sans-serif; color: var(--r-quiet); margin: 0 0 40px; text-transform: uppercase; letter-spacing: .06em; }
#tranduil-reader p { margin: 0 0 1.35em; }
#tranduil-reader img { max-width: 100%; height: auto; border-radius: 6px; margin: 1.6em 0; display: block; }
#tranduil-reader a { color: var(--r-ink); text-underline-offset: 3px; }
#tranduil-reader h2, #tranduil-reader h3 { font: 600 20px/1.3 "Segoe UI", system-ui, sans-serif; margin: 2em 0 .6em; }
#tranduil-reader h4, #tranduil-reader h5, #tranduil-reader h6 { font: 600 16px/1.4 "Segoe UI", system-ui, sans-serif; margin: 1.8em 0 .5em; }
#tranduil-reader pre, #tranduil-reader code { font-family: "Cascadia Mono", Consolas, monospace; font-size: 14px; }
#tranduil-reader pre { background: var(--r-code); padding: 14px; border-radius: 8px; overflow: auto; }
#tranduil-reader blockquote { margin: 1.6em 0; padding-left: 1.2em; border-left: 2px solid var(--r-rule); color: var(--r-aside); }
#tranduil-reader ul, #tranduil-reader ol { margin: 0 0 1.35em; padding-left: 1.4em; }
#tranduil-reader ul { list-style: disc outside; }
#tranduil-reader ol { list-style: decimal outside; }
#tranduil-reader li > ul { list-style-type: circle; }
#tranduil-reader :not(pre) > code { background: var(--r-code); padding: .1em .35em; border-radius: 4px; }
#tranduil-reader li { margin: .3em 0; }
#tranduil-reader li > ul, #tranduil-reader li > ol { margin-bottom: 0; }
#tranduil-reader hr { border: 0; border-top: 1px solid var(--r-rule); margin: 2.4em 0; }
#tranduil-reader .wide { overflow-x: auto; margin: 1.6em 0; }
#tranduil-reader table { border-collapse: collapse; font: 400 15px/1.5 "Segoe UI", system-ui, sans-serif; }
#tranduil-reader th, #tranduil-reader td { border-bottom: 1px solid var(--r-rule); padding: 8px 12px 8px 0; text-align: left; vertical-align: top; }
#tranduil-reader th { font-weight: 600; }
`;

// The editor's bar and panes (LocalMarkdownView.swift): a 40 high bar, Preview | Edit on the left; Full
// Width, Edited and Save on the right; the source in 13 mono, inset 15 by 17.
const EDITOR = `
html[tranduil-md], html[tranduil-md] body { height: 100% !important; overflow: hidden !important; }
html[tranduil-md] body { display: flex !important; flex-direction: column !important; }
#tranduil-md-bar { flex: none; height: 40px; box-sizing: border-box; display: flex; align-items: center; gap: 12px;
  padding: 0 14px; border-bottom: 1px solid var(--r-rule); font: 400 12px/1 "Segoe UI", system-ui, sans-serif;
  color: var(--r-ink); background: var(--r-ground); user-select: none; }
#tranduil-md-bar .grow { flex: 1; }
#tranduil-md-bar button { font: inherit; color: inherit; background: transparent; border: 0; padding: 0 10px;
  height: 22px; border-radius: 5px; cursor: default; }
#tranduil-md-bar .seg { display: flex; padding: 1px; border-radius: 6px; background: var(--r-code); }
#tranduil-md-bar .seg button[aria-pressed="true"] { background: var(--r-ground); box-shadow: 0 0 0 .5px var(--r-rule), 0 1px 2px rgba(0,0,0,.12); }
#tranduil-md-bar label { display: flex; align-items: center; gap: 5px; }
#tranduil-md-bar label input { margin: 0; }
#tranduil-md-bar .edited { color: var(--r-quiet); font-size: 11px; }
#tranduil-md-bar .save { position: relative; display: flex; border-radius: 5px; box-shadow: 0 0 0 1px var(--r-rule); }
#tranduil-md-bar .save .more { padding: 0 6px; border-left: 1px solid var(--r-rule); border-radius: 0 5px 5px 0; }
#tranduil-md-bar button:hover { background: var(--r-code); }
#tranduil-md-bar .save .menu { position: absolute; right: 0; top: 26px; z-index: 2; min-width: 120px; padding: 4px;
  border-radius: 8px; background: var(--r-ground); box-shadow: 0 0 0 1px var(--r-rule), 0 6px 18px rgba(0,0,0,.16); }
#tranduil-md-bar .save .menu button { width: 100%; text-align: left; }
#tranduil-md-bar [hidden] { display: none !important; }
#tranduil-md-body { flex: 1; min-height: 0; display: flex; }
#tranduil-md-source { flex: 0 0 var(--tranduil-md-split, 50%); min-width: 220px; box-sizing: border-box; margin: 0;
  border: 0; outline: 0; resize: none; padding: 17px 15px; font: 400 13px/1.5 "Cascadia Mono", Consolas, monospace;
  color: var(--r-ink); background: var(--r-ground); tab-size: 4; }
#tranduil-md-divider { flex: none; width: 7px; margin: 0 -3px; z-index: 1; cursor: col-resize;
  background: linear-gradient(var(--r-rule), var(--r-rule)) center / 1px 100% no-repeat; }
#tranduil-md-preview { flex: 1; min-width: 220px; overflow: auto; }
html[tranduil-md]:not([tranduil-md-editing]) :is(#tranduil-md-source, #tranduil-md-divider) { display: none; }
html[tranduil-md][tranduil-md-editing]:not([tranduil-md-split]) :is(#tranduil-md-divider, #tranduil-md-preview) { display: none; }
html[tranduil-md][tranduil-md-editing]:not([tranduil-md-split]) #tranduil-md-source { flex: 1; }
html[tranduil-md][tranduil-md-full]:not([tranduil-md-editing]) #tranduil-reader { max-width: none; }
`;

export class TranduilMarkdownChild extends JSWindowActorChild {
  /** The file being edited: its name, the text last saved, and the bar's parts. */
  #edit = null;

  /** Reading mode (tranduil-markdown.js): the page's own Markdown drawn in its place, if it has some
   *  ("drawn"); a twin drawn already, to be put back ("undo"); or nothing ("none"). */
  async receiveMessage(message) {
    if (message.name == "Markdown:Do") {
      // From the menus: Save, Save As…, Edit Markdown.
      const what = message.data?.what;
      if (this.#edit) {
        what == "edit" ? this.#mode(!this.#editing()) : this.#save(what == "saveAs");
      }
      return undefined;
    }
    if (message.name != "Markdown:Twin") {
      return undefined;
    }
    const doc = this.document;
    if (doc.documentElement?.hasAttribute("tranduil-twin")) {
      return "undo";
    }
    if (doc.getElementById("tranduil-reader") || !/^https?:$/.test(doc.location?.protocol ?? "")) {
      return "none";
    }
    const links = [...doc.querySelectorAll('link[rel~="alternate" i][type]')]
      .map(link => ({ type: link.type, href: link.href }));
    for (const place of twinPlaces(doc.location.href, links)) {
      const text = await this.#read(place);
      if (text != null && this.document == doc) {
        const heading = doc.querySelector("h1")?.textContent.trim();
        this.#bare(doc);
        this.#draw(text, heading || doc.title, true);
        this.contentWindow.scrollTo(0, 0);
        doc.documentElement.setAttribute("tranduil-twin", "");
        return "drawn";
      }
      if (place.named && text == null) {
        // The page named one and it didn't come: the guess is still worth a try, as Search's.
        continue;
      }
    }
    return "none";
  }

  /** A web page cleared of its own look before its twin is drawn there: its style sheets, and the
   *  classes and styles on html and body. Put back by loading the page again. */
  #bare(doc) {
    for (const sheet of doc.querySelectorAll('style, link[rel~="stylesheet" i]')) {
      sheet.remove();
    }
    try {
      doc.adoptedStyleSheets = Cu.cloneInto([], this.contentWindow);
    } catch (e) {
      // None to take off.
    }
    for (const element of [doc.documentElement, doc.body]) {
      for (const name of ["class", "style", "hidden"]) {
        element?.removeAttribute(name);
      }
    }
  }

  /** One place asked, from the page itself and with its cookies, never cached: its text if it fits. */
  async #read({ url, named, patience }) {
    const win = this.contentWindow;
    let timer = null;
    try {
      const stop = new win.AbortController();
      timer = win.setTimeout(() => stop.abort(), patience);
      const answer = await win.fetch(url, Cu.cloneInto({
        headers: { Accept: "text/markdown, text/plain;q=0.5" },
        cache: "no-store", credentials: "same-origin",
      }, win));
      // An answer that went to another site is not this site's say-so.
      if (answer.url && new URL(answer.url).origin != win.location.origin) {
        answer.body?.cancel();
        return null;
      }
      const type = answer.headers.get("content-type");
      if (!answer.ok || !twinFits({ ok: true, type, text: "" }, named)) {
        answer.body?.cancel();
        return null;
      }
      const text = await answer.text();
      return twinFits({ ok: answer.ok, type, text }, named) ? text : null;
    } catch (e) {
      return null;
    } finally {
      if (timer != null) {
        win.clearTimeout(timer);
      }
    }
  }

  handleEvent(event) {
    if (event.type == "DOMContentLoaded") {
      this.show();
    }
  }

  didDestroy() {
    this.#edit = null;
  }

  show() {
    const doc = this.document;
    const win = this.contentWindow;
    let path = doc.location?.pathname ?? "";
    try {
      path = decodeURIComponent(path);
    } catch (e) {
      // Left as it came.
    }
    const protocol = doc.location?.protocol;
    if (!isMarkdown(protocol, doc.contentType, path) || !doc.body || doc.getElementById("tranduil-reader")) {
      return;
    }
    const text = doc.body.textContent ?? "";
    if (text.length > LARGEST) {
      return;
    }
    const web = protocol != "file:";
    const name = path.split("/").pop() || doc.location.hostname;
    this.#draw(text, name, web);
    if (!web) {
      this.#editor(name);
    }
  }

  /* ---------- editing (LocalMarkdownView.swift) ---------- */

  /** The bar and the source over a file from this PC, once the window side has read the file
   *  itself: one it can't edit (not UTF-8, over 5 MiB, not on this PC) stays shown only. */
  async #editor(name) {
    const doc = this.document;
    let file;
    try {
      file = await this.sendQuery("Markdown:Open");
    } catch (e) {
      return;
    }
    if (!file || file.error || this.document != doc || this.#edit) {
      return;
    }
    const win = this.contentWindow;
    try {
      win.windowUtils.loadSheetUsingURIString("data:text/css," + encodeURIComponent(EDITOR), win.windowUtils.AUTHOR_SHEET);
    } catch (e) {
      return;
    }
    const make = (tag, props = {}, ...children) => {
      const el = doc.createElement(tag);
      for (const [key, value] of Object.entries(props)) {
        key in el && !key.includes("-") ? (el[key] = value) : el.setAttribute(key, value);
      }
      el.append(...children);
      return el;
    };
    const preview = make("button", { type: "button", "aria-pressed": "true" }, "Preview");
    const editBtn = make("button", { type: "button", "aria-pressed": "false" }, "Edit");
    const full = make("input", { type: "checkbox" });
    const fullLabel = make("label", { title: "Use the whole pane for the preview" }, full, "Full Width");
    const edited = make("span", { className: "edited", "aria-label": "Unsaved changes", hidden: true }, "Edited");
    const saveBtn = make("button", { type: "button", className: "main" }, "Save");
    const saveAs = make("button", { type: "button" }, "Save As…");
    const menu = make("div", { className: "menu", role: "menu", hidden: true }, saveAs);
    const more = make("button", { type: "button", className: "more", "aria-label": "More ways to save", "aria-haspopup": "menu" }, "▾");
    const save = make("div", { className: "save", title: `Save ${name}, or choose Save As…` }, saveBtn, more, menu);
    const bar = make("div", { id: "tranduil-md-bar" },
      make("div", { className: "seg", role: "group", "aria-label": "Document mode" }, preview, editBtn),
      make("span", { className: "grow" }), fullLabel, edited, save);
    const source = make("textarea", { id: "tranduil-md-source", spellcheck: false, "aria-label": "Markdown source" });
    source.value = file.text;
    const divider = make("div", { id: "tranduil-md-divider", role: "separator", "aria-orientation": "vertical" });
    const reader = doc.getElementById("tranduil-reader");
    const pane = make("div", { id: "tranduil-md-preview" }, reader);
    doc.body.replaceChildren(bar, make("div", { id: "tranduil-md-body" }, source, divider, pane));
    doc.documentElement.setAttribute("tranduil-md", "");

    // The text last written, as the box holds it: a box only knows "\n".
    this.#edit = { name, saved: source.value, source, edited, preview, editBtn, fullLabel, menu, pane, state: "" };
    this.#redraw();

    preview.addEventListener("click", () => this.#mode(false));
    editBtn.addEventListener("click", () => this.#mode(true));
    full.addEventListener("change", () => doc.documentElement.toggleAttribute("tranduil-md-full", full.checked));
    saveBtn.addEventListener("click", () => this.#save(false));
    more.addEventListener("click", event => {
      event.stopPropagation();
      menu.hidden = !menu.hidden;
    });
    saveAs.addEventListener("click", () => {
      menu.hidden = true;
      this.#save(true);
    });
    doc.addEventListener("click", () => (menu.hidden = true));
    let pending = false;
    source.addEventListener("input", () => {
      this.#dirty();
      if (!pending) {
        pending = true;
        win.requestAnimationFrame(() => {
          pending = false;
          this.#redraw();
        });
      }
    });
    // Tab puts a tab in the source, as Search's; the View menu is still there to leave the box.
    source.addEventListener("keydown", event => {
      if (event.key == "Tab" && !event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey) {
        event.preventDefault();
        doc.execCommand("insertText", false, "\t");
      }
    });
    // Ctrl+S saves, Ctrl+Shift+S saves a copy, as Search's ⌘S and ⇧⌘S.
    win.addEventListener("keydown", event => {
      if (event.ctrlKey && !event.altKey && !event.metaKey && event.code == "KeyS") {
        event.preventDefault();
        event.stopPropagation();
        if (!event.repeat) {
          this.#save(event.shiftKey);
        }
      } else if (event.key == "Escape") {
        menu.hidden = true;
      }
    }, true);
    // Edits not written: the page asks before it goes, closing or reloading.
    win.addEventListener("beforeunload", event => {
      if (this.#edit && this.#edit.source.value != this.#edit.saved) {
        event.preventDefault();
      }
    });
    // The source and its preview side by side from 720 wide; the line between them can be dragged.
    const fit = () => doc.documentElement.toggleAttribute("tranduil-md-split", splitsSideBySide(win.innerWidth));
    win.addEventListener("resize", fit);
    fit();
    divider.addEventListener("pointerdown", event => {
      event.preventDefault();
      divider.setPointerCapture(event.pointerId);
      const move = e => {
        const width = Math.min(Math.max(e.clientX, 220), win.innerWidth - 220);
        doc.documentElement.style.setProperty("--tranduil-md-split", `${width}px`);
      };
      const stop = () => {
        divider.removeEventListener("pointermove", move);
        divider.removeEventListener("pointerup", stop);
      };
      divider.addEventListener("pointermove", move);
      divider.addEventListener("pointerup", stop);
    });
    divider.addEventListener("dblclick", () => doc.documentElement.style.removeProperty("--tranduil-md-split"));
    this.#mode(!!file.editing);
  }

  #editing() {
    return this.document.documentElement.hasAttribute("tranduil-md-editing");
  }

  /** Preview or Edit; Full Width only over the preview, as Search's. */
  #mode(editing) {
    const e = this.#edit;
    if (!e) {
      return;
    }
    this.document.documentElement.toggleAttribute("tranduil-md-editing", editing);
    e.preview.setAttribute("aria-pressed", String(!editing));
    e.editBtn.setAttribute("aria-pressed", String(editing));
    e.fullLabel.hidden = editing;
    if (editing) {
      e.source.focus();
    }
    this.#tell();
  }

  #dirty() {
    const e = this.#edit;
    e.edited.hidden = e.source.value == e.saved;
    this.#tell();
  }

  /** The window side keeps what the menus need: editing, and edits not written. */
  #tell() {
    const e = this.#edit;
    const state = { editing: this.#editing(), dirty: e.source.value != e.saved };
    const key = JSON.stringify(state);
    if (key != e.state) {
      e.state = key;
      this.sendAsyncMessage("Markdown:State", state);
    }
  }

  /** The preview drawn again from the source, keeping where it was scrolled to. */
  #redraw() {
    const e = this.#edit;
    const top = e.pane.scrollTop;
    const reader = this.document.getElementById("tranduil-reader");
    const from = reader.querySelector(".from");
    const page = render(e.source.value, e.name, { web: false });
    reader.innerHTML = page.html;
    from && (reader.firstElementChild?.localName == "h1" ? reader.firstElementChild.after(from) : reader.prepend(from));
    this.document.title = page.title || e.name;
    e.pane.scrollTop = top;
  }

  /** Save, or Save As… a copy: the window side writes; the draft stays if it can't. */
  async #save(asCopy) {
    const e = this.#edit;
    if (!e || e.saving) {
      return;
    }
    e.saving = true;
    const text = e.source.value;
    try {
      const reply = await this.sendQuery("Markdown:Save", { text, asCopy });
      if (reply?.ok && this.#edit == e) {
        e.saved = text;
        this.#dirty();
      }
    } catch (error) {
      // The tab went meanwhile.
    } finally {
      e.saving = false;
    }
  }

  /** Markdown drawn in the reading look in place of the page, under its own title. */
  #draw(text, name, web) {
    const doc = this.document;
    const win = this.contentWindow;
    const page = render(text, name, { web });
    try {
      win.windowUtils.loadSheetUsingURIString("data:text/css," + encodeURIComponent(SHEET), win.windowUtils.AUTHOR_SHEET);
    } catch (e) {
      return;
    }
    const root = doc.createElement("article");
    root.id = "tranduil-reader";
    // The renderer escapes every piece of the file's text; only its own tags are markup.
    root.innerHTML = page.html;
    const from = doc.createElement("p");
    from.className = "from";
    // Where it is from: the site, for a page from the web (Reader.swift's `from`); the file's name.
    from.textContent = web ? doc.location.hostname.replace(/^www\./, "") : name;
    root.firstElementChild?.localName == "h1" ? root.firstElementChild.after(from) : root.prepend(from);
    doc.body.replaceChildren(root);
    doc.title = page.title || name;
  }
}

/** Each tab's editor, as the menus see it: { editing, dirty }; and tabs to open editing after Save As…. */
const STATE = new WeakMap();
const REOPEN_EDITING = new WeakSet();
const NOT_LOCAL = "Choose a regular file on a local volume.";
const CHANGED = "The file changed on disk. Use Save As to keep your edits in another file.";

/** The window side: reads the file the tab shows, and writes it (MarkdownDocument.swift). Only the
 *  file the tab's own address names, read here, never a path the page gives; Save As… writes where
 *  the picker says. The write goes to a file beside it first, then takes its place. */
export class TranduilMarkdownParent extends JSWindowActorParent {
  #path = null;
  #revision = null;
  #form = null;

  get #browser() {
    return this.browsingContext.top.embedderElement;
  }

  #pathHere() {
    const uri = this.manager.documentURI;
    if (uri?.scheme != "file") {
      return null;
    }
    try {
      return uri.QueryInterface(Ci.nsIFileURL).file.path;
    } catch (e) {
      return null;
    }
  }

  async receiveMessage(message) {
    switch (message.name) {
      case "Markdown:Open":
        return this.#open();
      case "Markdown:Save":
        return this.#save(message.data ?? {});
      case "Markdown:State": {
        const browser = this.#browser;
        if (browser && this.#revision) {
          STATE.set(browser, { editing: !!message.data?.editing, dirty: !!message.data?.dirty });
        }
        return undefined;
      }
    }
    return undefined;
  }

  didDestroy() {
    const browser = this.#browser;
    if (browser && this.#revision) {
      STATE.delete(browser);
    }
  }

  static #local(path) {
    // A share on the network is not this PC's, as Search's volumeIsLocal.
    return !!path && !/^\\\\/.test(path);
  }

  async #open() {
    const path = this.#pathHere();
    if (!TranduilMarkdownParent.#local(path)) {
      return { error: NOT_LOCAL };
    }
    try {
      const info = await IOUtils.stat(path);
      if (info.type != "regular") {
        return { error: NOT_LOCAL };
      }
      const bytes = await IOUtils.read(path, { maxBytes: EDIT_LARGEST + 1 });
      const file = forEditing(bytes);
      if (file.error) {
        return { error: file.error };
      }
      this.#path = path;
      this.#revision = bytes;
      this.#form = { bom: file.bom, ending: file.ending };
      const browser = this.#browser;
      const editing = !!browser && REOPEN_EDITING.has(browser);
      browser && REOPEN_EDITING.delete(browser);
      browser && STATE.set(browser, { editing, dirty: false });
      return { text: file.text, editing };
    } catch (e) {
      return { error: e.message };
    }
  }

  static #same(a, b) {
    // Windows names are the same in any case.
    return PathUtils.normalize(a).toLowerCase() == PathUtils.normalize(b).toLowerCase();
  }

  async #save({ text, asCopy }) {
    if (!this.#revision || typeof text != "string" || this.#path != this.#pathHere()) {
      return { ok: false };
    }
    const name = PathUtils.filename(this.#path);
    let target = this.#path;
    if (asCopy) {
      target = await this.#pick(name);
      if (!target) {
        return { ok: false };
      }
    }
    try {
      if (!TranduilMarkdownParent.#local(target)) {
        throw new Error(NOT_LOCAL);
      }
      const bytes = forSaving(text, this.#form);
      const here = TranduilMarkdownParent.#same(target, this.#path);
      if (here) {
        // Another program, or another tab, may have saved since: what is there must be what was read.
        let disk;
        try {
          disk = await IOUtils.read(this.#path, { maxBytes: EDIT_LARGEST + 1 });
        } catch (e) {
          throw new Error(CHANGED);
        }
        if (!sameBytes(disk, this.#revision)) {
          throw new Error(CHANGED);
        }
        if (sameBytes(disk, bytes)) {
          return { ok: true };
        }
      }
      await IOUtils.write(target, bytes, { tmpPath: target + ".tranduil-save" });
      if (here) {
        this.#revision = bytes;
        return { ok: true };
      }
      // Save As…: the tab goes on with the new file, still editing, as Search's (Tab.saveMarkdownCopy).
      const browser = this.#browser;
      if (browser) {
        REOPEN_EDITING.add(browser);
        browser.loadURI(Services.io.newFileURI(new lazy.FileUtils.File(target)), {
          triggeringPrincipal: Services.scriptSecurityManager.getSystemPrincipal(),
        });
      }
      return { ok: true };
    } catch (e) {
      this.#alert(PathUtils.filename(target), e.message);
      return { ok: false };
    }
  }

  /** The Save As… picker, in the folder the file is in, its name filled in. */
  async #pick(name) {
    const picker = Cc["@mozilla.org/filepicker;1"].createInstance(Ci.nsIFilePicker);
    picker.init(this.browsingContext, "Save Markdown As", Ci.nsIFilePicker.modeSave);
    picker.appendFilter("Markdown", "*.md; *.markdown");
    picker.appendFilters(Ci.nsIFilePicker.filterAll);
    picker.defaultString = name;
    picker.defaultExtension = "md";
    try {
      picker.displayDirectory = new lazy.FileUtils.File(PathUtils.parent(this.#path));
    } catch (e) {
      // The picker's own folder.
    }
    const result = await new Promise(resolve => picker.open(resolve));
    if (result != Ci.nsIFilePicker.returnOK && result != Ci.nsIFilePicker.returnReplace) {
      return null;
    }
    return picker.file?.path ?? null;
  }

  #alert(name, why) {
    Services.prompt.asyncAlert(this.browsingContext, Ci.nsIPrompt.MODAL_TYPE_TAB, `Couldn\u2019t save ${name}`,
      `${why}\n\nYour edits are still in the tab. Use Save As… to keep another copy.`).catch(() => {});
  }
}

export const TranduilMarkdown = {
  /** The editor in a tab, if its file is open for editing: { editing, dirty }. */
  state(browser) {
    return STATE.get(browser) ?? null;
  },

  /** Save, Save As… or Edit Markdown, from the menus. */
  ask(browser, what) {
    try {
      browser.browsingContext.currentWindowGlobal.getActor("TranduilMarkdown").sendAsyncMessage("Markdown:Do", { what });
    } catch (e) {
      // A tab that went meanwhile.
    }
  },

  register() {
    try {
      ChromeUtils.registerWindowActor("TranduilMarkdown", {
        parent: { esModuleURI: "chrome://browser/content/zen-styles/tranduil-markdown-child.sys.mjs" },
        child: {
          esModuleURI: "chrome://browser/content/zen-styles/tranduil-markdown-child.sys.mjs",
          events: { DOMContentLoaded: {} },
        },
        matches: ["file:///*", "http://*/*", "https://*/*"],
        messageManagerGroups: ["browsers"],
        safeForUntrustedWebProcess: true,
      });
    } catch (e) {
      // Registered already.
    }
  },
};
