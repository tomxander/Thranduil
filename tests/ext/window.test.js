// The window as the build ships it (M3a), in a real window with a fresh profile: tabs on the
// side, Ctrl+Shift+S to the top and back, Ctrl+Shift+L folding the column, a pinned tab without
// an icon, and F5 on an error page with no reload button. Screenshots of each state go to
// E:\tw\shots\m3a (TRANDUIL_SHOTS) for a person to look at.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";

import { CHROME, launch, serve, skip as noBrowser } from "./harness.js";

const BUILT = join(dirname(CHROME), "resources", "tranduil", "manifest.json");
const skip = noBrowser || process.platform !== "win32" ||
  (existsSync(BUILT) ? false : `no built-in extension at ${BUILT}`);
const SHOTS = process.env.TRANDUIL_SHOTS || "E:\\tw\\shots\\m3a";
const PNG = "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAJElEQVR42mP8z8DwnwEJMDIyMjCQAhhHjYIIGTUKwqgABgYAdHMF/wq9gCYAAAAASUVORK5CYII=";
let browser, server, sw;

function win(action, extra = []) {
  return execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
    join(import.meta.dirname, "win.ps1"), "-BrowserPid", String(browser.proc.pid), "-Action", action,
    ...extra], { encoding: "utf8" }).trim();
}
const keys = (k) => win("keys", ["-Keys", k]);
const shot = (name) => win("shot", ["-Path", join(SHOTS, name)]);

async function pref(path) {
  const p = await browser.newPage("chrome://prefs-internals");
  const prefs = JSON.parse(await browser.evaluate(p, "document.body.innerText"));
  await browser.cdp.send("Target.closeTarget", { targetId: p.targetId });
  return path.split(".").reduce((o, k) => o?.[k], prefs);
}

before(async () => {
  if (skip) return;
  mkdirSync(SHOTS, { recursive: true });
  server = await serve({
    "/": (req) => {
      const host = req.headers.host.split(":")[0];
      const icon = host.startsWith("icon") ? `<link rel="icon" href="data:image/png;base64,${PNG}">` : "";
      return { body: `<!doctype html><title>${host}</title>${icon}<h1>${host}</h1>` };
    },
    "/favicon.ico": { status: 404, body: "" },
  });
  browser = await launch({ builtIn: true, windowed: true });
  sw = await browser.extensionWorker();
  for (const host of ["icon.test", "letter.test", "news.test"]) await browser.newPage(server.url(host, "/"));
  const tabs = await browser.evaluate(sw, "chrome.tabs.query({})");
  for (const t of tabs) {
    if (t.url?.includes("icon.test") || t.url?.includes("letter.test")) {
      await browser.evaluate(sw, `chrome.tabs.update(${t.id}, {pinned: true})`);
    }
  }
  const news = tabs.find((t) => t.url?.includes("news.test"));
  await browser.evaluate(sw, `chrome.tabs.update(${news.id}, {active: true})`);
  await new Promise((r) => setTimeout(r, 1500));
});

after(async () => {
  await browser?.close();
  await server?.close();
});

test("tabs are on the side by default", { skip }, async () => {
  assert.equal(await pref("vertical_tabs.enabled"), true);
  shot("1-side.png");
});

test("Ctrl+Shift+L folds the column to icons and back", { skip }, async () => {
  keys("^+l");
  shot("2-folded.png");
  keys("^+l");
});

test("Ctrl+Shift+S moves tabs to the top and back", { skip }, async () => {
  keys("^+s");
  assert.equal(await pref("vertical_tabs.enabled"), false);
  shot("3-top.png");
  keys("^+s");
  assert.equal(await pref("vertical_tabs.enabled"), true);
});

test("F5 reloads an error page with no reload button", { skip }, async () => {
  const tabs = await browser.evaluate(sw, "chrome.tabs.query({})");
  const news = tabs.find((t) => t.url?.includes("news.test"));
  await browser.evaluate(sw, `chrome.tabs.update(${news.id}, {url: "http://127.0.0.1:1/", active: true})`);
  await new Promise((r) => setTimeout(r, 2000));
  keys("{F5}");
  await new Promise((r) => setTimeout(r, 1500));
  shot("4-error-after-f5.png");
  assert.equal(browser.proc.exitCode, null, "the browser is still running");
});
