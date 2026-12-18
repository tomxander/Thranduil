// The spaces at the column's foot, as Search's SpaceButtons and SpaceDot (Spaces.swift:1364-1900).
// Run: node --test tests/js/spacebar.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { footMode, slots, spaceColour, slotWidth } from "../../zen/spacebar/tranduil-spacebar.sys.mjs";

test("the dot unless a button per space is asked for; nothing in a private window", () => {
  assert.equal(footMode({ on: true, buttons: false, spaces: 3, privateWindow: false }), "dot");
  assert.equal(footMode({ on: true, buttons: true, spaces: 3, privateWindow: false }), "buttons");
  assert.equal(footMode({ on: true, buttons: true, spaces: 3, privateWindow: true }), "none");
  assert.equal(footMode({ on: true, buttons: false, spaces: 0, privateWindow: false }), "none");
});

test("one space still has its button: it is the way to the menu", () => {
  assert.equal(footMode({ on: true, buttons: true, spaces: 1, privateWindow: false }), "buttons");
  assert.equal(footMode({ on: true, buttons: false, spaces: 1, privateWindow: false }), "dot");
});

test("spaces off (Search's default) shows nothing, unless there are spaces already to go between", () => {
  assert.equal(footMode({ on: false, buttons: false, spaces: 1, privateWindow: false }), "none");
  assert.equal(footMode({ on: false, buttons: true, spaces: 1, privateWindow: false }), "none");
  assert.equal(footMode({ on: false, buttons: false, spaces: 2, privateWindow: false }), "dot");
});

test("a button per space and the + after the last, unless the + is off (SpaceButtons.slots)", () => {
  assert.equal(slots({ shown: true, spaces: 3, plus: true }), 4);
  assert.equal(slots({ shown: true, spaces: 3, plus: false }), 3);
  assert.equal(slots({ shown: false, spaces: 3, plus: true }), 0);
  assert.equal(slots({ shown: true, spaces: 0, plus: true }), 0);
});

test("a dot's slot is 14 along the row; a button's 26 (SpaceButton.slot)", () => {
  assert.equal(slotWidth({ dots: true, current: false }), 14);
  assert.equal(slotWidth({ dots: true, current: true }), 26);
  assert.equal(slotWidth({ dots: false, current: false }), 26);
});

test("a space's colour is its primary gradient colour, or none", () => {
  assert.equal(spaceColour({ theme: { gradientColors: [{ c: [10, 20, 30] }, { c: [1, 2, 3], isPrimary: true }] } }), "rgb(1, 2, 3)");
  assert.equal(spaceColour({ theme: { gradientColors: [{ c: [10, 20, 30] }] } }), "rgb(10, 20, 30)");
  // No primary: Zen takes the middle one (ZenGradientGenerator.getPrimaryColor).
  assert.equal(spaceColour({ theme: { gradientColors: [{ c: [9, 9, 9] }, { c: [4, 5, 6] }, { c: [7, 7, 7] }] } }), "rgb(4, 5, 6)");
  // A custom colour is a string; Zen falls back to the system accent, so the button stays grey.
  assert.equal(spaceColour({ theme: { gradientColors: [{ c: "#ff0000", isPrimary: true }] } }), null);
  assert.equal(spaceColour({ theme: { gradientColors: [] } }), null);
  assert.equal(spaceColour({}), null);
});
