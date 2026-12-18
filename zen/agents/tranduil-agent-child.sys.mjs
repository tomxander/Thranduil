/* Tranduil: a coding agent's hands and eyes in a page, as Search's PageScripts and PageHands
 * (AgentControl.swift). Asked only by tranduil-agents.sys.mjs, which checks every request first.
 *
 * The page as an outline: headings, text, and controls each with a handle (e1, e2…) that names that
 * one element and fails once it has gone, rather than finding a substitute. Clicks are real mouse
 * presses at the element's middle, after it is scrolled into view and checked visible and not
 * covered; typing is the field's own input, as a person's; keys come through Firefox's input. Values
 * of password, card and one-time-code fields never leave the page: they read as secret. Nothing of
 * the agent's own runs in the page.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

import { secretField } from "chrome://browser/content/zen-styles/tranduil-agent-rules.sys.mjs";

const CONTROL = [
  "a[href]", "button", "input:not([type=hidden])", "select", "textarea", "summary",
  "[contenteditable=''], [contenteditable=true]",
  "[role=button], [role=link], [role=checkbox], [role=radio], [role=tab], [role=menuitem], [role=switch]",
  "[role=textbox], [role=combobox], [role=option], [role=searchbox]",
].join(", ");
const TEXTY = new Set(["text", "search", "email", "url", "tel", "password", "number", "date", "datetime-local",
  "month", "week", "time", ""]);
const SECRET = "(secret)";

function clip(text, most) {
  const plain = String(text ?? "").replace(/\s+/g, " ").trim();
  return plain.length > most ? plain.slice(0, most - 1) + "…" : plain;
}

export class TranduilAgentChild extends JSWindowActorChild {
  #byHandle = new Map();
  #handleOf = new WeakMap();
  #next = 1;

  /* ---------- what an element is ---------- */

  #handle(el) {
    let handle = this.#handleOf.get(el);
    if (!handle) {
      handle = `e${this.#next++}`;
      this.#handleOf.set(el, handle);
      this.#byHandle.set(handle, new WeakRef(el));
    }
    return handle;
  }

  #element(handle) {
    const el = this.#byHandle.get(String(handle ?? ""))?.deref();
    if (!el || !el.isConnected || el.ownerDocument != this.document) {
      return null;
    }
    return el;
  }

  #role(el) {
    const given = el.getAttribute("role");
    if (given) {
      return given.split(/\s+/)[0];
    }
    const tag = el.localName;
    if (tag == "a") {
      return "link";
    }
    if (tag == "button" || tag == "summary") {
      return "button";
    }
    if (tag == "select") {
      return el.multiple ? "listbox" : "combobox";
    }
    if (tag == "textarea" || el.isContentEditable) {
      return "textbox";
    }
    if (/^h[1-6]$/.test(tag)) {
      return "heading";
    }
    if (tag == "input") {
      const type = (el.type || "text").toLowerCase();
      if (["button", "submit", "reset", "image"].includes(type)) {
        return "button";
      }
      if (type == "checkbox" || type == "radio") {
        return type;
      }
      if (type == "search") {
        return "searchbox";
      }
      if (type == "range") {
        return "slider";
      }
      return "textbox";
    }
    return tag;
  }

  #name(el) {
    const doc = this.document;
    const label = el.getAttribute("aria-label");
    if (label?.trim()) {
      return clip(label, 80);
    }
    const by = el.getAttribute("aria-labelledby");
    if (by) {
      const words = by.split(/\s+/).map(id => doc.getElementById(id)?.textContent ?? "").join(" ");
      if (words.trim()) {
        return clip(words, 80);
      }
    }
    if (el.labels?.length) {
      const words = [...el.labels].map(l => l.textContent).join(" ");
      if (words.trim()) {
        return clip(words, 80);
      }
    }
    if (el.localName == "input" && ["button", "submit", "reset"].includes(el.type)) {
      return clip(el.value, 80);
    }
    const alt = el.getAttribute("alt") ?? el.querySelector?.("img[alt]")?.getAttribute("alt");
    const text = el.localName == "select" || this.#role(el) == "textbox" ? "" : el.textContent;
    return clip(text || alt || el.getAttribute("title") || el.getAttribute("placeholder") || el.name || "", 80);
  }

  #secret(el) {
    return secretField({ type: el.getAttribute("type") ?? "", autocomplete: el.getAttribute("autocomplete") ?? "" });
  }

  /** What the agent may know of a control's value: never a secret field's. */
  #value(el) {
    const role = this.#role(el);
    if (role == "checkbox" || role == "radio" || el.getAttribute("aria-checked") != null) {
      return el.checked ?? el.getAttribute("aria-checked") == "true";
    }
    if (el.localName == "select") {
      return clip([...el.selectedOptions].map(o => o.label).join(", "), 80);
    }
    if (el.localName == "input" || el.localName == "textarea") {
      if (this.#secret(el)) {
        return el.value ? SECRET : "";
      }
      return clip(el.value, 200);
    }
    if (el.isContentEditable) {
      return clip(el.innerText, 200);
    }
    return undefined;
  }

  #shown(el) {
    const rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      return false;
    }
    const style = this.contentWindow.getComputedStyle(el);
    return style.visibility != "hidden" && style.display != "none" && Number(style.opacity) > 0;
  }

  #inView(el) {
    const rect = el.getBoundingClientRect();
    const win = this.contentWindow;
    return rect.bottom > 0 && rect.right > 0 && rect.top < win.innerHeight && rect.left < win.innerWidth;
  }

  #line(el, { box = false } = {}) {
    const role = this.#role(el);
    let line = `${role} "${this.#name(el)}"`;
    const value = this.#value(el);
    if (value !== undefined && value !== "") {
      line += typeof value == "boolean" ? (value ? " (checked)" : " (not checked)") : ` = "${value}"`;
    }
    if (el.disabled) {
      line += " (disabled)";
    }
    line += ` [${this.#handle(el)}]`;
    if (box) {
      const r = el.getBoundingClientRect();
      line += ` @${Math.round(r.left)},${Math.round(r.top)} ${Math.round(r.width)}x${Math.round(r.height)}`;
    }
    return line;
  }

  /* ---------- reading ---------- */

  /** The page in a few lines: headings, short text, and controls with handles. */
  #outline({ words, max_lines }) {
    const doc = this.document;
    const most = Math.min(Math.max(Number(max_lines) || 120, 10), 1000);
    const filter = String(words ?? "").toLowerCase().trim();
    const lines = [];
    const walker = doc.createTreeWalker(doc.body ?? doc.documentElement, this.contentWindow.NodeFilter.SHOW_ELEMENT);
    for (let el = walker.currentNode; el; el = walker.nextNode()) {
      if (["script", "style", "noscript", "template", "svg"].includes(el.localName)) {
        continue;
      }
      let line = null;
      if (/^h[1-6]$/.test(el.localName) && this.#shown(el)) {
        line = "#".repeat(Number(el.localName[1])) + " " + clip(el.textContent, 120);
      } else if (el.matches(CONTROL) && this.#shown(el)) {
        line = "- " + this.#line(el);
      } else if (["p", "li", "td", "dd", "blockquote", "figcaption"].includes(el.localName) &&
        !el.querySelector(CONTROL) && this.#shown(el)) {
        const text = clip(el.textContent, 140);
        line = text ? "  " + text : null;
      }
      if (line && (!filter || line.toLowerCase().includes(filter))) {
        lines.push(line);
        if (lines.length >= most) {
          lines.push(`… more (max_lines ${most}; words filters)`);
          break;
        }
      }
    }
    return { title: doc.title, outline: lines.join("\n") };
  }

  #read({ max_chars }) {
    const most = Math.min(Math.max(Number(max_chars) || 6000, 200), 200000);
    const text = (this.document.body?.innerText ?? "").replace(/\n{3,}/g, "\n\n").trim();
    return { text: text.length > most ? text.slice(0, most) + "…" : text, chars: text.length };
  }

  /** Where words are on the page, with the controls in the same block. */
  #seek({ words, max_lines }) {
    const want = String(words ?? "").toLowerCase().trim();
    if (!want) {
      return { found: "" };
    }
    const most = Math.min(Math.max(Number(max_lines) || 40, 1), 400);
    const doc = this.document;
    const blocks = new Set();
    const walker = doc.createTreeWalker(doc.body ?? doc.documentElement, this.contentWindow.NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node && blocks.size < most; node = walker.nextNode()) {
      if (!node.data.toLowerCase().includes(want)) {
        continue;
      }
      const block = node.parentElement?.closest("p, li, td, th, tr, dd, dt, h1, h2, h3, h4, h5, h6, label, a, button, div, section");
      if (block && this.#shown(block)) {
        blocks.add(block);
      }
    }
    const lines = [];
    for (const block of blocks) {
      lines.push(clip(block.innerText, 200));
      const controls = block.matches(CONTROL) ? [block] : [...block.querySelectorAll(CONTROL)].slice(0, 5);
      for (const c of controls) {
        lines.push("  - " + this.#line(c));
      }
    }
    return { found: lines.join("\n"), count: blocks.size };
  }

  /** The controls in view (all, with boxes, when full), and the page's first words. */
  #controls({ full, max_nodes, max_text, text }) {
    const most = Math.min(Math.max(Number(max_nodes) || 150, 10), 2000);
    const lines = [];
    for (const el of this.document.querySelectorAll(CONTROL)) {
      if (!this.#shown(el) || (!full && !this.#inView(el))) {
        continue;
      }
      lines.push(this.#line(el, { box: !!full }));
      if (lines.length >= most) {
        break;
      }
    }
    const out = { controls: lines.join("\n") };
    if (text !== false) {
      out.text = this.#read({ max_chars: full ? max_text || 20000 : max_text || 1500 }).text;
    }
    return out;
  }

  /* ---------- hands ---------- */

  #target(handle) {
    const el = this.#element(handle);
    if (!el) {
      return { refuse: "stale_element", message: `No element “${handle ?? ""}” on this page`,
        hint: "Read the page again: handles last as long as the element." };
    }
    return { el };
  }

  /** Scrolled into the middle of the view, then its middle, if shown and not covered there. */
  #spot(el) {
    el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" });
    if (!this.#shown(el)) {
      return { refuse: "not_visible", message: "That element isn't shown" };
    }
    const r = el.getBoundingClientRect();
    const x = r.left + Math.min(r.width / 2, Math.max(r.width - 2, 1));
    const y = r.top + r.height / 2;
    const top = this.document.elementFromPoint(x, y);
    if (top && top != el && !el.contains(top) && !(el.labels && [...el.labels].some(l => l.contains(top)))) {
      return { refuse: "covered", message: `Something covers it: ${this.#role(top)} "${this.#name(top)}"`,
        hint: "Close what covers it, or scroll." };
    }
    return { x, y };
  }

  #click(el) {
    if (el.disabled) {
      return { refuse: "disabled", message: "That control is disabled" };
    }
    const spot = this.#spot(el);
    if (spot.refuse) {
      return spot;
    }
    // Firefox's own mouse, at a point in this page (Window.synthesizeMouseEvent).
    const win = this.contentWindow;
    const mouse = win.MouseEvent.MOZ_SOURCE_MOUSE;
    win.synthesizeMouseEvent("mousemove", spot.x, spot.y, { button: 0, clickCount: 0, inputSource: mouse });
    win.synthesizeMouseEvent("mousedown", spot.x, spot.y, { button: 0, clickCount: 1, inputSource: mouse });
    win.synthesizeMouseEvent("mouseup", spot.x, spot.y, { button: 0, clickCount: 1, inputSource: mouse });
    return { clicked: this.#handleOf.get(el) };
  }

  #type(el, { text, replace = true, keys = false, submit = false }) {
    const editable = el.localName == "textarea" || el.isContentEditable ||
      (el.localName == "input" && TEXTY.has((el.type || "").toLowerCase()));
    if (!editable) {
      return { refuse: "not_a_field", message: "That isn't a field to type in", hint: "Use click, or fill for a list." };
    }
    if (el.disabled || el.readOnly) {
      return { refuse: "disabled", message: "That field can't be changed" };
    }
    const words = String(text ?? "");
    el.focus();
    if (keys) {
      if (replace) {
        el.select?.();
      }
      for (const ch of words) {
        this.#press({ key: ch == "\n" ? "Enter" : ch, code: "", shift: false, alt: false, ctrl: false });
      }
    } else if (el.isContentEditable) {
      if (replace) {
        this.document.execCommand("selectAll");
      }
      this.document.execCommand("insertText", false, words);
    } else {
      el.setUserInput(replace ? words : el.value + words);
    }
    if (submit) {
      if (el.form?.requestSubmit) {
        el.form.requestSubmit();
      } else {
        this.#press({ key: "Enter", code: "Enter", shift: false, alt: false, ctrl: false });
      }
    }
    return { typed: this.#handleOf.get(el), value: this.#value(el) };
  }

  #check(el, { checked = true }) {
    const now = el.checked ?? el.getAttribute("aria-checked") == "true";
    if (!!now == !!checked) {
      return { checked: !!now };
    }
    const clicked = this.#click(el);
    if (clicked.refuse) {
      return clicked;
    }
    return { checked: !!(el.checked ?? el.getAttribute("aria-checked") == "true") };
  }

  /** A list's option, by the words it shows or its value. */
  #pick(el, { option }) {
    if (el.localName != "select") {
      return { refuse: "not_a_list", message: "That isn't a list to choose from" };
    }
    const want = String(option ?? "").trim().toLowerCase();
    const found = [...el.options].find(o => o.label.trim().toLowerCase() == want || o.value.toLowerCase() == want) ??
      [...el.options].find(o => o.label.toLowerCase().includes(want));
    if (!found) {
      return { refuse: "no_option", message: `No option “${option}”`,
        hint: [...el.options].slice(0, 20).map(o => o.label).join(", ") };
    }
    el.focus();
    found.selected = true;
    el.dispatchEvent(new this.contentWindow.Event("input", { bubbles: true }));
    el.dispatchEvent(new this.contentWindow.Event("change", { bubbles: true }));
    return { picked: found.label };
  }

  #scroll({ dx, dy, to, element }) {
    const win = this.contentWindow;
    if (element) {
      const { el, ...refusal } = this.#target(element);
      if (!el) {
        return refusal;
      }
      el.scrollIntoView({ block: "center", behavior: "instant" });
    } else if (to == "top") {
      win.scrollTo(0, 0);
    } else if (to == "bottom") {
      win.scrollTo(0, win.document.documentElement.scrollHeight);
    } else {
      win.scrollBy(Number(dx) || 0, Number(dy) || 0);
    }
    return { scrollY: Math.round(win.scrollY), height: win.document.documentElement.scrollHeight };
  }

  /** A key through Firefox's own input, as a keyboard's, to whatever has focus. */
  #press({ key, code, shift, alt, ctrl }) {
    const win = this.contentWindow;
    const tip = Cc["@mozilla.org/text-input-processor;1"].createInstance(Ci.nsITextInputProcessor);
    if (!tip.beginInputTransaction(win, { onNotify: () => true })) {
      return { refuse: "busy", message: "Something else is typing" };
    }
    const mods = [];
    shift && mods.push(["Shift", "ShiftLeft"]);
    alt && mods.push(["Alt", "AltLeft"]);
    ctrl && mods.push(["Control", "ControlLeft"]);
    for (const [k, c] of mods) {
      tip.keydown(new win.KeyboardEvent("", { key: k, code: c }));
    }
    const event = new win.KeyboardEvent("", { key, code });
    tip.keydown(event);
    tip.keyup(event);
    for (const [k, c] of mods.reverse()) {
      tip.keyup(new win.KeyboardEvent("", { key: k, code: c }));
    }
    return { pressed: key };
  }

  /** wait_for's question: the words are on the page, or a control by role and name is. */
  #holds({ text, role, name }) {
    if (text != null && !(this.document.body?.innerText ?? "").includes(String(text))) {
      return false;
    }
    if (role != null || name != null) {
      const wantName = name == null ? null : String(name).toLowerCase();
      return [...this.document.querySelectorAll(CONTROL + ", h1, h2, h3, h4, h5, h6")].some(el =>
        this.#shown(el) && (role == null || this.#role(el) == role) &&
        (wantName == null || this.#name(el).toLowerCase().includes(wantName)));
    }
    return true;
  }

  /** One element by a CSS selector or by what it says, visible, first in the document: its handle.
   * Words whole before a part of them, a control before a heading (PageHands.swift find). */
  #find({ css, text }) {
    const doc = this.document;
    if (css != null) {
      let all;
      try {
        all = doc.querySelectorAll(String(css));
      } catch (e) {
        return { refuse: "bad_selector", message: "Not a CSS selector" };
      }
      const el = [...all].find(e => this.#shown(e));
      return el ? { element: this.#handle(el) } : { refuse: "not_found", message: `Nothing visible matches ${css}` };
    }
    const want = clip(text, 200).toLowerCase();
    if (!want) {
      return { refuse: "bad_request", message: "find needs css or text" };
    }
    const controls = [...doc.querySelectorAll(CONTROL)].filter(e => this.#shown(e));
    const headings = [...doc.querySelectorAll("h1, h2, h3, h4, h5, h6, [role=heading]")].filter(e => this.#shown(e));
    const said = el => (this.#name(el) || clip(el.textContent, 200)).toLowerCase();
    for (const test of [el => said(el) == want, el => said(el).includes(want)]) {
      const el = controls.find(test) ?? headings.find(test);
      if (el) {
        return { element: this.#handle(el) };
      }
    }
    return { refuse: "not_found", message: `Nothing visible says “${clip(text, 60)}”`,
      hint: "Read the page for handles, or name it by css:." };
  }

  /** What a picture must not show: secret fields, every frame, and what can't be read (an empty box that
   * draws itself), as Search's masked(). */
  #masked() {
    const out = [];
    const roots = [this.document];
    const hosts = /^(ARTICLE|ASIDE|BLOCKQUOTE|DIV|FOOTER|H[1-6]|HEADER|MAIN|NAV|P|SECTION|SPAN)$/;
    while (roots.length) {
      for (const el of roots.shift().querySelectorAll("*")) {
        const tag = el.tagName;
        if (el.openOrClosedShadowRoot) {
          roots.push(el.openOrClosedShadowRoot);
        }
        if (/^(IFRAME|FRAME|EMBED|OBJECT|PORTAL|FENCEDFRAME)$/.test(tag)) {
          out.push(el);
          continue;
        }
        if ((tag == "INPUT" || tag == "TEXTAREA") && this.#secret(el)) {
          out.push(el);
          continue;
        }
        if (el.openOrClosedShadowRoot || el.children.length || (el.textContent || "").trim()) {
          continue;
        }
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height) {
          continue;
        }
        if (tag.indexOf("-") > 0 || (hosts.test(tag) && r.width <= 800 && r.height <= 300)) {
          out.push(el);
        }
      }
    }
    return out;
  }

  #hidden = [];

  /** Made invisible for the time of a picture (opacity, which nothing inside can undo); where each was. */
  #hide() {
    this.#unhide();
    const boxes = [];
    for (const el of this.#masked()) {
      this.#hidden.push([el, el.style.getPropertyValue("opacity"), el.style.getPropertyPriority("opacity")]);
      el.style.setProperty("opacity", "0", "important");
      const r = el.getBoundingClientRect();
      if (r.width && r.height) {
        boxes.push([r.left - 2, r.top - 2, r.width + 4, r.height + 4]);
      }
    }
    const win = this.contentWindow;
    return { boxes, width: win.innerWidth, height: win.innerHeight, scrollX: win.scrollX, scrollY: win.scrollY };
  }

  /** Each put back as it was. */
  #unhide() {
    const kept = this.#hidden;
    this.#hidden = [];
    for (const [el, value, priority] of kept) {
      if (value) {
        el.style.setProperty("opacity", value, priority);
      } else {
        el.style.removeProperty("opacity");
      }
    }
    return { shown: kept.length };
  }

  receiveMessage(message) {
    const data = message.data ?? {};
    switch (message.name) {
      case "Agent:see":
        return this.#outline(data);
      case "Agent:read":
        return this.#read(data);
      case "Agent:seek":
        return this.#seek(data);
      case "Agent:controls":
        return this.#controls(data);
      case "Agent:holds":
        return this.#holds(data);
      case "Agent:find":
        return this.#find(data);
      case "Agent:hide":
        return this.#hide();
      case "Agent:unhide":
        return this.#unhide();
      case "Agent:press":
        return this.#press(data);
      case "Agent:scroll":
        return this.#scroll(data);
      case "Agent:click":
      case "Agent:type":
      case "Agent:check":
      case "Agent:pick": {
        const { el, ...refusal } = this.#target(data.element);
        if (!el) {
          return refusal;
        }
        if (message.name == "Agent:click") {
          return this.#click(el);
        }
        if (message.name == "Agent:type") {
          return this.#type(el, data);
        }
        return message.name == "Agent:check" ? this.#check(el, data) : this.#pick(el, data);
      }
    }
    return undefined;
  }
}
