// The open tabs an empty page of a split can take, as Search's OpenTabs (SplitView.swift:439-487).
// Run: node --test tests/js/splitpick.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { candidates, listBox, LIMIT } from "../../zen/splitpick/tranduil-splitpick.sys.mjs";

const tab = (id, touched, more = {}) => ({ id, touched, blank: false, private: false, inPair: false, ...more });

test("most recently used first, six at most", () => {
  const tabs = [1, 2, 3, 4, 5, 6, 7, 8].map(i => tab(i, i));
  assert.equal(LIMIT, 6);
  assert.deepEqual(candidates(tabs, tab(0, 0)).map(t => t.id), [8, 7, 6, 5, 4, 3]);
});

test("not the empty page, not the pair's pages, not blank tabs, not across private", () => {
  const blank = tab("e", 0, { blank: true });
  const tabs = [blank, tab("a", 5, { inPair: true }), tab("b", 4, { blank: true }), tab("c", 3, { private: true }), tab("d", 2)];
  assert.deepEqual(candidates(tabs, blank).map(t => t.id), ["d"]);
});

test("the list is as wide as the field, min(560, pane − 28), centred, 10 under the middle", () => {
  assert.deepEqual(listBox({ left: 100, top: 50, width: 800, height: 600 }), { left: 220, top: 360, width: 560 });
  assert.deepEqual(listBox({ left: 0, top: 0, width: 300, height: 400 }), { left: 14, top: 210, width: 272 });
  assert.deepEqual(listBox({ left: 0, top: 0, width: 10, height: 400 }), { left: 5, top: 210, width: 0 });
});
