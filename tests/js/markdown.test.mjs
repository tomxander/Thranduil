// A .md file as a page, as Search's Markdown (Markdown.swift).
// Run: node --test tests/js/markdown.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { render, inline, safeUrl, slug } from "../../zen/markdown/tranduil-markdown.sys.mjs";

const html = text => render(text).html;

test("headings, with GitHub's anchors, and the first one is the title", () => {
  const page = render("# Hello World\n\nText\n\n## Part two");
  assert.equal(page.title, "Hello World");
  assert.match(page.html, /<h1 id="hello-world">Hello World<\/h1>/);
  assert.match(page.html, /<h2 id="part-two">Part two<\/h2>/);
  assert.equal(render("no heading", "notes.md").title, "notes.md");
  assert.match(html("Title\n=====\n"), /<h1 id="title">Title<\/h1>/);
});

test("paragraphs, emphasis, strong, strikethrough, code", () => {
  assert.equal(html("one\ntwo\n\nthree"), "<p>one\ntwo</p>\n<p>three</p>");
  assert.equal(inline("*a* and **b** and ~~c~~ and `d*e*`"), "<em>a</em> and <strong>b</strong> and <del>c</del> and <code>d*e*</code>");
  assert.equal(inline("snake_case_name stays"), "snake_case_name stays");
});

test("nothing in the source becomes markup: raw HTML is text", () => {
  assert.equal(html("<script>alert(1)</script>"), "<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>");
  assert.equal(inline("[x](javascript:alert(1))"), "x");
  assert.equal(inline('[x](https://a.com/?a=1&b="2")'), '<a href="https://a.com/?a=1&amp;b=&quot;2&quot;">x</a>');
});

test("only web, mail, anchors and files beside this one", () => {
  assert.equal(safeUrl("https://example.com"), "https://example.com");
  assert.equal(safeUrl("mailto:a@b.c"), "mailto:a@b.c");
  assert.equal(safeUrl("#part"), "#part");
  assert.equal(safeUrl("docs/notes.md"), "docs/notes.md");
  assert.equal(safeUrl("../secret.txt"), null);
  assert.equal(safeUrl("/etc/passwd"), null);
  assert.equal(safeUrl("file:///C:/x"), null);
  assert.equal(safeUrl("data:text/html,x"), null);
});

test("links, pictures and bare addresses", () => {
  assert.equal(inline("[Search](https://example.com)"), '<a href="https://example.com">Search</a>');
  assert.equal(inline("![logo](img/logo.png)"), '<img src="img/logo.png" alt="logo">');
  assert.equal(inline("see https://example.com/a."), 'see <a href="https://example.com/a">https://example.com/a</a>.');
  assert.equal(inline("<https://example.com>"), '<a href="https://example.com">https://example.com</a>');
});

test("fenced code keeps its text exactly, escaped", () => {
  assert.equal(html("```js\nlet a = 1 < 2;\n*not em*\n```"), '<pre><code class="language-js">let a = 1 &lt; 2;\n*not em*</code></pre>');
});

test("lists, nested, numbered from where they start, and task lists", () => {
  assert.equal(html("- a\n- b\n  - c"), "<ul><li>a</li><li>b\n<ul><li>c</li></ul></li></ul>");
  assert.equal(html("3. three\n4. four"), '<ol start="3"><li>three</li><li>four</li></ol>');
  assert.equal(html("- [ ] todo\n- [x] done"), '<ul><li><input type="checkbox" disabled> todo</li><li><input type="checkbox" checked disabled> done</li></ul>');
});

test("quotes, rules and tables", () => {
  assert.equal(html("> said\n> here"), "<blockquote><p>said\nhere</p></blockquote>");
  assert.equal(html("---"), "<hr>");
  assert.equal(html("| a | b |\n|:--|--:|\n| 1 | 2 |"),
    '<div class="wide"><table><thead><tr><th style="text-align:left">a</th><th style="text-align:right">b</th></tr></thead>' +
    '<tbody><tr><td style="text-align:left">1</td><td style="text-align:right">2</td></tr></tbody></table></div>');
});

test("front matter is left out", () => {
  assert.equal(render("---\ntitle: x\n---\n# Real").title, "Real");
});

test("slugs", () => {
  assert.equal(slug("What's New in 2.0?"), "whats-new-in-20");
});

// A site's own Markdown, as Search's (RemoteMarkdown.accepts).
import { isMarkdown } from "../../zen/markdown/tranduil-markdown.sys.mjs";

test("a page is drawn as Markdown when it says it is one, or is plain text named .md", () => {
  assert.equal(isMarkdown("https:", "text/markdown", "/docs/a"), true);
  assert.equal(isMarkdown("http:", "text/x-markdown", "/c"), true);
  assert.equal(isMarkdown("https:", "text/plain", "/README.md"), true);
  assert.equal(isMarkdown("https:", "text/plain", "/notes.MARKDOWN"), true);
  assert.equal(isMarkdown("https:", "text/plain", "/notes.txt"), false);
  assert.equal(isMarkdown("https:", "text/html", "/a.md"), false);
  // From this PC: any text file named .md, as before.
  assert.equal(isMarkdown("file:", "text/plain", "/C:/x/notes.md"), true);
  assert.equal(isMarkdown("file:", "text/plain", "/C:/x/notes.txt"), false);
  assert.equal(isMarkdown("ftp:", "text/markdown", "/a.md"), false);
});

