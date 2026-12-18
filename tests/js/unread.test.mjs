// The count a page puts at the front of its title, as Search's Unread (UnreadBadge.swift:1-25).
// Run: node --test tests/js/unread.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { count } from "../../zen/unread/tranduil-unread.sys.mjs";

test("a count in brackets at the very front", () => {
  assert.equal(count("(3) WhatsApp"), "3");
  assert.equal(count("  (12) Inbox"), "12");
  assert.equal(count("( 7 ) Discord"), "7");
});

test("a plus is kept, and past 99 it is 99+", () => {
  assert.equal(count("(12+) Messenger"), "12+");
  assert.equal(count("(100) X"), "99+");
  assert.equal(count("(250+) X"), "99+");
});

test("nothing for none, zero, words, or a number further along", () => {
  assert.equal(count("WhatsApp"), null);
  assert.equal(count("(0) Inbox"), null);
  assert.equal(count("(new) Inbox"), null);
  assert.equal(count("Dune (2021) - IMDb"), null);
  assert.equal(count("(123456) Too long"), null);
  assert.equal(count("()"), null);
  assert.equal(count("(3"), null);
  assert.equal(count(""), null);
  assert.equal(count(undefined), null);
});

test("only ASCII digits", () => {
  assert.equal(count("(٣) Arabic three"), null);
  assert.equal(count("(1.5) Half"), null);
});
