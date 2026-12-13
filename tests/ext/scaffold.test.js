import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, skip } from "./harness.js";

let browser;
before(async () => { if (!skip) browser = await launch(); });
after(async () => { await browser?.close(); });

test("the extension loads and its worker runs", { skip }, async () => {
  const sw = await browser.extensionWorker();
  assert.equal(await browser.evaluate(sw, "chrome.runtime.getManifest().name"), "Tranduil");
});

test("Settings has a switch for each on/off setting and a choice for the rest", { skip }, async () => {
  const id = await browser.extensionId();
  const page = await browser.newPage(`chrome-extension://${id}/settings/settings.html`);
  await browser.waitFor(page, "document.querySelector('[data-key]')");
  const found = await browser.evaluate(page, `Object.fromEntries(
    [...document.querySelectorAll('[data-key]')].map(el => [el.dataset.key, el.type || el.tagName.toLowerCase()]))`);
  for (const key of ["shield", "hiding", "styles", "reader", "tabs.search", "pages.dusk", "commands",
                     "pages.capture", "pages.capture.copyOnly", "hiding.shapes"]) {
    assert.equal(found[key], "checkbox", key);
  }
  assert.equal(found["tabs.close.after"], "select-one");
  assert.equal(found["home.theme"], "select-one");
  assert.equal(found["reader.look"], "select-one");
});

test("turning a switch off in Settings stores it", { skip }, async () => {
  const id = await browser.extensionId();
  const page = await browser.newPage(`chrome-extension://${id}/settings/settings.html`);
  await browser.waitFor(page, "document.querySelector('[data-key=\"pages.dusk\"]')");
  await browser.evaluate(page, `(() => { const el = document.querySelector('[data-key="pages.dusk"]');
    el.click(); })()`);
  const sw = await browser.extensionWorker();
  await browser.waitFor(sw, `chrome.storage.local.get('setting.pages.dusk').then(r => r['setting.pages.dusk'] === true)`);
});
