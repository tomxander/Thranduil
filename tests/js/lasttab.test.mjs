// What closing a tab does when it is the last one, as Search's Browser.close (Browser.swift:7131-7234).
import test from "node:test";
import assert from "node:assert/strict";
import { onClose } from "../../zen/tabs/tranduil-lasttab.sys.mjs";

const page = { blank: false, pinned: false, grouped: false };
const blank = { ...page, blank: true };
const pin = { ...page, pinned: true, asleep: false };
const asleep = { ...pin, asleep: true };
const grouped = { ...page, grouped: true };
const close = (tab, others = [], more = {}) =>
  onClose({ tab, others, selected: true, spaces: 1, keepWindow: false, closeWithPage: false, newAfterLast: true, ...more });

test("the only page leaves one blank tab, and closing that closes the window", () => {
  assert.equal(close(page), "fresh");
  assert.equal(close(blank), "window");
});

test("the switches: close the window with its last page, or keep it", () => {
  assert.equal(close(page, [], { closeWithPage: true }), "window");
  assert.equal(close(page, [], { closeWithPage: true, keepWindow: true }), "fresh");
  assert.equal(close(blank, [], { keepWindow: true }), "keep");
});

test("another space keeps the window", () => {
  assert.equal(close(blank, [], { spaces: 2 }), "keep");
});

test("beside other tabs nothing special happens", () => {
  assert.equal(close(page, [page]), null);
  assert.equal(close(blank, [page]), null);
  assert.equal(close(blank, [blank]), null);
  assert.equal(close(page, [pin], { selected: false }), null);
});

test("beside pins only", () => {
  assert.equal(close(page, [pin]), "fresh");
  assert.equal(close(page, [pin], { newAfterLast: false }), null);
  assert.equal(close(blank, [pin]), "pin");
  assert.equal(close(blank, [asleep]), "window");
  assert.equal(close(blank, [asleep], { keepWindow: true }), "keep");
  assert.equal(close(pin, [asleep]), null);
});

test("beside groups the window always stays", () => {
  assert.equal(close(page, [grouped]), "fresh");
  assert.equal(close(blank, [grouped, pin]), "keep");
  assert.equal(close(grouped, [grouped]), null);
});
