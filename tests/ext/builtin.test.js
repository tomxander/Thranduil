// The extension as the build ships it: a component extension in <build>\resources\tranduil, not
// loaded from the repo. Chromium doesn't index a component extension's static rules on install,
// so blocking depends on the extension doing it itself, before the first page.
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";

import { CHROME, launch, serve, skip as noBrowser } from "./harness.js";

const BUILT = join(dirname(CHROME), "resources", "tranduil", "manifest.json");
const skip = noBrowser || (existsSync(BUILT) ? false : `no built-in extension at ${BUILT}`);
let browser, server;

before(async () => {
  if (skip) return;
  server = await serve({
    "/x.js": { body: "window.trackerRan = true;", type: "text/javascript" },
    "/": () => ({ body: `<!doctype html><title>t</title><script src="${server.url("doubleclick.net", "/x.js")}"></script>` }),
  });
  browser = await launch({ builtIn: true });
});

after(async () => {
  await browser?.close();
  await server?.close();
});

test("on a fresh profile, the very first page has its tracker blocked", { skip }, async () => {
  const p = await browser.newPage(server.url("first.test", "/"));
  assert.ok(server.requests.includes("first.test/"));
  assert.ok(!server.requests.some((r) => r.startsWith("doubleclick.net")), server.requests.join(" "));
  assert.equal(await browser.evaluate(p, "window.trackerRan === true"), false);
});

test("after the browser restarts, the very first page has its tracker blocked", { skip }, async () => {
  const profile = browser.profile;
  await browser.close({ keepProfile: true });
  browser = await launch({ builtIn: true, profile });
  browser.keepProfile = false;
  server.requests.length = 0;
  const p = await browser.newPage(server.url("second.test", "/"));
  assert.ok(server.requests.includes("second.test/"));
  assert.ok(!server.requests.some((r) => r.startsWith("doubleclick.net")), server.requests.join(" "));
  assert.equal(await browser.evaluate(p, "window.trackerRan === true"), false);
});

test("after an update that changes the rules, the very first page has its tracker blocked", { skip }, async () => {
  // An update ships a new rules.json: Chromium's stored checksum no longer matches, and it skips
  // the ruleset until the extension enables it again.
  const { readFileSync, writeFileSync } = await import("node:fs");
  const rulesPath = join(dirname(BUILT), "shield", "rules.json");
  const original = readFileSync(rulesPath, "utf8");
  const rules = JSON.parse(original);
  rules.push({ id: rules.length + 1, priority: 1, action: { type: "block" },
    condition: { requestDomains: ["update-test.invalid"] } });
  const profile = browser.profile;
  await browser.close({ keepProfile: true });
  writeFileSync(rulesPath, JSON.stringify(rules, null, 1) + "\n");
  try {
    browser = await launch({ builtIn: true, profile });
    browser.keepProfile = false;
    server.requests.length = 0;
    const p = await browser.newPage(server.url("third.test", "/"));
    assert.ok(server.requests.includes("third.test/"));
    assert.ok(!server.requests.some((r) => r.startsWith("doubleclick.net")), server.requests.join(" "));
    assert.equal(await browser.evaluate(p, "window.trackerRan === true"), false);
  } finally {
    writeFileSync(rulesPath, original);
  }
});
