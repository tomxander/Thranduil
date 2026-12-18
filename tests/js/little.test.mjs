// The small window's own keys, as Search's LittleWindow.take (Little.swift:445-548).
// Run: node --test tests/js/little.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { littleKey } from "../../zen/little/tranduil-little.sys.mjs";

const key = (k, more = {}) => ({ key: k, ctrlKey: false, altKey: false, shiftKey: false, metaKey: false, defaultPrevented: false, tabs: 1, ...more });

test("Ctrl+O keeps it: its page into the main window's tabs", () => {
  assert.equal(littleKey(key("o", { ctrlKey: true })), "keep");
  assert.equal(littleKey(key("O", { ctrlKey: true })), "keep");
  assert.equal(littleKey(key("o", { ctrlKey: true, shiftKey: true })), null);
  assert.equal(littleKey(key("o", { ctrlKey: true, altKey: true })), null);
  assert.equal(littleKey(key("o")), null);
});

test("Escape is a link's way out, unless the page took it", () => {
  assert.equal(littleKey(key("Escape")), "close");
  assert.equal(littleKey(key("Escape", { defaultPrevented: true })), null);
  assert.equal(littleKey(key("Escape", { shiftKey: true })), null);
  // A window holding more than its one link is one you made yours.
  assert.equal(littleKey(key("Escape", { tabs: 2 })), null);
});
