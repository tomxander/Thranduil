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

test("the address bar keyword is >", { skip }, async () => {
  assert.equal(await browser.evaluate(sw, "chrome.runtime.getManifest().omnibox.keyword"), ">");
});

test("> history opens History in the current tab", { skip }, async () => {
  await browser.newPage("about:blank");
  assert.equal(await browser.evaluate(sw, `self.tranduil.enter("history", "currentTab")`), true);
  // The tabs API can't see chrome:// addresses without the tabs permission; DevTools can.
  const end = Date.now() + 10000;
  while (Date.now() < end && !(await browser.targets()).some((t) => t.url.startsWith("chrome://history"))) {
    await new Promise((r) => setTimeout(r, 100));
  }
  assert.ok((await browser.targets()).some((t) => t.url.startsWith("chrome://history")));
});

test("a near miss is not run", { skip }, async () => {
  assert.equal(await browser.evaluate(sw, `self.tranduil.enter("histroy", "newForegroundTab")`), false);
});
