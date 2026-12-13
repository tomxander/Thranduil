import assert from "node:assert/strict";
import { beforeEach, test } from "node:test";

import { installChromeStub } from "./chrome-stub.js";

installChromeStub();
const settings = await import("../lib/settings.js");

beforeEach(() => installChromeStub());

// Defaults follow Search where Search says (spec section 6); see the M2 plan, Task 2.
const EXPECTED = {
  "shield": true,
  "shield.paused": [],
  "hiding": true,
  "hiding.shapes": false,
  "styles": true,
  "reader": true,
  "reader.look": "system",
  "tabs.search": true,
  "tabs.close.after": 0,
  "home.theme": "off",
  "home.colour": "#E8DFD0",
  "home.gradient": ["#E9B8A0", "#8E86B8", 150],
  "pages.dusk": false,
  "commands": true,
  "pages.capture": true,
  "pages.capture.copyOnly": false,
};

test("every default is there with Search's value", () => {
  for (const [key, value] of Object.entries(EXPECTED)) {
    assert.deepEqual(settings.DEFAULTS[key], value, key);
  }
});

test("DEFAULTS is frozen, nested values too", () => {
  assert.ok(Object.isFrozen(settings.DEFAULTS));
  assert.ok(Object.isFrozen(settings.DEFAULTS["home.gradient"]));
});

test("get returns the default when nothing is stored", async () => {
  assert.equal(await settings.get("shield"), true);
  assert.deepEqual(await settings.get("shield.paused"), []);
});

test("set then get round-trips", async () => {
  await settings.set("pages.dusk", true);
  assert.equal(await settings.get("pages.dusk"), true);
  await settings.set("shield.paused", ["example.com"]);
  assert.deepEqual(await settings.get("shield.paused"), ["example.com"]);
});

test("a stored default can't be mutated through get", async () => {
  const paused = await settings.get("shield.paused");
  paused.push("x");
  assert.deepEqual(await settings.get("shield.paused"), []);
});

test("unknown keys are refused", async () => {
  await assert.rejects(settings.get("nope"), /unknown setting/);
  await assert.rejects(settings.set("nope", 1), /unknown setting/);
});

test("onChange fires with the new value", async () => {
  const seen = [];
  settings.onChange("pages.dusk", (v) => seen.push(v));
  await settings.set("pages.dusk", true);
  assert.deepEqual(seen, [true]);
});
