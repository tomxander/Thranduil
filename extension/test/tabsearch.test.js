import assert from "node:assert/strict";
import { test } from "node:test";

import { findTabs, prettyUrl } from "../tabs/search.js";

const tab = (id, title, url, lastAccessed) => ({ id, title, url, lastAccessed });
const TABS = [
  tab(1, "Inbox - Mail", "https://mail.example.com/inbox", 100),
  tab(2, "News", "https://www.news.test/today", 500),
  tab(3, "New Tab", "chrome://newtab/", 900),
  tab(4, "Docs", "https://docs.test/", 300),
  tab(5, "Blank", "about:blank", 950),
  tab(6, "Maps", "https://maps.test/", 400),
  tab(7, "Music", "https://music.test/", 200),
  tab(8, "Weather", "https://weather.test/", 50),
  tab(9, "Current", "https://current.test/", 1000),
];

test("prettyUrl drops the scheme and www.", () => {
  assert.equal(prettyUrl("https://www.news.test/today"), "news.test/today");
});

test("no query: the six most recently used, not the current tab or blank tabs", () => {
  assert.deepEqual(findTabs(TABS, "", 9).map((t) => t.id), [2, 6, 4, 7, 1, 8]);
});

test("a query: substring of title or address, case-insensitive, three at most", () => {
  assert.deepEqual(findTabs(TABS, "MAIL", 9).map((t) => t.id), [1]);
  assert.deepEqual(findTabs(TABS, "news.test", 9).map((t) => t.id), [2]);
  assert.deepEqual(findTabs(TABS, "m", 9).map((t) => t.id), [6, 7, 1]);
});

test("the current tab never matches", () => {
  assert.deepEqual(findTabs(TABS, "current", 9), []);
});

test("an extension's new-tab page counts as blank", () => {
  const ntp = tab(10, "New Tab", "chrome-extension://abc/newtab/newtab.html", 2000);
  assert.deepEqual(findTabs([ntp, ...TABS], "", 9)[0].id, 2);
});
