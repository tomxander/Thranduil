import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { launch, serve, skip } from "./harness.js";

let browser, server, sw;

const PAGE = `<!doctype html><title>light</title>
  <style>body { background: #ffffff; color: #111111; } p { color: #222222; }</style>
  <p id="p">${"Light page text. ".repeat(40)}</p>`;

// How light a computed colour is, 0 to 1: relative luminance for rgb(), L for oklch() (Dusk's
// relative colours compute to oklch).
const LUM = `(c => { if (c.startsWith("oklch")) return Number(c.match(/[\\d.]+/)[0]);
  const [r, g, b] = c.match(/[\\d.]+/g).slice(0, 3).map(Number).map(v => v / 255)
  .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b; })`;

before(async () => {
  if (skip) return;
  server = await serve({ "/": { body: PAGE } });
  browser = await launch({ args: ["--force-dark-mode", "--blink-settings=preferredColorScheme=0"] });
  sw = await browser.extensionWorker();
});

after(async () => {
  await browser?.close();
  await server?.close();
});

test("off by default: a light page stays light", { skip }, async () => {
  const p = await browser.newPage(server.url("light1.test", "/"));
  assert.ok(await browser.evaluate(p, "matchMedia('(prefers-color-scheme: dark)').matches"), "window is dark");
  assert.ok(await browser.evaluate(p, `${LUM}(getComputedStyle(document.body).backgroundColor)`) > 0.9);
});

test("switched on, a page that stays light is darkened while the window is dark", { skip }, async () => {
  await browser.evaluate(sw, `chrome.storage.local.set({"setting.pages.dusk": true})`);
  await browser.waitFor(sw, "self.duskApplied === true");
  const p = await browser.newPage(server.url("light2.test", "/"));
  await browser.waitFor(p, `(() => {
    const bg = ${LUM}(getComputedStyle(document.body).backgroundColor);
    const f = getComputedStyle(document.documentElement).filter;
    return bg < 0.35 || f.includes("invert");
  })()`, 15000);
});

