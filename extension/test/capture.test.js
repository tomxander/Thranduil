import assert from "node:assert/strict";
import { test } from "node:test";

import { captureName, cropRect } from "../capture/name.js";

test("Search's file name for a capture", () => {
  assert.equal(captureName(new Date(2026, 11, 13, 9, 5, 7)), "Capture 2026-12-13 at 09.05.07.png");
});

test("an area in CSS pixels becomes device pixels, kept inside the screenshot", () => {
  assert.deepEqual(cropRect({ x: 10, y: 20, w: 100, h: 50 }, 2, 1000, 800),
    { x: 20, y: 40, w: 200, h: 100 });
  assert.deepEqual(cropRect({ x: -5, y: 790, w: 100, h: 50 }, 1, 1000, 800),
    { x: 0, y: 790, w: 95, h: 10 });
  assert.equal(cropRect({ x: 2000, y: 0, w: 10, h: 10 }, 1, 1000, 800), null);
});

test("a capture from a private tab is copied, never saved to Downloads", async () => {
  const { savesFile } = await import("../capture/name.js");
  assert.equal(savesFile({ incognito: false }, false), true);
  assert.equal(savesFile({ incognito: false }, true), false);
  assert.equal(savesFile({ incognito: true }, false), false);
});
