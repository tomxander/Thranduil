/* Tranduil: Markdown turned into the HTML a .md file is shown as, as Search's Markdown
 * (Markdown.swift): CommonMark and the GitHub additions people actually write (tables,
 * strikethrough, task lists, bare links), close enough rather than to the letter. Nothing from the
 * Markdown reaches the page as markup of its own: every piece of text is escaped, raw HTML in the
 * source is shown as text, and every address must be a web, mail or same-folder one.
 * Search is MIT licensed: Copyright (c) 2026 Office Commun (see LICENSES/search.txt). */

export function escape(text) {
  return String(text).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

function unescape(text) {
  return String(text).replace(/&quot;/g, "\"").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");
}

/** Whether the page being drawn came from the web: set by render() for the length of one draw. */
let onWeb = false;

/** An address a link or a picture may have: the web, mail, an anchor, or a file beside this one.
 *  On a web page (`web`), any address on its own site too, as Search's Markdown.address(base:). */
export function safeUrl(url, web = onWeb) {
  const u = String(url ?? "").trim();
  if (/^(https?:|mailto:)/i.test(u) || u.startsWith("#")) {
    return u;
  }
  if (web) {
    return /^[a-z][a-z0-9+.-]*:/i.test(u) || u.startsWith("\\") ? null : u;
  }
  // No scheme at all, and not climbing out of the folder: a file beside this one.
  if (!/^[a-z][a-z0-9+.-]*:/i.test(u) && !u.startsWith("/") && !u.startsWith("\\") && !u.split(/[\\/]/).includes("..")) {
    return u;
  }
  return null;
}

/** A heading's anchor: its words in lower case, joined by hyphens, as GitHub makes them. */
export function slug(text) {
  return String(text).toLowerCase().trim().replace(/<[^>]*>/g, "").replace(/[^\p{L}\p{N}\s-]/gu, "").replace(/\s+/g, "-");
}

/** Text inside a block: code spans, links, pictures, emphasis, strikethrough, bare links. */
export function inline(source) {
  const codes = [];
  // Code first, so nothing inside it is read as anything else.
  let text = String(source).replace(/(`+)([\s\S]*?[^`])\1(?!`)/g, (_, ticks, code) => {
    codes.push(`<code>${escape(code.trim())}</code>`);
    return `\u0000${codes.length - 1}\u0000`;
  });
  text = escape(text);
  // Pictures, then links: [words](address "title").
  text = text.replace(/!\[([^\]]*)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+&quot;[^&]*&quot;)?\)/g, (all, alt, url) => {
    const safe = safeUrl(unescape(url));
    return safe ? `<img src="${escape(safe)}" alt="${alt}">` : alt;
  });
  text = text.replace(/\[([^\]]+)\]\(((?:[^()\s]|\([^()\s]*\))+)(?:\s+&quot;[^&]*&quot;)?\)/g, (all, words, url) => {
    const safe = safeUrl(unescape(url));
    return safe ? `<a href="${escape(safe)}">${words}</a>` : words;
  });
  // <https://…> and bare web addresses not already in a link.
  text = text.replace(/&lt;((?:https?:\/\/|mailto:)[^\s&]+)&gt;/g, (all, url) => `<a href="${url}">${url}</a>`);
  text = text.replace(/(^|[\s(])(https?:\/\/[^\s<)]+[^\s<).,;:!?'"])/g, (all, before, url) => `${before}<a href="${url}">${url}</a>`);
  text = text.replace(/(\*\*|__)(?=\S)([\s\S]*?\S)\1/g, "<strong>$2</strong>");
  text = text.replace(/(^|[^\w*])\*(?=\S)([^*]*?\S)\*(?!\*)/g, "$1<em>$2</em>");
  text = text.replace(/(^|[^\w_])_(?=\S)([^_]*?\S)_(?![\w_])/g, "$1<em>$2</em>");
  text = text.replace(/~~(?=\S)([\s\S]*?\S)~~/g, "<del>$1</del>");
  // A line ending in two spaces or a backslash breaks there.
  text = text.replace(/(?: {2,}|\\)\n/g, "<br>\n");
  return text.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[Number(i)]);
}

const FENCE = /^ {0,3}(`{3,}|~{3,})\s*([^`\s]*)/;
const HEADING = /^ {0,3}(#{1,6})(?:\s+(.*?))?\s*#*\s*$/;
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const BULLET = /^(\s*)([-*+])\s+(.*)$/;
const NUMBER = /^(\s*)(\d{1,9})[.)]\s+(.*)$/;
const QUOTE = /^ {0,3}>\s?(.*)$/;
const TABLE_RULE = /^\s*\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?\s*$/;

function cells(line) {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map(c => c.trim().replace(/\\\|/g, "|"));
}

function blank(line) {
  return !line.trim();
}

function startsBlock(line) {
  return FENCE.test(line) || HEADING.test(line) || RULE.test(line) || BULLET.test(line) || NUMBER.test(line) || QUOTE.test(line);
}

/** A list: its items by indentation, each item's own lines rendered as blocks. */
function list(lines, start) {
  const first = BULLET.exec(lines[start]) ?? NUMBER.exec(lines[start]);
  const indent = first[1].length;
  const ordered = !BULLET.test(lines[start]);
  const items = [];
  let i = start;
  let loose = false;
  while (i < lines.length) {
    const m = (ordered ? NUMBER : BULLET).exec(lines[i]);
    if (!m || m[1].length != indent) {
      break;
    }
    const body = [m[3]];
    i++;
    while (i < lines.length) {
      const line = lines[i];
      if (blank(line)) {
        const next = lines[i + 1];
        if (next != null && (next.length - next.trimStart().length > indent) && !blank(next)) {
          loose = true;
          body.push("");
          i++;
          continue;
        }
        break;
      }
      const own = (ordered ? NUMBER : BULLET).exec(line);
      if (own && own[1].length == indent) {
        break;
      }
      if (line.length - line.trimStart().length <= indent && startsBlock(line)) {
        break;
      }
      body.push(line.slice(Math.min(indent + 2, line.length - line.trimStart().length)));
      i++;
    }
    items.push(body);
    if (blank(lines[i] ?? "x") && ((ordered ? NUMBER : BULLET).exec(lines[i + 1] ?? "")?.[1].length == indent)) {
      loose = true;
      i++;
    }
  }
  const tag = ordered ? "ol" : "ul";
  const startAt = ordered && Number(first[2]) != 1 ? ` start="${Number(first[2])}"` : "";
  const html = items.map(body => {
    let task = "";
    const box = /^\[([ xX])\]\s+/.exec(body[0]);
    if (!ordered && box) {
      body[0] = body[0].slice(box[0].length);
      task = box[1] == " " ? "<input type=\"checkbox\" disabled> " : "<input type=\"checkbox\" checked disabled> ";
    }
    let inner = blocks(body);
    if (!loose) {
      inner = inner.replace(/^<p>([\s\S]*?)<\/p>/, "$1");
    }
    return `<li>${task}${inner}</li>`;
  }).join("");
  return { html: `<${tag}${startAt}>${html}</${tag}>`, next: i };
}

/** Lines into blocks: headings, fenced code, quotes, lists, tables, rules and paragraphs. */
export function blocks(lines) {
  const out = [];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (blank(line)) {
      i++;
      continue;
    }
    let m;
    if ((m = FENCE.exec(line))) {
      const fence = m[1];
      const lang = m[2];
      const code = [];
      i++;
      while (i < lines.length && !lines[i].trimStart().startsWith(fence)) {
        code.push(lines[i]);
        i++;
      }
      i++;
      const kind = lang ? ` class="language-${escape(lang)}"` : "";
      out.push(`<pre><code${kind}>${escape(code.join("\n"))}</code></pre>`);
      continue;
    }
    if ((m = HEADING.exec(line))) {
      const level = m[1].length;
      const text = inline(m[2] ?? "");
      out.push(`<h${level} id="${escape(slug(m[2] ?? ""))}">${text}</h${level}>`);
      i++;
      continue;
    }
    if (RULE.test(line)) {
      out.push("<hr>");
      i++;
      continue;
    }
    if (QUOTE.test(line)) {
      const inner = [];
      while (i < lines.length && !blank(lines[i]) && (QUOTE.test(lines[i]) || !startsBlock(lines[i]))) {
        inner.push(QUOTE.exec(lines[i])?.[1] ?? lines[i]);
        i++;
      }
      out.push(`<blockquote>${blocks(inner)}</blockquote>`);
      continue;
    }
    if (BULLET.test(line) || NUMBER.test(line)) {
      const made = list(lines, i);
      out.push(made.html);
      i = made.next;
      continue;
    }
    if (line.includes("|") && TABLE_RULE.test(lines[i + 1] ?? "") && (lines[i + 1] ?? "").includes("-")) {
      const head = cells(line);
      const aligns = cells(lines[i + 1]).map(c => c.startsWith(":") && c.endsWith(":") ? "center" : c.endsWith(":") ? "right" : c.startsWith(":") ? "left" : "");
      const cell = (tag, text, n) => `<${tag}${aligns[n] ? ` style="text-align:${aligns[n]}"` : ""}>${inline(text)}</${tag}>`;
      i += 2;
      const rows = [];
      while (i < lines.length && !blank(lines[i]) && lines[i].includes("|")) {
        const row = cells(lines[i]);
        rows.push(`<tr>${head.map((_, n) => cell("td", row[n] ?? "", n)).join("")}</tr>`);
        i++;
      }
      out.push(`<div class="wide"><table><thead><tr>${head.map((h, n) => cell("th", h, n)).join("")}</tr></thead><tbody>${rows.join("")}</tbody></table></div>`);
      continue;
    }
    // A paragraph, or a heading underlined with = or -.
    const para = [];
    while (i < lines.length && !blank(lines[i]) && !(para.length && startsBlock(lines[i]))) {
      if (para.length && /^ {0,3}(=+|-+)\s*$/.test(lines[i])) {
        const level = lines[i].trim()[0] == "=" ? 1 : 2;
        const text = para.join("\n");
        out.push(`<h${level} id="${escape(slug(text))}">${inline(text)}</h${level}>`);
        para.length = 0;
        i++;
        break;
      }
      para.push(lines[i].replace(/^ {1,3}/, ""));
      i++;
    }
    if (para.length) {
      out.push(`<p>${inline(para.join("\n"))}</p>`);
    }
  }
  return out.join("\n");
}

/** A Markdown file as a page: its body's HTML and its title, the first heading or the file's name.
 * Front matter (--- … --- at the top) is left out. */
export function render(text, fileName = "", { web = false } = {}) {
  onWeb = !!web;
  try {
    return draw(text, fileName);
  } finally {
    onWeb = false;
  }
}

/** Whether a page is drawn as Markdown (Search's RemoteMarkdown.accepts, LocalMarkdown.accepts): on
 *  the web, an answer that says it is Markdown, or plain text whose address ends .md or .markdown;
 *  from this PC, a text file so named. */
export function isMarkdown(protocol, contentType, path) {
  const type = String(contentType ?? "").toLowerCase().split(";")[0].trim();
  const named = /\.(md|markdown)$/i.test(String(path ?? ""));
  if (protocol == "file:") {
    return named && type.startsWith("text/");
  }
  if (protocol != "http:" && protocol != "https:") {
    return false;
  }
  return type == "text/markdown" || type == "text/x-markdown" || (type == "text/plain" && named);
}

function draw(text, fileName) {
  let lines = String(text).replace(/\r\n?/g, "\n").replace(/\t/g, "    ").split("\n");
  if (lines[0]?.trim() == "---") {
    const end = lines.indexOf("---", 1);
    if (end > 0) {
      lines = lines.slice(end + 1);
    }
  }
  const html = blocks(lines);
  const heading = /<h1[^>]*>([\s\S]*?)<\/h1>/.exec(html);
  const title = heading ? heading[1].replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, "\"") : fileName;
  return { title, html };
}

const MARKDOWN_TYPES = ["text/markdown", "text/x-markdown"];

function kind(type) {
  return String(type ?? "").toLowerCase().split(";")[0].trim();
}

/** Where reading mode looks for a page's own Markdown, in order (Reader.swift's `twin`): the first
 *  link the page names as its Markdown alternate, then the same address with .md on the end, which
 *  llms.txt proposed and docs sites took up. Only the page's own origin is asked. */
export function twinPlaces(pageUrl, links) {
  let page;
  try {
    page = new URL(pageUrl);
  } catch (e) {
    return [];
  }
  if (page.protocol != "http:" && page.protocol != "https:") {
    return [];
  }
  const places = [];
  for (const link of links ?? []) {
    if (!MARKDOWN_TYPES.includes(kind(link.type))) {
      continue;
    }
    let url;
    try {
      url = new URL(link.href, page);
    } catch (e) {
      continue;
    }
    if (url.origin == page.origin && /^https?:$/.test(url.protocol)) {
      places.push({ url: url.href, named: true, patience: 5000 });
      break;
    }
  }
  // Most sites have none, so the guess is kept short: the reader shouldn't wait on an address
  // that was only ever a guess.
  const guess = new URL(page);
  guess.hash = "";
  if (!/\.(md|markdown)$/i.test(guess.pathname)) {
    guess.pathname += guess.pathname.endsWith("/") ? "index.html.md" : ".md";
    places.push({ url: guess.href, named: false, patience: 1500 });
  }
  return places;
}

/** Whether an answer is the page's Markdown: OK, saying it is Markdown (plain text will do for a
 *  link the page named), not an HTML page, and not too long to draw. */
export function twinFits({ ok, type, text }, named) {
  const t = kind(type);
  const fits = MARKDOWN_TYPES.includes(t) || (named && t == "text/plain");
  return !!ok && fits && typeof text == "string" && text.length <= 4000000 && !/^\s*<(!doctype|html)/i.test(text);
}

/* ---------- editing a file from this PC (MarkdownDocument.swift) ---------- */

/** The largest file edited, 5 MiB, as Search's. */
export const EDIT_LARGEST = 5 * 1024 * 1024;
const NOT_TEXT = "The document must be UTF-8 text without NUL characters.";
const TOO_LARGE = "This document exceeds the 5 MiB editing limit.";
const BOM = [0xef, 0xbb, 0xbf];

/** A file's bytes made ready to edit: its text with Return as "\n", whether it began with a BOM, and
 *  the line ending it uses ("\r\n", "\r", or null for "\n"), so a save writes it back as it came.
 *  A text box only knows "\n": a file mixing endings is saved with the one it uses most. */
export function forEditing(bytes) {
  if (bytes.length > EDIT_LARGEST) {
    return { error: TOO_LARGE };
  }
  const bom = bytes.length >= 3 && BOM.every((b, i) => bytes[i] == b);
  let text;
  try {
    text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bom ? bytes.subarray(3) : bytes);
  } catch (e) {
    return { error: NOT_TEXT };
  }
  if (text.includes("\0")) {
    return { error: NOT_TEXT };
  }
  const pairs = (text.match(/\r\n/g) ?? []).length;
  const returns = (text.match(/\r(?!\n)/g) ?? []).length;
  const feeds = (text.match(/(?<!\r)\n/g) ?? []).length;
  let ending = null;
  if (pairs || returns) {
    const most = Math.max(pairs, returns, feeds);
    ending = most == feeds ? null : most == pairs ? "\r\n" : "\r";
  }
  return { text: text.replace(/\r\n?/g, "\n"), bom, ending };
}

/** The text to write: the file's own line endings and BOM put back. Throws Search's words. */
export function forSaving(text, { bom, ending }) {
  if (text.includes("\0")) {
    throw new Error(NOT_TEXT);
  }
  const disk = ending ? text.replace(/\r?\n/g, ending) : text;
  const body = new TextEncoder().encode(disk);
  if (body.length + (bom ? 3 : 0) > EDIT_LARGEST) {
    throw new Error(TOO_LARGE);
  }
  if (!bom) {
    return body;
  }
  const out = new Uint8Array(body.length + 3);
  out.set(BOM);
  out.set(body, 3);
  return out;
}

export function sameBytes(a, b) {
  if (a.length != b.length) {
    return false;
  }
  for (let i = 0; i < a.length; i++) {
    if (a[i] != b[i]) {
      return false;
    }
  }
  return true;
}

/** Source and preview side by side when the tab is this wide (LocalMarkdownView.swift: 720). */
export function splitsSideBySide(width) {
  return width >= 720;
}
