import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, serve, skip } from "./harness.js";

let browser, server, sw;

before(async () => {
  if (skip) return;
  server = await serve({ "/": (req) => ({ body: `<title>${req.headers.host.split(".")[0]} page</title>` }) });
  browser = await launch();
  sw = await browser.extensionWorker();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

test("Chromium grants every keyboard shortcut the extension asks for", { skip }, async () => {
  // Ctrl+K (Chromium's address-bar search) and Alt+Shift+R are refused to extensions, so tab
  // search is Alt+K and reading mode Alt+R (docs/shortcuts.md).
  const commands = await browser.evaluate(sw, "chrome.commands.getAll()");
  const keys = Object.fromEntries(commands.map((c) => [c.name, c.shortcut]));
  assert.deepEqual(keys, { "hide-pick": "Ctrl+Shift+H", "hide-list": "Ctrl+Shift+U", "reader": "Alt+R",
    "tabs-search": "Alt+K" });
});

test("typing a tab's name and pressing Return goes to it", { skip }, async () => {
  await browser.newPage(server.url("alpha.test", "/"));
  await browser.newPage(server.url("bravo.test", "/"));
  const tabs = await browser.evaluate(sw, "chrome.tabs.query({})");
  const alpha = tabs.find((t) => t.url?.includes("alpha.test"));
  const bravo = tabs.find((t) => t.url?.includes("bravo.test"));
  const id = await browser.extensionId();
  const sw2 = await browser.newPage(`chrome-extension://${id}/tabs/switcher.html?current=${bravo.id}&stay=1`);
  await browser.waitFor(sw2, "document.querySelectorAll('li').length > 0");
  await browser.evaluate(sw2, `(() => { const q = document.getElementById("q"); q.value = "ALPHA";
    q.dispatchEvent(new Event("input")); })()`);
  await browser.waitFor(sw2, `document.querySelector('li.on .t')?.textContent === "alpha page"`);
  await browser.evaluate(sw2, `document.getElementById("q").dispatchEvent(
    new KeyboardEvent("keydown", { key: "Enter", bubbles: true }))`);
  await browser.waitFor(sw, `chrome.tabs.get(${alpha.id}).then(t => t.active)`);
});
