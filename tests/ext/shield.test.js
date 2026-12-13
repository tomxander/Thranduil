import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, serve, skip } from "./harness.js";

let browser, server, sw;

before(async () => {
  if (skip) return;
  server = await serve({
    "/x.js": { body: "window.trackerRan = true;", type: "text/javascript" },
    // The same page on every test host; the tracker is a third party on all of them.
    "/": () => ({
      body: `<!doctype html><title>t</title>
        <div class="adsbygoogle" id="slot">ad</div>
        <div class="ad" id="plain">not an ad here</div>
        <script src="${server.url("doubleclick.net", "/x.js")}"></script>`,
    }),
  });
  browser = await launch();
  sw = await browser.extensionWorker();
  await browser.waitFor(sw, "self.shieldApplied === true");
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function visit(host) {
  server.requests.length = 0;
  const p = await browser.newPage();
  await browser.goto(p, server.url(host, "/"));
  return p;
}

const trackerRequested = () => server.requests.some((r) => r.startsWith("doubleclick.net"));

test("a third-party tracker is blocked before the request is made", { skip }, async () => {
  const p = await visit("site.test");
  assert.ok(server.requests.includes("site.test/"));
  assert.ok(!trackerRequested(), server.requests.join(" "));
  assert.equal(await browser.evaluate(p, "window.trackerRan === true"), false);
});

test("ad slots are hidden; a plain .ad elsewhere is not", { skip }, async () => {
  const p = await visit("site.test");
  assert.equal(await browser.evaluate(p, "getComputedStyle(slot).display"), "none");
  assert.equal(await browser.evaluate(p, "getComputedStyle(plain).display"), "block");
});

test("paused on a site: its subdomains load trackers and show slots", { skip }, async () => {
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.shield.paused": ["site.test"]})`);
  await browser.waitFor(sw, `chrome.declarativeNetRequest.getDynamicRules().then(r => r.length === 1)`);
  const p = await visit("news.site.test");
  assert.ok(trackerRequested(), server.requests.join(" "));
  assert.equal(await browser.evaluate(p, "getComputedStyle(slot).display"), "block");
  await visit("other.test");
  assert.ok(!trackerRequested(), "another site is still blocked");
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.shield.paused": []})`);
  await browser.waitFor(sw, `chrome.declarativeNetRequest.getDynamicRules().then(r => r.length === 0)`);
});

test("with the blocker off, nothing is blocked or hidden", { skip }, async () => {
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.shield": false})`);
  await browser.waitFor(sw, `chrome.declarativeNetRequest.getEnabledRulesets().then(r => r.length === 0)`);
  const p = await visit("site.test");
  assert.ok(trackerRequested());
  assert.equal(await browser.evaluate(p, "getComputedStyle(slot).display"), "block");
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.shield": true})`);
  await browser.waitFor(sw, `chrome.declarativeNetRequest.getEnabledRulesets().then(r => r.length === 1)`);
});

test("a pasted address in the paused list pauses that site and leaves hiding on elsewhere", { skip }, async () => {
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.shield.paused": ["https://www.site.test/page"]})`);
  await browser.waitFor(sw, `chrome.declarativeNetRequest.getDynamicRules().then(r =>
    r.length === 1 && r[0].condition.requestDomains[0] === "site.test")`);
  const count = await browser.evaluate(sw, "chrome.scripting.getRegisteredContentScripts().then(r => r.filter(s => s.id.startsWith('shield-')).length)");
  assert.ok(count >= 9, `shield scripts registered: ${count}`);
  const p = await visit("other.test");
  assert.equal(await browser.evaluate(p, "getComputedStyle(slot).display"), "none");
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.shield.paused": []})`);
  await browser.waitFor(sw, `chrome.declarativeNetRequest.getDynamicRules().then(r => r.length === 0)`);
});
