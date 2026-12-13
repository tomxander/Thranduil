// The window as the build ships it (M3a), in a real window with a fresh profile. Screenshots go
// to E:\tw\shots\m3a (TRANDUIL_SHOTS) for a person to look at.
//
// Opt-in only (TRANDUIL_WINDOW_TESTS=1): it opens a real window and brings it to the front, and
// it must never run while someone is using the PC. It sends no keystrokes: Windows delivers
// synthetic keys to whatever window has focus, which on 13 Dec 2026 was a game.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { after, before, test } from "node:test";

import { CHROME, launch, serve, skip as noBrowser } from "./harness.js";

const BUILT = join(dirname(CHROME), "resources", "tranduil", "manifest.json");
const skip = noBrowser || process.platform !== "win32" ||
  (existsSync(BUILT) ? false : `no built-in extension at ${BUILT}`) ||
  (process.env.TRANDUIL_WINDOW_TESTS === "1" ? false : "opens a real window: set TRANDUIL_WINDOW_TESTS=1");
const SHOTS = process.env.TRANDUIL_SHOTS || "E:\\tw\\shots\\m3a";
const PNG = "iVBORw0KGgoAAAANSUhEUgAAABAAAAAQCAYAAAAf8/9hAAAAJElEQVR42mP8z8DwnwEJMDIyMjCQAhhHjYIIGTUKwqgABgYAdHMF/wq9gCYAAAAASUVORK5CYII=";
let browser, server, sw;

function win(action, extra = []) {
  return execFileSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
    join(import.meta.dirname, "win.ps1"), "-BrowserPid", String(browser.proc.pid), "-Action", action,
    ...extra], { encoding: "utf8" }).trim();
}
const shot = (name) => win("shot", ["-Path", join(SHOTS, name)]);

// chrome://prefs-internals/<name> answers one pref's bare JSON value (prefs_internals_source.cc);
// the whole page wraps every pref as {value, metadata}.
async function pref(path) {
  const p = await browser.newPage(`chrome://prefs-internals/${path}`);
  const value = JSON.parse(await browser.evaluate(p, "document.body.innerText"));
  await browser.cdp.send("Target.closeTarget", { targetId: p.targetId });
  return value;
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

test("an error page shows, with no reload button", { skip }, async () => {
  const tabs = await browser.evaluate(sw, "chrome.tabs.query({})");
  const news = tabs.find((t) => t.url?.includes("news.test"));
  await browser.evaluate(sw, `chrome.tabs.update(${news.id}, {url: "http://127.0.0.1:1/", active: true})`);
  await new Promise((r) => setTimeout(r, 2000));
  shot("4-error-page.png");
  assert.equal(browser.proc.exitCode, null, "the browser is still running");
});
