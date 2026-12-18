// The bookmarks bar in the column, as Search's SideBookmarks (BookmarksBar.swift:328-560).
// Run: node --test tests/js/sidemarks.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { lines, shows, INDENT, GUTTER } from "../../zen/sidemarks/tranduil-sidemarks.sys.mjs";

const mark = (guid, title) => ({ guid, title, folder: false });
const folder = (guid, title, children) => ({ guid, title, folder: true, children });

test("only with tabs in the column, the bar shown, and the switch on", () => {
  assert.equal(shows({ vertical: true, visibility: "always", on: true }), true);
  assert.equal(shows({ vertical: true, visibility: "newtab", on: true }), true);
  assert.equal(shows({ vertical: true, visibility: "never", on: true }), false);
  assert.equal(shows({ vertical: false, visibility: "always", on: true }), false);
  assert.equal(shows({ vertical: true, visibility: "always", on: false }), false);
});

test("a row for each bookmark and folder; an open folder's own under it, a level in", () => {
  const roots = [mark("a", "A"), folder("f", "F", [mark("b", "B"), folder("g", "G", [mark("c", "C")])]), mark("d", "D")];
  assert.deepEqual(lines(roots, new Set()).map(l => [l.node.guid, l.depth]), [["a", 0], ["f", 0], ["d", 0]]);
  assert.deepEqual(lines(roots, new Set(["f"])).map(l => [l.node.guid, l.depth]), [["a", 0], ["f", 0], ["b", 1], ["g", 1], ["d", 0]]);
  assert.deepEqual(lines(roots, new Set(["f", "g"])).map(l => l.node.guid), ["a", "f", "b", "g", "c", "d"]);
  // A closed folder hides what's open inside it.
  assert.deepEqual(lines(roots, new Set(["g"])).map(l => l.node.guid), ["a", "f", "d"]);
});

test("set in 14 a level, past the chevron's 16", () => {
  assert.equal(INDENT, 14);
  assert.equal(GUTTER, 16);
});
