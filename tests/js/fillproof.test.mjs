// Ask for Windows Hello before filling, as Search's Vault.FillProof (Vault.swift:384-430).
// Run: node --test tests/js/fillproof.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { fillKey, fresh, GRACE } from "../../zen/passwords/tranduil-fillproof.sys.mjs";

test("a yes is for the site, private tabs apart", () => {
  assert.equal(fillKey("example.com", false), "example.com");
  assert.equal(fillKey("example.com", true), "private example.com");
});

test("a yes holds a minute, and only for its own site", () => {
  const t = 1_000_000;
  const proven = new Map([["example.com", t]]);
  assert.equal(fresh(proven, "example.com", t + GRACE - 1), true);
  assert.equal(fresh(proven, "example.com", t + GRACE), false);
  assert.equal(fresh(proven, "other.com", t + 10), false);
  assert.equal(fresh(proven, "example.com", t - 5), false);
});
