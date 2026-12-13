import assert from "node:assert/strict";
import { test } from "node:test";

import { earlyTarget } from "../hide/early.js";

test("CSS goes into the document that committed, not whatever the tab shows", () => {
  // A prerendered page commits while another is on screen: frame 0 of the tab is the shown page.
  assert.deepEqual(earlyTarget({ tabId: 4, frameId: 0, documentId: "DOC", url: "https://a.test/" }),
    { tabId: 4, documentIds: ["DOC"] });
});

test("subframes and pages that can't be scripted get nothing", () => {
  assert.equal(earlyTarget({ tabId: 4, frameId: 3, documentId: "D", url: "https://a.test/" }), null);
  assert.equal(earlyTarget({ tabId: 4, frameId: 0, documentId: "D", url: "chrome://newtab/" }), null);
});

test("without a document id (older Chromium), frame 0 of a page on screen", () => {
  assert.deepEqual(earlyTarget({ tabId: 4, frameId: 0, url: "https://a.test/", documentLifecycle: "active" }),
    { tabId: 4, frameIds: [0] });
  assert.equal(earlyTarget({ tabId: 4, frameId: 0, url: "https://a.test/", documentLifecycle: "prerender" }), null);
});
