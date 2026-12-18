// Set Up Like Arc, as Search's (SettingsIndex.swift: setUpLikeArc, restore, LikeArc).
// Run: node --test tests/js/arc.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { setUp, looksLikeArc, restore, said } from "../../zen/arc/tranduil-arc.sys.mjs";

const plain = { layout: "top", spaces: false, floating: false, closeAfter: 0, float: false, peek: "none", pinsKeep: false, swipeCloses: false };
const arc = { layout: "left", spaces: true, floating: true, closeAfter: 12, float: true, peek: "shift", pinsKeep: true, swipeCloses: true };

test("only what is off is turned on, with Arc's own choices", () => {
  const { next, changed } = setUp(plain);
  assert.deepEqual(next, arc);
  assert.deepEqual(changed, ["tabs on the left", "Spaces", "pins keep their site", "the floating new tab",
    "tabs close after 12 hours", "the video floats on its own", "swipe back closes a link's tab", "Shift-click peeks at a link"]);
});

test("a choice already made stays as it is", () => {
  const mine = { ...plain, closeAfter: 168, peek: "ctrl+alt" };
  const { next, changed } = setUp(mine);
  assert.equal(next.closeAfter, 168);
  assert.equal(next.peek, "ctrl+alt");
  assert.ok(!changed.includes("tabs close after 12 hours"));
  assert.ok(looksLikeArc(next));
});

test("set up already: nothing changes, and it says so", () => {
  const { next, changed } = setUp(arc);
  assert.deepEqual(next, arc);
  assert.deepEqual(changed, []);
  assert.equal(said(changed), "Already set up like Arc");
  assert.equal(said(["tabs on the left", "the floating new tab"]), "Turned on: tabs on the left, the floating new tab");
});

test("the right side counts as tabs at the side; icons only doesn't", () => {
  assert.equal(looksLikeArc({ ...arc, layout: "right" }), false);
  assert.equal(looksLikeArc({ ...arc, layout: "icons" }), false);
  assert.equal(looksLikeArc(arc), true);
});

test("Undo writes back only what differs", () => {
  const now = { ...arc, closeAfter: 24 };
  assert.deepEqual(restore(now, plain), { layout: "top", spaces: false, floating: false, closeAfter: 0, float: false, peek: "none", pinsKeep: false, swipeCloses: false });
  assert.deepEqual(Object.keys(restore({ ...plain, layout: "left" }, plain)), ["layout"]);
});
