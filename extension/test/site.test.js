import assert from "node:assert/strict";
import { test } from "node:test";

import { canScript, matchesSite, siteKey } from "../lib/site.js";

test("siteKey lowercases the host and drops www.", () => {
  assert.equal(siteKey("https://WWW.Example.com/a?b"), "example.com");
  assert.equal(siteKey("http://news.example.com:8080/"), "news.example.com");
});

test("siteKey is null for pages that aren't http(s)", () => {
  assert.equal(siteKey("chrome://settings"), null);
  assert.equal(siteKey("file:///c:/a.html"), null);
  assert.equal(siteKey("not a url"), null);
});

test("matchesSite: exact or a dot-suffix", () => {
  assert.equal(matchesSite("example.test", "example.test"), true);
  assert.equal(matchesSite("news.example.test", "example.test"), true);
  assert.equal(matchesSite("badexample.test", "example.test"), false);
  assert.equal(matchesSite("example.test", "news.example.test"), false);
});

test("single-label sites match exactly, never as a suffix (as Search)", () => {
  assert.equal(matchesSite("localhost", "localhost"), true);
  assert.equal(matchesSite("a.localhost", "localhost"), false);
});

test("canScript: http(s) only, never the Web Store", () => {
  assert.equal(canScript("https://example.com/"), true);
  assert.equal(canScript("http://example.com/"), true);
  assert.equal(canScript("https://chromewebstore.google.com/x"), false);
  assert.equal(canScript("https://chrome.google.com/webstore/x"), false);
  assert.equal(canScript("file:///c:/a"), false);
  assert.equal(canScript("chrome://newtab/"), false);
  assert.equal(canScript(undefined), false);
});

test("cleanSites turns pasted addresses into sites and drops what isn't one", async () => {
  const { cleanSites } = await import("../lib/site.js");
  assert.deepEqual(cleanSites(["https://www.Example.com/a?b", "news.test", "news.test", "not a site", "",
    "chrome://settings", "http://x.test:8080/"]), ["example.com", "news.test", "x.test"]);
});
