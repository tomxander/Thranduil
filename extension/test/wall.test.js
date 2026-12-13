import assert from "node:assert/strict";
import { test } from "node:test";

import { background, cssAngle, PRESETS } from "../newtab/wall.js";

test("Search's angle (0 = right, y down) becomes CSS's (0 = up)", () => {
  assert.equal(cssAngle(0), 90);
  assert.equal(cssAngle(90), 180);
  assert.equal(cssAngle(150), 240);
  assert.equal(cssAngle(300), 30);
});

test("off is the plain page", () => {
  assert.equal(background({ theme: "off" }), "");
});

test("a colour", () => {
  assert.equal(background({ theme: "colour", colour: "#E8DFD0" }), "#E8DFD0");
});

test("a gradient", () => {
  assert.equal(background({ theme: "gradient", gradient: ["#E9B8A0", "#8E86B8", 150] }),
    "linear-gradient(240deg, #E9B8A0, #8E86B8)");
});

test("a picture covers the page; with none chosen it is the plain page", () => {
  assert.equal(background({ theme: "image", image: "data:image/png;base64,AAAA" }),
    `url("data:image/png;base64,AAAA") center / cover no-repeat`);
  assert.equal(background({ theme: "image", image: null }), "");
});

test("Search's five gradient presets", () => {
  assert.deepEqual(PRESETS, {
    Dusk: ["#E9B8A0", "#8E86B8", 150], Sea: ["#BFE0DC", "#5E8FA8", 160],
    Peach: ["#FBE0C8", "#F0A58F", 135], Mint: ["#DDF0DC", "#8FC7AA", 140],
    Mono: ["#F1EFEB", "#B9B5AE", 90],
  });
});

test("a colour that isn't a colour is refused", () => {
  assert.equal(background({ theme: "colour", colour: "red; background-image: url(x)" }), "");
});
