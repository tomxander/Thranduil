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

// Hold a swipe to pick from history (Tab.swift:5170-5190; Swipe.swift:300-304).
import { stopsThatWay, HOLD } from "../../zen/swipe/tranduil-swipe.sys.mjs";

test("the pages that way, nearest first", () => {
  const entries = ["a", "b", "c", "d", "e"].map(t => ({ title: t, url: `https://x/${t}` }));
  assert.deepEqual(stopsThatWay(entries, 3, true).map(s => s.index), [2, 1, 0]);
  assert.deepEqual(stopsThatWay(entries, 3, false).map(s => s.index), [4]);
  assert.deepEqual(stopsThatWay(entries, 0, true), []);
});

test("a page without a title shows its address", () => {
  const stops = stopsThatWay([{ title: "", url: "https://x/a" }, { title: "B", url: "https://x/b" }], 1, true);
  assert.equal(stops[0].title, "https://x/a");
});

test("held for Search's 0.45 seconds before the list", () => {
  assert.equal(HOLD, 450);
});
