// Swipe back closes a tab a link opened, as Search's armSwipeClose (Browser.swift:6886-6910).
// Run: node --test tests/js/swipe.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { closesOnBack, viewedBefore, CROSS } from "../../zen/swipe/tranduil-swipe.sys.mjs";

const tab = (more = {}) => ({ on: true, fromPage: true, pinned: false, essential: false, empty: false, canGoBack: false, popup: false, ...more });

test("a tab a page opened, with nothing before it, closes", () => {
  assert.equal(closesOnBack(tab()), true);
});

test("pages clicked through in the tab go back as usual first", () => {
  assert.equal(closesOnBack(tab({ canGoBack: true })), false);
});

test("not when off, not a tab you opened, not a pin, not a small window", () => {
  assert.equal(closesOnBack(tab({ on: false })), false);
  assert.equal(closesOnBack(tab({ fromPage: false })), false);
  assert.equal(closesOnBack(tab({ pinned: true })), false);
  assert.equal(closesOnBack(tab({ essential: true })), false);
  assert.equal(closesOnBack(tab({ empty: true })), false);
  assert.equal(closesOnBack(tab({ popup: true })), false);
});

test("lands on the tab viewed before, whatever sits beside it", () => {
  const a = { id: "a", lastAccessed: 10 }, b = { id: "b", lastAccessed: 30 }, c = { id: "c", lastAccessed: 50 }, gone = { id: "gone", lastAccessed: 90 };
  assert.equal(viewedBefore([a, b, c, gone], gone).id, "c");
  assert.equal(viewedBefore([gone], gone), null);
});

test("the cross sits where the arrow was, in the disc's middle", () => {
  assert.match(CROSS, /^M[\d. L]+Z$/);
});
