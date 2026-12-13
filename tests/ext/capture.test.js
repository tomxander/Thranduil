import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import { join } from "node:path";
import { after, before, test } from "node:test";

import { launch, serve, skip } from "./harness.js";

let browser, server, sw, downloads;

before(async () => {
  if (skip) return;
  server = await serve({
    "/tall": { body: `<!doctype html><title>tall</title><style>body{margin:0}</style>
      <div style="height:3000px;background:linear-gradient(red,blue)"></div>` },
  });
  browser = await launch();
  downloads = join(browser.profile, "dl");  // the harness's own download folder
  sw = await browser.extensionWorker();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

async function tabOn(host) {
  await browser.newPage(server.url(host, "/tall"));
  return browser.evaluate(sw, `chrome.tabs.query({}).then(ts => ts.find(t => t.url?.includes("${host}")).id)`);
}

test("the whole page, all 3,000 px of it, saved to Downloads as Search names it", { skip }, async () => {
  const tabId = await tabOn("whole.test");
  const started = browser.evaluate(sw, `self.tranduil.startCapture(${tabId})`);
  await browser.waitFor(sw, `chrome.scripting.executeScript({target: {tabId: ${tabId}},
    func: () => !!window.__officeCapture && window.__officeCapture.live()}).then(r => r[0].result)`);
  await browser.evaluate(sw, `chrome.scripting.executeScript({target: {tabId: ${tabId}},
    func: () => window.__officeCapture.page()})`);
  const shot = await started;
  const ratio = await browser.evaluate(sw, `chrome.scripting.executeScript({target: {tabId: ${tabId}},
    func: () => window.devicePixelRatio}).then(r => r[0].result)`);
  assert.equal(shot.height, 3000 * ratio);
  assert.match(shot.file, /^Capture \d{4}-\d\d-\d\d at \d\d\.\d\d\.\d\d\.png$/);
  await browser.waitFor(sw, `chrome.downloads.search({}).then(d => d.some(x => x.state === "complete"))`);
  assert.ok(readdirSync(downloads).some((f) => f.startsWith("Capture ")));
});

test("an area is cropped to its size; copy-only saves nothing", { skip }, async () => {
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.pages.capture.copyOnly": true})`);
  const tabId = await tabOn("area.test");
  const shot = await browser.evaluate(sw, `self.tranduil.capture(${tabId},
    {kind: "area", x: 10, y: 20, w: 120, h: 80, dw: 800, dh: 3000})`);
  const ratio = await browser.evaluate(sw, `chrome.scripting.executeScript({target: {tabId: ${tabId}},
    func: () => window.devicePixelRatio}).then(r => r[0].result)`);
  assert.equal(shot.width, 120 * ratio);
  assert.equal(shot.height, 80 * ratio);
  assert.equal(shot.file, null);
});
