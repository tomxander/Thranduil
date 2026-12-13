import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, serve, skip } from "./harness.js";

let browser, server;

before(async () => {
  if (skip) return;
  server = await serve({ "/": { body: "<title>left alone</title>" } });
  browser = await launch();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

const HOUR = 3600 * 1000;

test("a tab left alone past the chosen time closes, after the worker has restarted", { skip }, async () => {
  let sw = await browser.extensionWorker();
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.tabs.close.after": 12})`);
  await browser.waitFor(sw, `chrome.alarms.get("idle-close").then(a => !!a)`);
  await browser.newPage(server.url("idle.test", "/"));
  await browser.newPage("about:blank");  // so the idle tab isn't the one on screen

  sw = await browser.stopWorker();
  assert.ok(await browser.evaluate(sw, `chrome.alarms.get("idle-close").then(a => !!a)`));
  assert.deepEqual(await browser.evaluate(sw, `self.tranduil.closeIdle(Date.now() + ${11 * HOUR})`), []);
  const closed = await browser.evaluate(sw, `self.tranduil.closeIdle(Date.now() + ${13 * HOUR})`);
  assert.equal(closed.length, 1);
  const left = await browser.evaluate(sw, "chrome.tabs.query({}).then(ts => ts.map(t => t.url))");
  assert.ok(!left.some((u) => u?.includes("idle.test")));
});

test("setting it back to Never removes the alarm", { skip }, async () => {
  const sw = await browser.extensionWorker();
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.tabs.close.after": 0})`);
  await browser.waitFor(sw, `chrome.alarms.get("idle-close").then(a => !a)`);
});
