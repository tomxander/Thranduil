// Websites in the side panel, as Search's SidePanel (SidePanel.swift:41-58, 835-878; App.swift:1040-1048).
// Run: node --test tests/js/sidepanel.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { OFFERED, allowed, hostLine, drawnWidth, keptWidth, WIDTHS, START } from "../../zen/sidepanel/tranduil-sidepanel.sys.mjs";

test("the sites offered, as they are typed", () => {
  assert.deepEqual(OFFERED.map(s => s.name), ["Claude", "ChatGPT", "Gemini", "Perplexity"]);
  assert.equal(OFFERED[0].url, "https://claude.ai/new");
});

test("only the web: never a file, a script or an extension's page", () => {
  assert.equal(allowed("https://claude.ai/new"), true);
  assert.equal(allowed("http://example.com/"), true);
  assert.equal(allowed("file:///C:/x.html"), false);
  assert.equal(allowed("javascript:alert(1)"), false);
  assert.equal(allowed("moz-extension://abc/panel.html"), false);
  assert.equal(allowed("about:downloads"), false);
  assert.equal(allowed(""), false);
  assert.equal(allowed(null), false);
});

test("its line: the host without www, and plain http said not secure", () => {
  assert.equal(hostLine("https://www.claude.ai/chat/1"), "claude.ai");
  assert.equal(hostLine("http://example.com/"), "example.com (not secure)");
  assert.equal(hostLine("about:blank"), "");
});

test("as wide as you left it, 300 to 640, 380 to start", () => {
  assert.deepEqual(WIDTHS, [300, 640]);
  assert.equal(START, 380);
  assert.equal(keptWidth(200), 300);
  assert.equal(keptWidth(900), 640);
  assert.equal(keptWidth(420), 420);
});

test("narrower in a window too narrow to keep 320 of page beside it, never under 240", () => {
  assert.equal(drawnWidth({ asked: 380, across: 1600, column: 240, gap: 8 }), 380);
  assert.equal(drawnWidth({ asked: 380, across: 900, column: 240, gap: 8 }), 900 - 240 - 16 - 320);
  assert.equal(drawnWidth({ asked: 380, across: 700, column: 240, gap: 8 }), 240);
});
