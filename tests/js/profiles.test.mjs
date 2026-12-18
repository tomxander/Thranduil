// Profiles, as Search's (Profiles.swift; App.swift:106-118). Run: node --test tests/js/profiles.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { several, letter, entries } from "../../zen/profiles/tranduil-profiles.sys.mjs";

const p = (id, name) => ({ id, name });

test("nothing about profiles shows until there's a second", () => {
  assert.equal(several([p(1, "Personal")]), false);
  assert.equal(several([p(1, "Personal"), p(2, "Work")]), true);
  assert.equal(several([]), false);
});

test("the badge: the profile's first letter, in capitals", () => {
  assert.equal(letter("work"), "W");
  assert.equal(letter("  ünïcode"), "Ü");
  assert.equal(letter(""), "•");
});

test("the menu: each profile, this one ticked, then New Profile… and Manage Profiles…", () => {
  const list = entries([p(1, "Personal"), p(2, "Work")], 2);
  assert.deepEqual(list.map(e => [e.label, !!e.checked, e.action]), [
    ["Personal", false, "open"], ["Work", true, "open"], ["-", false, undefined],
    ["New Profile…", false, "new"], ["Manage Profiles…", false, "manage"],
  ]);
});
