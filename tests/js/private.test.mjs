// Private tabs in one private window, as Search's Open private tabs in a separate window
// (Browser.swift:9252-9300; SettingsIndex.swift:518-524). Run: node --test tests/js/private.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { privateWindow, emptyPrivateTab } from "../../zen/private/tranduil-private.sys.mjs";

const win = (name, more = {}) => ({ name, private: false, closed: false, popup: false, ...more });

test("in a private window: this one", () => {
  const here = win("here", { private: true });
  assert.equal(privateWindow(here, [win("a"), here]), here);
});

test("from a regular window: the private window already open, the one in front first", () => {
  const p1 = win("p1", { private: true }), p2 = win("p2", { private: true });
  assert.equal(privateWindow(win("me"), [win("me"), p2, p1]), p2);
});

test("not a closed one, nor a small window or a pop-up", () => {
  const closed = win("c", { private: true, closed: true }), popup = win("p", { private: true, popup: true });
  assert.equal(privateWindow(win("me"), [closed, popup]), null);
});

test("never two empty private tabs: an empty one nothing was typed in is used again", () => {
  const tabs = [{ id: 1, blank: false }, { id: 2, blank: true, typed: "" }, { id: 3, blank: true, typed: "half" }];
  assert.equal(emptyPrivateTab(tabs).id, 2);
  assert.equal(emptyPrivateTab([{ id: 1, blank: false }]), null);
  assert.equal(emptyPrivateTab([{ id: 3, blank: true, typed: "words" }]), null);
});
