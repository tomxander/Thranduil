// Tranduil's page when a page doesn't load, as Search's Trouble and DNSRetry (Trouble.swift;
// DNSRetry.swift). Run: node --test tests/js/trouble.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { wording, mayRetry, delay, siteLabel, kindOf } from "../../zen/trouble/tranduil-trouble.sys.mjs";

test("Firefox's error codes, as Search's kinds", () => {
  assert.equal(kindOf("dnsNotFound"), "notFound");
  assert.equal(kindOf("connectionFailure"), "refused");
  assert.equal(kindOf("netOffline"), "offline");
  assert.equal(kindOf("netTimeout"), "timeout");
  assert.equal(kindOf("nssFailure2"), "insecure");
  assert.equal(kindOf("somethingElse"), "other");
});

test("two tones: the failure in grey, what became of it in ink", () => {
  assert.deepEqual([wording("notFound").lead, wording("notFound").tail], ["Couldn't find", "this site."]);
  assert.deepEqual([wording("refused").lead, wording("refused").tail], ["The site refused", "the connection."]);
  assert.deepEqual([wording("offline").lead, wording("offline").tail], ["No", "connection."]);
  assert.deepEqual([wording("other").lead, wording("other").tail], ["The page didn't", "load."]);
});

test("the sentence names the site in mono, and says when it's trying again", () => {
  const site = siteLabel("https://www.example.com/a");
  assert.deepEqual(site, { text: "www.example.com", local: false });
  const parts = wording("notFound", site).detail;
  assert.deepEqual(parts.map(p => p.code ?? false), [false, true, false]);
  assert.equal(parts[1].text, "www.example.com");
  assert.match(wording("retrying", site).detail.at(-1).text, /trying again on its own/);
  // A server on this PC gets its own hint.
  const local = siteLabel("http://localhost:2409/");
  assert.deepEqual(local, { text: "localhost:2409", local: true });
  assert.match(wording("refused", local).detail[0].text, /^Nothing answered at /);
  assert.equal(siteLabel("about:blank"), null);
});

test("a failed lookup is asked for again after 1, 3 and 8 seconds, then it stops", () => {
  assert.deepEqual([0, 1, 2, 3].map(delay), [1000, 3000, 8000, null]);
});

test("only a web address with a dot in its name", () => {
  assert.equal(mayRetry("https://example.com/x"), true);
  assert.equal(mayRetry("http://intranet/"), false);
  assert.equal(mayRetry("ftp://example.com/"), false);
  assert.equal(mayRetry("not a url"), false);
});
