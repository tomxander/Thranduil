// The wall behind a blank tab, as Search's HomeTheme (HomeTheme.swift).
// Run: node --test tests/js/wall.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { readTuning, family, pen, cssAngle, wallLayers, DEFAULT_TUNING } from "../../zen/wall/tranduil-wall.sys.mjs";

test("Search's defaults (HomeTuning)", () => {
  assert.deepEqual(DEFAULT_TUNING, {
    intensity: 1, solid: "#E8DFD0", gradientA: "#E9B8A0", gradientB: "#8E86B8", angle: 150,
    fieldPosition: "centre", fieldSize: "medium", fieldClarity: 0,
  });
});

test("a tuning line from another build is read as far as it goes", () => {
  assert.deepEqual(readTuning('{"solid":"#112233","density":0.2}'), { ...DEFAULT_TUNING, solid: "#112233" });
  assert.deepEqual(readTuning("not json"), DEFAULT_TUNING);
  assert.deepEqual(readTuning(""), DEFAULT_TUNING);
  assert.deepEqual(readTuning('{"intensity":"x"}'), DEFAULT_TUNING);
});

test("a retired wall or the stickers reads as off; unknown names too", () => {
  assert.equal(family("openRoad"), "off");
  assert.equal(family("stickers"), "off");
  assert.equal(family("nonsense"), "off");
  assert.equal(family("solid"), "solid");
  assert.equal(family("gradient"), "gradient");
  assert.equal(family("custom"), "image");
});

test("the dark look takes the same pigment down to 42% (Pen)", () => {
  assert.equal(pen("#E8DFD0", false), "rgb(232, 223, 208)");
  assert.equal(pen("#E8DFD0", true), "rgb(97, 94, 87)");
  // Anything that isn't #RRGGBB is a mid grey (channels).
  assert.equal(pen("red", false), "rgb(135, 135, 135)");
});

test("Search's angle runs from +x down; CSS's from up, clockwise: 90 more", () => {
  assert.equal(cssAngle(0), 90);
  assert.equal(cssAngle(150), 240);
  assert.equal(cssAngle(300), 30);
});

test("the layers for each family, the ground laid over by 1 − intensity", () => {
  const t = { ...DEFAULT_TUNING };
  assert.equal(wallLayers("off", t, null), null);
  assert.deepEqual(wallLayers("solid", t, null), {
    light: "linear-gradient(rgb(232, 223, 208), rgb(232, 223, 208))",
    dark: "linear-gradient(rgb(97, 94, 87), rgb(97, 94, 87))",
    veil: 0,
  });
  assert.deepEqual(wallLayers("gradient", { ...t, intensity: 0.4 }, null), {
    light: "linear-gradient(240deg, rgb(233, 184, 160), rgb(142, 134, 184))",
    dark: "linear-gradient(240deg, rgb(98, 77, 67), rgb(60, 56, 77))",
    veil: 0.6,
  });
  assert.deepEqual(wallLayers("custom", t, "file:///C:/p/Theme/home.jpg"), {
    light: 'url("file:///C:/p/Theme/home.jpg")',
    dark: 'url("file:///C:/p/Theme/home.jpg")',
    veil: 0,
  });
  // A picture that isn't there is off.
  assert.equal(wallLayers("custom", t, null), null);
});

test("the field over the wall: where it stands, its size, how much of the wall shows through", async () => {
  const { readTuning, fieldLook } = await import("../../zen/wall/tranduil-wall.sys.mjs");
  const t = readTuning("");
  assert.deepEqual([t.fieldPosition, t.fieldSize, t.fieldClarity], ["centre", "medium", 0]);
  assert.deepEqual(fieldLook(t), { upper: false, scale: 1, ground: 1 });
  assert.deepEqual(fieldLook(readTuning('{"fieldPosition":"upper","fieldSize":"small","fieldClarity":1}')), { upper: true, scale: 0.85, ground: 0.3 });
  assert.equal(fieldLook(readTuning('{"fieldSize":"large"}')).scale, 1.25);
  // A value from another build that isn't one of these is the default.
  assert.deepEqual(readTuning('{"fieldPosition":"lower","fieldSize":"huge","fieldClarity":7}').fieldPosition, "centre");
  assert.equal(readTuning('{"fieldSize":"huge"}').fieldSize, "medium");
  assert.equal(readTuning('{"fieldClarity":7}').fieldClarity, 1);
});