test("on the web, a link may go anywhere on the site; still never a script", () => {
  const web = text => render(text, "a.md", { web: true }).html;
  assert.match(web("[up](../guide.md) [root](/docs)"), /href="\.\.\/guide\.md".*href="\/docs"/);
  assert.doesNotMatch(web("[x](javascript:alert(1))"), /href/);
  assert.doesNotMatch(web("[x](data:text/html,hi)"), /href/);
  // From this PC, a link still never climbs out of the folder.
  assert.doesNotMatch(html("[up](../guide.md)"), /href/);
});

// Reading mode's twin, as Search's (Reader.swift's `twin`).
import { twinPlaces, twinFits } from "../../zen/markdown/tranduil-markdown.sys.mjs";

test("the twin: a link the page names first, then the address with .md, never another site", () => {
  const page = "https://docs.example.com/guide/start?x=1#top";
  assert.deepEqual(twinPlaces(page, [{ type: "text/markdown", href: "https://docs.example.com/guide/start.md" }]), [
    { url: "https://docs.example.com/guide/start.md", named: true, patience: 5000 },
    { url: "https://docs.example.com/guide/start.md?x=1", named: false, patience: 1500 },
  ]);
  // Another site's, or a link of another type, is not the site's say-so.
  assert.deepEqual(twinPlaces(page, [{ type: "text/markdown", href: "https://other.example/x.md" },
    { type: "application/rss+xml", href: "/feed" }]).map(p => p.url), ["https://docs.example.com/guide/start.md?x=1"]);
  // A folder's address asks for its index.
  assert.deepEqual(twinPlaces("https://a.example/docs/", []).map(p => p.url), ["https://a.example/docs/index.html.md"]);
  // Only the first named link is tried.
  assert.equal(twinPlaces(page, [{ type: "text/markdown", href: "/a.md" }, { type: "text/x-markdown", href: "/b.md" }])
    .filter(p => p.named).length, 1);
  // A page already ending .md, or not on the web, has no guess.
  assert.deepEqual(twinPlaces("https://a.example/x.md", []), []);
  assert.deepEqual(twinPlaces("file:///C:/x.html", []), []);
});

test("an answer counts only when it says it is Markdown, or plain text for a named link", () => {
  assert.equal(twinFits({ ok: true, type: "text/markdown; charset=utf-8", text: "# Hi" }, false), true);
  assert.equal(twinFits({ ok: true, type: "text/plain", text: "# Hi" }, false), false);
  assert.equal(twinFits({ ok: true, type: "text/plain", text: "# Hi" }, true), true);
  assert.equal(twinFits({ ok: false, type: "text/markdown", text: "# Hi" }, true), false);
  assert.equal(twinFits({ ok: true, type: "text/markdown", text: "<!DOCTYPE html><p>404" }, true), false);
  assert.equal(twinFits({ ok: true, type: "text/html", text: "# Hi" }, true), false);
});

// Editing a .md file from this PC, as Search's (MarkdownDocument.swift).
import { forEditing, forSaving, sameBytes, EDIT_LARGEST, splitsSideBySide } from "../../zen/markdown/tranduil-markdown.sys.mjs";

const bytes = text => new TextEncoder().encode(text);

test("a file opened for editing: its text, its BOM and its line endings remembered", () => {
  assert.deepEqual(forEditing(bytes("# A\nb\n")), { text: "# A\nb\n", bom: false, ending: null });
  const bom = new Uint8Array([0xef, 0xbb, 0xbf, ...bytes("x\r\ny\r\n")]);
  assert.deepEqual(forEditing(bom), { text: "x\ny\n", bom: true, ending: "\r\n" });
  assert.deepEqual(forEditing(bytes("x\ry\r")), { text: "x\ny\n", bom: false, ending: "\r" });
});

test("a file that isn't UTF-8 text, or is too large, isn't edited", () => {
  assert.equal(forEditing(new Uint8Array([0x61, 0xff, 0x62])).error, "The document must be UTF-8 text without NUL characters.");
  assert.equal(forEditing(bytes("a\0b")).error, "The document must be UTF-8 text without NUL characters.");
  assert.equal(EDIT_LARGEST, 5 * 1024 * 1024);
  assert.equal(forEditing(new Uint8Array(EDIT_LARGEST + 1).fill(0x61)).error, "This document exceeds the 5 MiB editing limit.");
});

test("saved as it came: BOM kept, Return follows the file's own line endings", () => {
  assert.deepEqual([...forSaving("x\ny\n", { bom: false, ending: null })], [...bytes("x\ny\n")]);
  assert.deepEqual([...forSaving("x\ny", { bom: true, ending: "\r\n" })], [0xef, 0xbb, 0xbf, ...bytes("x\r\ny")]);
  assert.deepEqual([...forSaving("x\ny", { bom: false, ending: "\r" })], [...bytes("x\ry")]);
  // Opened and saved untouched: the same bytes.
  const file = new Uint8Array([0xef, 0xbb, 0xbf, ...bytes("é\r\nü\r\n")]);
  const open = forEditing(file);
  assert.ok(sameBytes(forSaving(open.text, open), file));
  assert.ok(!sameBytes(bytes("a"), bytes("b")));
  assert.throws(() => forSaving("a\0", { bom: false, ending: null }), /NUL/);
});

test("source and preview side by side from 720 wide, as Search's", () => {
  assert.equal(splitsSideBySide(720), true);
  assert.equal(splitsSideBySide(719), false);
});
