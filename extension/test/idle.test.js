import assert from "node:assert/strict";
import { test } from "node:test";

import { toClose } from "../tabs/idle.js";

const H = 3600 * 1000;
const NOW = 1_000_000 * H;
const t = (id, hoursAgo, extra = {}) =>
  ({ id, url: `https://s${id}.test/`, lastAccessed: NOW - hoursAgo * H, active: false, pinned: false,
     groupId: -1, audible: false, incognito: false, ...extra });

test("never, when the setting is 0", () => {
  assert.deepEqual(toClose([t(1, 1000)], NOW, 0), []);
});

test("a tab idle past the time closes; one just under stays", () => {
  assert.deepEqual(toClose([t(1, 11), t(2, 13), t(3, 12)], NOW, 12), [2, 3]);
});

test("active, pinned, grouped, playing, private and blank tabs stay", () => {
  const tabs = [
    t(1, 100, { active: true }), t(2, 100, { pinned: true }), t(3, 100, { groupId: 7 }),
    t(4, 100, { audible: true }), t(5, 100, { incognito: true }), t(6, 100, { url: "about:blank" }),
    t(7, 100, { url: "chrome://newtab/" }), t(8, 100),
  ];
  assert.deepEqual(toClose(tabs, NOW, 12), [8]);
});

test("a tab with no lastAccessed is left alone", () => {
  assert.deepEqual(toClose([t(1, 0, { lastAccessed: undefined })], NOW, 12), []);
});
