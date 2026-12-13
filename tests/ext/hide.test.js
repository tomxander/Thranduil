import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, serve, skip } from "./harness.js";

let browser, server, sw;

// The page records #ad's display when the document is parsed, before load: hidden must already
// be hidden then, not removed after it was seen. That holds with the worker running and the body
// arriving 50 ms after the head, as over a network. The first page after the browser starts, or
// one served almost instantly, can show a hidden element until it has loaded (see the M2 rulings);
// by load it is hidden on every page.
const HEAD = `<!doctype html><title>t</title>
  <script>document.addEventListener("DOMContentLoaded", () => {
    window.atParse = getComputedStyle(document.getElementById("ad")).display; });</script>`;
const BODY = `<div id="ad" style="width:200px;height:100px;background:red">ad</div>
  <p id="text">text</p>`;
const PAGE = HEAD + BODY;

before(async () => {
  if (skip) return;
  server = await serve({
    "/": { body: PAGE },
    "/net": { chunks: [HEAD, 50, BODY] },
    "/strict": { body: PAGE, headers: { "content-security-policy": "style-src 'none'" } },
  });
  browser = await launch();
  sw = await browser.extensionWorker();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const set = (items) => browser.evaluate(sw, `chrome.storage.local.set(${JSON.stringify(items)})`);
const veilFor = (site, selector) => browser.evaluate(sw,
  `self.tranduil.saveVeils(${JSON.stringify(site)}, [{selector: ${JSON.stringify(selector)}, label: "x"}])`);

test("the first page after start has its hidden element hidden by the time it has loaded", { skip }, async () => {
  await veilFor("first.test", "#ad");
  const p = await browser.newPage(server.url("first.test", "/"));
  await browser.waitFor(p, "document.readyState === 'complete'");
  await browser.waitFor(p, "getComputedStyle(ad).display === 'none'", 2000);
});

test("a hidden element is hidden before the page has finished parsing", { skip }, async () => {
  await veilFor("site.test", "#ad");
  await browser.newPage(server.url("warm.test", "/"));  // the worker running, as in normal browsing
  const p = await browser.newPage(server.url("www.site.test", "/net"));
  assert.equal(await browser.evaluate(p, "window.atParse"), "none");
  assert.equal(await browser.evaluate(p, "getComputedStyle(text).display"), "block");
});

test("hiding works on a page whose CSP refuses styles", { skip }, async () => {
  await veilFor("strict.test", "#ad");
  const p = await browser.newPage(server.url("strict.test", "/strict"));
  assert.equal(await browser.evaluate(p, "getComputedStyle(ad).display"), "none");
});

test("restoring shows it again on the open page", { skip }, async () => {
  await veilFor("live.test", "#ad");
  const p = await browser.newPage(server.url("live.test", "/"));
  assert.equal(await browser.evaluate(p, "getComputedStyle(ad).display"), "none");
  await browser.evaluate(sw, `self.tranduil.saveVeils("live.test", [])`);
  await browser.waitFor(p, "getComputedStyle(ad).display === 'block'");
});

test("the site's own CSS applies, and changes live", { skip }, async () => {
  await set({ "style.css.test": "body { color: rgb(1, 2, 3) }" });
  const p = await browser.newPage(server.url("css.test", "/"));
  assert.equal(await browser.evaluate(p, "getComputedStyle(document.body).color"), "rgb(1, 2, 3)");
  await set({ "style.css.test": "body { color: rgb(4, 5, 6) }" });
  await browser.waitFor(p, "getComputedStyle(document.body).color === 'rgb(4, 5, 6)'");
});

test("with Hide anything off, nothing is hidden", { skip }, async () => {
  await veilFor("off.test", "#ad");
  await set({ "setting.hiding": false });
  const p = await browser.newPage(server.url("off.test", "/"));
  assert.equal(await browser.evaluate(p, "getComputedStyle(ad).display"), "block");
  await set({ "setting.hiding": true });
  await browser.waitFor(p, "getComputedStyle(ad).display === 'none'");
});

test("the picker hides what is clicked and keeps it for the site", { skip }, async () => {
  const p = await browser.newPage(server.url("pick.test", "/"));
  const tabId = await browser.evaluate(sw,
    `chrome.tabs.query({}).then(ts => ts.find(t => t.url?.includes("pick.test")).id)`);
  assert.equal(await browser.evaluate(sw, `self.tranduil.startPicker(${tabId})`), true);
  const box = await browser.evaluate(p, `(() => { const r = ad.getBoundingClientRect();
    return {x: r.x + r.width / 2, y: r.y + r.height / 2}; })()`);
  const mouse = (type, extra = {}) => browser.cdp.send("Input.dispatchMouseEvent",
    { type, x: box.x, y: box.y, button: "left", ...extra }, p.sessionId);
  await mouse("mouseMoved", { button: "none" });
  await new Promise((r) => setTimeout(r, 200));
  await mouse("mousePressed", { clickCount: 1 });
  await mouse("mouseReleased", { clickCount: 1 });
  const stored = await browser.waitFor(sw,
    `chrome.storage.local.get("hidden.pick.test").then(r => r["hidden.pick.test"])`);
  assert.equal(stored[0].selector, "#ad");
  await browser.waitFor(p, "getComputedStyle(ad).display === 'none'");
});

test("a pick in a private tab hides it there and is kept nowhere", { skip }, async () => {
  const p = await browser.newPage(server.url("private.test", "/"));
  const tabId = await browser.evaluate(sw,
    `chrome.tabs.query({}).then(ts => ts.find(t => t.url?.includes("private.test")).id)`);
  await browser.evaluate(sw, `self.tranduil.onVeil({selector: "#ad", label: "x"},
    {tab: {id: ${tabId}, incognito: true, url: "${server.url("private.test", "/")}"}, frameId: 0})`);
  await browser.waitFor(p, "getComputedStyle(ad).display === 'none'");
  assert.deepEqual(await browser.evaluate(sw, `chrome.storage.local.get("hidden.private.test")`), {});
});

test("Darken this site in a private tab is kept nowhere", { skip }, async () => {
  await browser.newPage(server.url("dark-private.test", "/"));
  const tabId = await browser.evaluate(sw,
    `chrome.tabs.query({}).then(ts => ts.find(t => t.url?.includes("dark-private.test")).id)`);
  await browser.evaluate(sw, `self.tranduil.chooseDusk({id: ${tabId}, incognito: true,
    url: "${server.url("dark-private.test", "/")}"}, true)`);
  const sites = await browser.evaluate(sw, `chrome.storage.local.get("dusk.sites").then(r => r["dusk.sites"] ?? {})`);
  assert.equal(sites["dark-private.test"], undefined);
});
