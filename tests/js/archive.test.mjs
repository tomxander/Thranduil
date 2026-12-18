// The tabs Tranduil closed by itself, as Search's Archive (Archive.swift).
// Run: node --test tests/js/archive.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { added, trimmed, listed, days, keeps, siteOf, CAP, LASTS } from "../../zen/archive/tranduil-archive.sys.mjs";

const DAY = 86_400_000;
const now = Date.UTC(2026, 11, 18, 12);
const tab = (url, closed, title = "") => ({ url, title, closed });

test("a month, five hundred at most", () => {
  assert.equal(CAP, 500);
  assert.equal(LASTS, 30 * DAY);
  const list = [tab("https://a/", now - 31 * DAY), tab("https://b/", now - DAY)];
  assert.deepEqual(trimmed(list, now).map(t => t.url), ["https://b/"]);
  const many = Array.from({ length: 600 }, (_, i) => tab(`https://x/${i}`, now - i));
  assert.equal(trimmed(many, now).length, 500);
});

test("a page already there moves to the top; newest first", () => {
  const list = [tab("https://a/", now - 2 * DAY), tab("https://b/", now - 3 * DAY)];
  const next = added(list, tab("https://b/", now, "Bee"), now);
  assert.deepEqual(next.map(t => t.url), ["https://b/", "https://a/"]);
  assert.equal(next[0].title, "Bee");
  assert.ok(next[0].id);
});

test("only the web and files: not Tranduil's own pages or a blank tab", () => {
  assert.equal(keeps("https://example.com/"), true);
  assert.equal(keeps("http://example.com/"), true);
  assert.equal(keeps("file:///C:/notes.txt"), true);
  assert.equal(keeps("about:blank"), false);
  assert.equal(keeps("about:newtab"), false);
  assert.equal(keeps("chrome://browser/content/zen-styles/tranduil-settings.xhtml"), false);
  assert.equal(keeps("javascript:void 0"), false);
});

test("words typed: every one in the title or address", () => {
  const list = [tab("https://docs.example.com/a", now, "Rust book"), tab("https://news.example.com/", now - 1, "News")];
  assert.deepEqual(listed(list, "rust docs", now).map(t => t.title), ["Rust book"]);
  assert.equal(listed(list, "", now).length, 2);
  assert.deepEqual(listed(list, "zebra", now), []);
});

test("its site: the host without www", () => {
  assert.equal(siteOf("https://www.example.com/a"), "example.com");
  assert.equal(siteOf("file:///C:/notes.txt"), "C:/notes.txt");
});

test("each day's name, then its tabs", () => {
  const list = [tab("https://a/", now), tab("https://b/", now - 60_000), tab("https://c/", now - 2 * DAY)];
  const local = d => { const x = new Date(d); return `${x.getFullYear()}-${x.getMonth() + 1}-${x.getDate()}`; };
  const grouped = days(list, local, now);
  assert.deepEqual(grouped.map(g => [g.day, g.tabs.length]), [[local(now), 2], [local(now - 2 * DAY), 1]]);
});
