import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, serve, skip } from "./harness.js";

let browser, server, sw;

const para = (i) => `<p>Paragraph ${i}. ` + "The quick brown fox jumps over the lazy dog. ".repeat(4) + "</p>";
const nav = `<nav>${Array.from({ length: 20 }, (_, i) => `<a href="/l${i}">Link ${i}</a>`).join(" ")}</nav>`;
const ARTICLE = `<!doctype html><title>A long read</title><style>body{color:red}</style>
  ${nav}<article><h1>A long read</h1>${[1, 2, 3, 4, 5].map(para).join("")}</article>
  <footer>Footer text with <a href="/f">a link</a></footer>`;
const SHORT = `<!doctype html><title>Short</title><p>${"x".repeat(100)}</p>`;

before(async () => {
  if (skip) return;
  server = await serve({
    "/article": { body: ARTICLE },
    "/strict": { body: ARTICLE, headers: { "content-security-policy": "style-src 'none'" } },
    "/short": { body: SHORT },
  });
  browser = await launch();
  sw = await browser.extensionWorker();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

let n = 0;
async function openAndRead(path) {
  const host = `read${++n}.test`;
  const p = await browser.newPage(server.url(host, path));
  const tabId = await browser.evaluate(sw,
    `chrome.tabs.query({}).then(ts => ts.find(t => t.url?.includes("//${host}:")).id)`);
  const result = await browser.evaluate(sw, `self.tranduil.toggleReader(${tabId})`);
  return { p, tabId, result };
}

test("an article becomes the reading page: every paragraph, no navigation", { skip }, async () => {
  const { p, result } = await openAndRead("/article");
  assert.equal(result, "read");
  const text = await browser.evaluate(p, "document.getElementById('office-reader').innerText");
  for (const i of [1, 2, 3, 4, 5]) assert.match(text, new RegExp(`Paragraph ${i}\\.`));
  assert.doesNotMatch(text, /Link 7|Footer text/);
  assert.equal(await browser.evaluate(p, "document.querySelectorAll('nav').length"), 0);
});

test("toggling again brings the page back", { skip }, async () => {
  const { p, tabId } = await openAndRead("/article");
  await browser.evaluate(sw, `self.tranduil.toggleReader(${tabId})`);
  await browser.waitFor(p, "document.querySelectorAll('nav').length === 1 && !document.getElementById('office-reader')");
});

test("a page with too little prose is left alone", { skip }, async () => {
  const { p, result } = await openAndRead("/short");
  assert.equal(result, "none");
  assert.equal(await browser.evaluate(p, "document.getElementById('office-reader')"), null);
});

test("the reading page is styled even where the site's CSP refuses styles", { skip }, async () => {
  const { p, result } = await openAndRead("/strict");
  assert.equal(result, "read");
  assert.equal(await browser.evaluate(p,
    "getComputedStyle(document.getElementById('office-reader')).maxWidth"), "684px");
});
