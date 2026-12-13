import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, skip } from "./harness.js";

let browser, sw;

before(async () => {
  if (skip) return;
  browser = await launch();
  sw = await browser.extensionWorker();
});

after(async () => { await browser?.close(); });

// chrome.tabs.create() in headless mode opens Chromium's own page; navigating to chrome://newtab/
// goes through the override, as Ctrl+T does in a window (checked again in tests/e2e).
async function newTab() {
  const id = await browser.extensionId();
  const p = await browser.newPage("chrome://newtab/");
  assert.equal(await browser.evaluate(p, "location.href"), `chrome-extension://${id}/newtab/newtab.html`);
  return p;
}

test("a new tab is Tranduil's page, plain by default", { skip }, async () => {
  const p = await newTab();
  await browser.waitFor(p, "document.readyState === 'complete'");
  assert.equal(await browser.evaluate(p, "document.body.style.background"), "");
});

test("with a colour chosen, the new tab is that colour, and changes live", { skip }, async () => {
  const p = await newTab();
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.home.theme": "colour"})`);
  await browser.waitFor(p, "getComputedStyle(document.body).backgroundColor === 'rgb(232, 223, 208)'");
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.home.theme": "gradient"})`);
  await browser.waitFor(p, "getComputedStyle(document.body).backgroundImage.startsWith('linear-gradient')");
});
