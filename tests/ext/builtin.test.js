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

// Known gap (13 Dec 2026, about 1 run in 3): Chromium doesn't index a component extension's
// static rules at install (TODO crbug.com/40508457 in extension_registrar.cc), so on a brand-new
// profile blocking starts only once the extension's worker has run. The very first page can win
// that race. Fix: index component rulesets at install, in C++. Reported, not failing, until then.
test("on a fresh profile, the very first page has its tracker blocked", {
  skip, todo: "component rulesets aren't indexed at install; see comment",
}, async () => {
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

const ID = "jnbphjmaeeoebkfnlgjdiihgiigciidf";  // fixed by the key in extension/manifest.json

test("it runs as a component extension, with the id its key fixes", { skip }, async () => {
  const sw = await browser.extensionWorker();
  assert.equal(await browser.extensionId(), ID);
  assert.equal(await browser.evaluate(sw, "chrome.runtime.getManifest().name"), "Tranduil");
});

test("the new tab is its page", { skip }, async () => {
  const p = await browser.newPage("chrome://newtab/");
  assert.equal(await browser.evaluate(p, "location.href"), `chrome-extension://${ID}/newtab/newtab.html`);
});

// Headless Chromium never treats a start as a first run, so this one opens a real window:
// opt-in only (TRANDUIL_WINDOW_TESTS=1), never while someone is using the PC.
const windowSkip = skip || (process.env.TRANDUIL_WINDOW_TESTS === "1" ? false : "opens a real window: set TRANDUIL_WINDOW_TESTS=1");

test("on first run, address-field suggestions stay on the PC (initial_preferences)", { skip: windowSkip }, async () => {
  const { readFileSync } = await import("node:fs");
  const first = await launch({ builtIn: true, firstRun: true });
  try {
    await new Promise((r) => setTimeout(r, 12000));  // Chromium writes Preferences on a 10 s timer
    const prefs = JSON.parse(readFileSync(join(first.profile, "Default", "Preferences"), "utf8"));
    assert.equal(prefs.search?.suggest_enabled, false);
  } finally {
    await first.close();
  }
});
