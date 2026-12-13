import assert from "node:assert/strict";
import { test } from "node:test";

import { COMMANDS, exact, suggest } from "../omni/commands.js";

const ids = (list) => list.map((c) => c.id);

test("Search's own words run on Return, whole words only", () => {
  assert.equal(exact("history").id, "history");
  assert.equal(exact("  Settings ").id, "settings");
  assert.equal(exact("preferences").id, "settings");
  assert.equal(exact("private tab").id, "private");
  assert.equal(exact("hist"), null);
  assert.equal(exact("histroy"), null);
});

test("near matches are offered from three letters: prefix, then abbreviation, then one typo", () => {
  assert.deepEqual(suggest("hi"), []);
  assert.equal(suggest("hist")[0].id, "history");
  assert.equal(suggest("dwnl")[0].id, "downloads");
  assert.equal(suggest("histroy")[0].id, "history");
});

test("other words for a command count too (Search's alsoCalled)", () => {
  assert.ok(ids(suggest("zapper")).includes("hide"));
  assert.ok(ids(suggest("reader view")).includes("reader"));
  assert.ok(ids(suggest("boost")).includes("style"));
});

test("at most four suggestions", () => {
  assert.ok(suggest("new").length <= 4);
});

test("every command has an action and a title", () => {
  for (const c of COMMANDS) {
    assert.ok(c.title, c.id);
    assert.ok(c.run, c.id);
  }
});
